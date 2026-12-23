"""Reads each artist's country, other spellings and Apple number from MusicBrainz's public artist file (CC0)."""

from __future__ import annotations

import json
import os
import re
import subprocess
import tarfile
from collections.abc import Iterator
from itertools import islice
from multiprocessing import Pool
from pathlib import Path
from threading import Semaphore

from .source import fetch

FOLDER = "https://data.metabrainz.org/pub/musicbrainz/data/json-dumps/"
SOUTH_ASIA = {"IN", "PK", "BD", "LK", "NP"}
_APPLE = re.compile(r"https?://(?:itunes|music|geo\.music)\.apple\.com/(?:[a-z]{2}/)?artist/(?:[^/?]+/)?(?:id)?(\d+)")


def newest_artist_file() -> str:
    names = re.findall(r'href="(\d{8}-\d{6})/"', fetch(FOLDER).decode())
    return f"{FOLDER}{max(names)}/artist.tar.xz"


def area_country(artist: dict) -> str | None:
    """The artist's country. Some only have it as the code of their area or place of birth."""
    if artist.get("country"):
        return artist["country"]
    for key in ("area", "begin-area"):
        codes = (artist.get(key) or {}).get("iso-3166-1-codes") or [c[:2] for c in (artist.get(key) or {}).get("iso-3166-2-codes") or []]
        if codes:
            return codes[0]
    return None


def apple_numbers(artist: dict) -> list[int]:
    """The artist's own Apple Music numbers, from the links that MusicBrainz lists."""
    links = [((r.get("url") or {}).get("resource") or "") for r in artist.get("relations") or []]
    return sorted({int(m.group(1)) for link in links if (m := _APPLE.match(link))})


_KEEP: set[str] = set()


def _start(keep: set[str]) -> None:
    _KEEP.update(keep)


def _read_lines(lines: list[bytes]) -> tuple[int, list[str], list[str]]:
    table, details = [], []
    for line in lines:
        artist = json.loads(line)
        country = area_country(artist)
        if country:
            table.append(f"{artist['id']}\t{country}\t{artist['name']}\n")
        if artist["id"] in _KEEP:
            names = sorted({a["name"] for a in artist.get("aliases") or [] if a.get("name")} - {artist["name"]})
            row = {"id": artist["id"], "name": artist["name"], "other": names, "apple": apple_numbers(artist)}
            details.append(json.dumps(row, ensure_ascii=False) + "\n")
    return len(lines), table, details


def _chunks(packed: Path, size: int = 400) -> Iterator[list[bytes]]:
    """Lines of the one big file inside the archive. The xz program unpacks on its own processor cores."""
    with (
        subprocess.Popen(["xz", "-dc", "-T0", str(packed)], stdout=subprocess.PIPE, bufsize=1 << 22) as xz,
        tarfile.open(fileobj=xz.stdout, mode="r|", bufsize=1 << 20) as tar,
    ):
        for member in tar:
            if member.name == "mbdump/artist":
                file = tar.extractfile(member)
                while lines := list(islice(file, size)):
                    yield lines


def read_artists(packed: Path, keep: set[str], out: Path, log=print) -> None:
    """Writes artist_country.tsv for everyone, and artist_details.jsonl (other spellings, Apple numbers) for `keep`."""
    seen = kept = 0
    with (
        Pool(max(1, (os.cpu_count() or 2) - 1), _start, (keep,)) as team,
        (out / "artist_country.tsv.part").open("w", encoding="utf8") as table,
        (out / "artist_details.jsonl.part").open("w", encoding="utf8") as details,
    ):
        room = Semaphore(24)  # so that unpacking does not run far ahead and fill the memory

        def careful() -> Iterator[list[bytes]]:
            for lines in _chunks(packed):
                room.acquire()
                yield lines

        for n, a, b in team.imap(_read_lines, careful()):
            room.release()
            table.writelines(a)
            details.writelines(b)
            seen, kept = seen + n, kept + len(b)
            if seen // 500_000 != (seen - n) // 500_000:
                log(f"artists read {seen:,}, details kept {kept:,}")
    for name in ("artist_country.tsv", "artist_details.jsonl"):
        (out / f"{name}.part").rename(out / name)
    log(f"done: artists {seen:,}, details kept {kept:,}")
