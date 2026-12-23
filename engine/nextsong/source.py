"""Reads parts of the public ListenBrainz listening file without downloading all 118 GB of it."""

from __future__ import annotations

import io
import os
import re
import time
import urllib.request
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq
import urllib3

FOLDER = "https://data.metabrainz.org/pub/musicbrainz/listenbrainz/fullexport/"
AGENT = {"User-Agent": "song-data-check/0.1"}
CONNECTIONS = 6  # a donation-funded server: never raise this
FOOTER = 400_000  # bytes read from the end of each file; its index is about 190 KB


def _open_pool() -> urllib3.PoolManager | urllib3.ProxyManager:
    """Connections that stay open between requests. Respects the usual proxy settings of the computer."""
    proxy = urllib.request.getproxies().get("https")
    more = {"maxsize": CONNECTIONS, "block": True, "ca_certs": os.environ.get("SSL_CERT_FILE") or None}
    return urllib3.ProxyManager(proxy, **more) if proxy else urllib3.PoolManager(**more)


_pool: urllib3.PoolManager | None = None


def fetch(url: str, start: int | None = None, length: int | None = None, tries: int = 6) -> bytes:
    """One polite request, repeated after a pause if the connection breaks."""
    global _pool
    _pool = _pool or _open_pool()
    headers = dict(AGENT)
    if start is not None and length is not None:
        headers["Range"] = f"bytes={start}-{start + length - 1}"
    for attempt in range(tries):
        try:
            reply = _pool.request("GET", url, headers=headers, timeout=60, retries=False)
            if reply.status in (200, 206) and (length is None or len(reply.data) == length):
                return reply.data
        except urllib3.exceptions.HTTPError:
            pass
        time.sleep(1.5 * (attempt + 1))
    raise OSError(f"could not read {url} from byte {start}")


def fetch_big(url: str, path: Path, connections: int = 4, piece: int = 16_000_000, log=print) -> None:
    """A whole file in pieces. Pieces already on disk are kept, so it can be stopped and started again."""
    ask = urllib.request.Request(url, headers=AGENT, method="HEAD")
    with urllib.request.urlopen(ask, timeout=60) as reply:
        size = int(reply.headers["Content-Length"])
    folder = path.with_suffix(".pieces")
    folder.mkdir(parents=True, exist_ok=True)

    def one(i: int) -> None:
        target = folder / f"{i:05d}"
        length = min(piece, size - i * piece)
        if not target.exists() or target.stat().st_size != length:
            target.write_bytes(fetch(url, i * piece, length))

    count = (size + piece - 1) // piece
    with ThreadPoolExecutor(connections) as team:
        for i, _ in enumerate(team.map(one, range(count))):
            if i % 20 == 19:
                log(f"{path.name}: {(i + 1) / count:.0%} of {size / 1e9:.1f} GB")
    with path.open("wb") as whole:
        for i in range(count):
            whole.write((folder / f"{i:05d}").read_bytes())
    for i in range(count):
        (folder / f"{i:05d}").unlink()
    folder.rmdir()


def newest_dump() -> str:
    """Address of the newest full dump folder."""
    names = re.findall(r'href="(listenbrainz-dump-\d+-\d{8}-\d{6}-full)/"', fetch(FOLDER).decode())
    if not names:
        raise OSError("no full dump is listed")
    return FOLDER + max(names, key=lambda n: int(n.split("-")[2])) + "/"


def dump_file(folder: str, pattern: str) -> str:
    """Address of the one file in the folder whose name matches."""
    names = sorted(set(re.findall(r'href="([^"/]+)"', fetch(folder).decode())))
    found = [n for n in names if re.fullmatch(pattern, n)]
    if len(found) != 1:
        raise OSError(f"expected one file like {pattern}, found {found}")
    return folder + found[0]


# --- which of the 256 files holds a listener -------------------------------------------------

_M = 0xFFFFFFFF
_SEED = 0x7A5B22367996DCFD  # PostgreSQL: HASH_PARTITION_SEED
_ADD = 0x49A0F4DD15E5A8E3  # PostgreSQL: hash_combine64 with an empty left side


def _rot(x: int, k: int) -> int:
    return ((x << k) | (x >> (32 - k))) & _M


def file_number(user_id: int, parts: int = 256) -> int:
    """PostgreSQL's hash partition for an integer key: hashint4extended, combined, modulo the parts."""
    a = b = c = (0x9E3779B9 + 4 + 3923095) & _M
    a, b = (a + (_SEED >> 32)) & _M, (b + (_SEED & _M)) & _M
    a = ((a - c) & _M) ^ _rot(c, 4)
    c = (c + b) & _M
    b = ((b - a) & _M) ^ _rot(a, 6)
    a = (a + c) & _M
    c = ((c - b) & _M) ^ _rot(b, 8)
    b = (b + a) & _M
    a = ((a - c) & _M) ^ _rot(c, 16)
    c = (c + b) & _M
    b = ((b - a) & _M) ^ _rot(a, 19)
    a = (a + c) & _M
    c = ((c - b) & _M) ^ _rot(b, 4)
    b = (b + a) & _M
    a = (a + user_id) & _M
    c = ((c ^ b) - _rot(b, 14)) & _M
    a = ((a ^ c) - _rot(c, 11)) & _M
    b = ((b ^ a) - _rot(a, 25)) & _M
    c = ((c ^ b) - _rot(b, 16)) & _M
    a = ((a ^ c) - _rot(c, 4)) & _M
    b = ((b ^ a) - _rot(a, 14)) & _M
    c = ((c ^ b) - _rot(b, 24)) & _M
    return ((((b << 32) | c) + _ADD) & ((1 << 64) - 1)) % parts


# --- the tar and the parquet files inside it -------------------------------------------------


@dataclass(frozen=True)
class Member:
    number: int
    start: int
    size: int


def members(url: str) -> Iterator[Member]:
    """Walks the tar headers only. Each parquet file is named <number>.parquet."""
    at = 0
    while True:
        block = fetch(url, at, 1536)
        used = 0
        while used + 512 <= len(block):
            head = block[used : used + 512]
            name = head[:100].split(b"\0", 1)[0].decode()
            if not name:
                return
            size = int(head[124:136].strip(b"\0 ") or b"0", 8)
            if name.endswith(".parquet"):
                yield Member(int(name.rsplit("/", 1)[-1].split(".")[0]), at + used + 512, size)
            used += 512 + (size + 511) // 512 * 512
        at += used


class RemoteFile(io.RawIOBase):
    """One parquet file inside the tar. Reads come from the parts fetched so far, or from the server."""

    def __init__(self, url: str, member: Member) -> None:
        self.url, self.member, self.at = url, member, 0
        self.parts: list[tuple[int, bytes]] = []
        self.fetched = 0
        self.load(max(0, member.size - FOOTER), min(FOOTER, member.size))

    def load(self, start: int, length: int) -> None:
        self.parts.append((start, fetch(self.url, self.member.start + start, length)))
        self.fetched += length

    def drop(self) -> None:
        del self.parts[1:]  # keep the index, free the rest

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.at

    def size(self) -> int:
        return self.member.size

    def seek(self, offset: int, whence: int = 0) -> int:
        self.at = offset + (0, self.at, self.member.size)[whence]
        return self.at

    def read(self, n: int = -1) -> bytes:
        n = self.member.size - self.at if n < 0 else min(n, self.member.size - self.at)
        for start, body in self.parts:
            if start <= self.at and self.at + n <= start + len(body):
                out = body[self.at - start : self.at - start + n]
                break
        else:
            out = fetch(self.url, self.member.start + self.at, n)
            self.fetched += n
        self.at += n
        return out


def open_parquet(url: str, member: Member) -> tuple[RemoteFile, pq.ParquetFile]:
    remote = RemoteFile(url, member)
    return remote, pq.ParquetFile(pa.PythonFile(remote, mode="r"))
