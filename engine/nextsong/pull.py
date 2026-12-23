"""Fetches every play of the chosen listeners: one small file per part of the public file. Safe to stop and start again."""

from __future__ import annotations

import json
import threading
import time
from collections import defaultdict
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from .source import CONNECTIONS, Member, file_number, members, open_parquet

LISTENS = r"listenbrainz-spark-dump-\d+-\d+-\d+-full\.tar"
COLUMNS = ["listened_at", "user_id", "artist_name", "release_name", "release_mbid", "recording_name", "recording_mbid"]
CREDITS = "artist_credit_mbids"
RUN = 16_000_000  # bytes per request: small requests spend most of their time waiting


def _span(group) -> tuple[int, int]:
    """First and last byte of a block of 100,000 rows."""
    chunks = [group.column(i) for i in range(group.num_columns)]
    starts = [c.data_page_offset if c.dictionary_page_offset is None else min(c.dictionary_page_offset, c.data_page_offset) for c in chunks]
    return min(starts), max(a + c.total_compressed_size for a, c in zip(starts, chunks, strict=True))


def _runs(spans: list[tuple[int, int, int]]) -> list[tuple[int, int, list[int]]]:
    """Joins neighbouring blocks into one request. Each span is (block number, first byte, last byte)."""
    out: list[tuple[int, int, list[int]]] = []
    for g, a, b in spans:
        if out and a - out[-1][1] < 64_000 and b - out[-1][0] <= RUN:
            out[-1] = (out[-1][0], b, [*out[-1][2], g])
        else:
            out.append((a, b, [g]))
    return out


def _one_file(url: str, member: Member, users: np.ndarray, out: Path) -> tuple[int, int]:
    """Returns (bytes fetched, plays kept)."""
    target = out / f"{member.number}.parquet"
    if target.exists():
        return 0, 0
    remote, file = open_parquet(url, member)
    wanted = pa.array(users, pa.int64())
    meta, tables = file.metadata, []
    spot = next(i for i in range(meta.num_columns) if meta.schema.column(i).path == "user_id")
    spans = []
    for g in range(meta.num_row_groups):
        stats = meta.row_group(g).column(spot).statistics
        if np.searchsorted(users, stats.min) < np.searchsorted(users, stats.max, side="right"):
            spans.append((g, *_span(meta.row_group(g))))
    for start, end, blocks in _runs(spans):
        remote.load(start, end - start)
        for g in blocks:
            table = file.read_row_group(g, columns=[*COLUMNS, CREDITS], use_threads=False)
            table = table.filter(pc.is_in(table["user_id"], value_set=wanted))
            seconds = pc.divide(table["listened_at"].cast(pa.int64()), 1_000_000_000)
            tables.append(table.set_column(table.schema.get_field_index("listened_at"), "listened_at", seconds))
        remote.drop()
    partial = target.with_suffix(".part")
    kept = 0
    if tables:
        whole = pa.concat_tables(tables)
        kept = whole.num_rows
        pq.write_table(whole, partial, compression="zstd", row_group_size=1 << 20)
    else:
        pq.write_table(pa.table({"user_id": pa.array([], pa.int64())}), partial)
    partial.rename(target)
    return remote.fetched, kept


def _contents(url: str, keep: Path) -> Iterator[Member]:
    """The table of contents of the tar. Reading it takes minutes, so it is saved for the next start."""
    if keep.exists():
        saved = json.loads(keep.read_text())
        if saved["url"] == url:
            yield from (Member(*m) for m in saved["members"])
            return
    found = []
    for member in members(url):
        found.append((member.number, member.start, member.size))
        yield member
    keep.write_text(json.dumps({"url": url, "members": found}))


def pull(url: str, users: list[int], out: Path, log=print) -> None:
    out.mkdir(parents=True, exist_ok=True)
    by_file = defaultdict(list)
    for u in users:
        by_file[file_number(u)].append(u)
    begun, lock, total = time.time(), threading.Lock(), [0, 0, 0]

    def work(member: Member) -> None:
        got, kept = _one_file(url, member, np.array(sorted(by_file[member.number]), dtype=np.int64), out)
        with lock:
            total[0] += 1
            total[1] += got
            total[2] += kept
            if total[0] % 8 == 0:
                speed = total[1] / 1e6 / (time.time() - begun)
                log(f"files {total[0]}/{len(by_file)}, {total[1] / 1e9:.1f} GB at {speed:.1f} MB/s, plays {total[2]:,}")

    with ThreadPoolExecutor(CONNECTIONS) as team:
        for _ in team.map(work, (m for m in _contents(url, out / "contents.json") if m.number in by_file)):
            pass
    log(f"done: {total[1] / 1e9:.1f} GB, plays {total[2]:,}")
