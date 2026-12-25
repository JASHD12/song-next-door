"""MusicBrainz, read from its own weekly file instead of asking its search 1,000 times: that file is made for such work, and the
search turned half of our questions away. `mbdump.tar.bz2` is the core data (CC0, 7 GB). Nothing of it is written to disk: it is
unpacked while it arrives and only what belongs to our songs is kept. Takes about half an hour, two threads and 2 GB.

Needs the program lbzip2 (or bzip2, slower). Gives the same as fetch.py did:
  recordings  number -> title, credit, first date, release groups     for the numbers in our facts
  named       "title|singer" -> such recordings                       for other recordings of our songs
  works       number of a recording -> works with their people and languages
"""

from __future__ import annotations

import shutil
import subprocess
import tarfile
import urllib.request
from collections import defaultdict
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Thread

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
from pyarrow import csv, parquet

from nextsong.rank import base_title
from nextsong.search import fold
from nextsong.source import fetch
from nextsong.years import CANCELLED, SCHEMA, YEARS, newest_core_file

from .fetch import AGENT

PIECE = 16_000_000
MOST = 30  # other recordings of one song
PERFORMANCE = "a3005666-a872-32c3-ad06-98af558e99b0"
_LINKS = "id link entity0 entity1 edits_pending last_updated link_order entity0_credit entity1_credit"
# All columns in their order, then those that are read (https://github.com/metabrainz/musicbrainz-server, CreateTables.sql, version SCHEMA)
TABLES = {
    "artist": ("id gid name sort_name b1 b2 b3 e1 e2 e3 type area gender comment edits_pending last_updated ended begin_area end_area", "id gid name"),
    "artist_credit_name": ("artist_credit position artist name join_phrase", "artist_credit position artist name"),
    "l_artist_work": (_LINKS, "link entity0 entity1"),
    "l_recording_work": (_LINKS, "link entity0 entity1"),
    "language": ("id iso_code_2t iso_code_2b iso_code_1 name frequency iso_code_3", "id iso_code_3"),
    "link": ("id link_type b1 b2 b3 e1 e2 e3 attribute_count created ended", "id link_type"),
    "link_type": (
        "id parent child_order gid entity_type0 entity_type1 name description link_phrase reverse_link_phrase long_link_phrase last_updated is_deprecated "
        "has_dates entity0_cardinality entity1_cardinality",
        "id gid name",
    ),
    "medium": ("id release position format name edits_pending last_updated track_count gid", "id release"),
    "recording": ("id gid name artist_credit length comment edits_pending last_updated video", "id gid name artist_credit"),
    "recording_gid_redirect": ("gid new_id created", "gid new_id"),
    "release": (
        "id gid name artist_credit release_group status packaging language script barcode comment edits_pending quality last_updated",
        "id artist_credit release_group status",
    ),
    "release_country": ("release country y m d", "release y m d"),
    "release_group": ("id gid name artist_credit type comment edits_pending last_updated", "id gid name"),
    "release_group_secondary_type": ("id name parent child_order description gid", "id name"),
    "release_group_secondary_type_join": ("release_group secondary_type created", "release_group secondary_type"),
    "release_unknown_country": ("release y m d", "release y m d"),
    "track": ("id gid recording medium position number name artist_credit length edits_pending last_updated is_data_track", "recording medium"),
    "work": ("id gid name type comment edits_pending last_updated", "id gid name"),
    "work_language": ("work language edits_pending created", "work language"),
}
TEXT = {"gid", "name", "iso_code_3"}
OFFICIAL = 1
_TAIL = r"\s*[\(\[].*$|\s+[-|]\s.*$"  # "(From ...)", "- Remix"


def _arrive(url: str, log) -> Iterator[bytes]:
    """The file, piece by piece, one piece ahead."""
    at = 0
    with ThreadPoolExecutor(1) as team:
        next_ = team.submit(_piece, url, 0)
        while part := next_.result():
            at += 1
            next_ = team.submit(_piece, url, at * PIECE)
            if at % 40 == 0:
                log(f"mbdump: {at * PIECE / 1e9:.1f} GB", flush=True)
            yield part


def _piece(url: str, start: int) -> bytes:
    if start >= _size(url):
        return b""
    return fetch(url, start, min(PIECE, _size(url) - start), tries=20)


_sizes: dict[str, int] = {}


def _size(url: str) -> int:
    if url not in _sizes:
        with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT, method="HEAD"), timeout=60) as reply:
            _sizes[url] = int(reply.headers["Content-Length"])
    return _sizes[url]


def _rows(file, table: str) -> Iterator[pa.RecordBatch]:
    """PostgreSQL's COPY as text. A row with more or fewer columns than TABLES says is an error."""
    every, read = (names.split() for names in TABLES[table])
    yield from csv.open_csv(
        file,
        csv.ReadOptions(column_names=every, block_size=1 << 24, use_threads=False),
        csv.ParseOptions(delimiter="\t", quote_char=False),
        csv.ConvertOptions(include_columns=read, column_types={c: pa.string() if c in TEXT else pa.int32() for c in read}, null_values=["\\N"]),
    )


def _plain(names: pa.Array) -> pa.Array:
    return pc.replace_substring_regex(pc.utf8_lower(names), pattern=_TAIL, replacement="")


class Reader:
    """Goes through the tables in the order of the file, which is by name, and keeps only what our songs need."""

    def __init__(self, ids: set[str], titles: set[str], singers: set[str], log=print) -> None:
        self.ids, self.log = pa.array(sorted(ids), pa.string()), log
        self.titles = pc.unique(_plain(pa.array(sorted(titles), pa.string())))
        self.singers = pc.unique(pc.utf8_lower(pa.array(sorted(singers), pa.string())))
        self.got: dict[str, pa.Table] = {}

    def keep(self, table: str, rows: pa.RecordBatch) -> pa.RecordBatch:
        got = self.got
        if table == "recording":
            ours = pc.is_in(rows["gid"], value_set=self.ids)
            named = pc.and_(pc.is_in(rows["artist_credit"], value_set=self.credits), pc.is_in(_plain(rows["name"]), value_set=self.titles))
            return rows.filter(pc.or_(ours, named))
        if table == "recording_gid_redirect":
            return rows.filter(pc.is_in(rows["gid"], value_set=self.ids))
        if table == "track":
            return rows.filter(pc.is_in(rows["recording"], value_set=got["recording"]["id"].combine_chunks()))
        if table == "work":
            return rows.filter(pc.is_in(rows["id"], value_set=self.works))
        return rows

    def before(self, table: str) -> None:
        """What has to be ready when a table begins."""
        if table == "recording":
            a, c = self.got["artist"], self.got["artist_credit_name"]
            who = a["id"].filter(pc.is_in(pc.utf8_lower(a["name"]), value_set=self.singers)).combine_chunks()
            some = pc.or_(pc.is_in(c["artist"], value_set=who), pc.is_in(pc.utf8_lower(c["name"]), value_set=self.singers))
            self.credits = pc.unique(c["artist_credit"].filter(some))
        if table == "track":
            self.got["recording"]
        if table == "work":
            lw = self.got["l_recording_work"]
            fits = lw.filter(pc.is_in(lw["entity0"], value_set=self.got["recording"]["id"].combine_chunks()))
            self.got["l_recording_work"], self.works = fits, pc.unique(fits["entity1"])

    def read(self, tar: tarfile.TarFile) -> dict[str, pa.Table]:
        for member in tar:
            if member.name == "SCHEMA_SEQUENCE" and (now := tar.extractfile(member).read().decode().strip()) != SCHEMA:
                raise ValueError(f"the file has tables of version {now}, this code knows version {SCHEMA}")
            table = member.name.removeprefix("mbdump/")
            if table not in TABLES:
                continue
            self.before(table)
            parts, count = [], 0
            for rows in _rows(tar.extractfile(member), table):
                count += rows.num_rows
                parts.append(self.keep(table, rows))
            self.got[table] = pa.Table.from_batches(parts)
            self.log(f"{table}: {count:,} rows, {self.got[table].num_rows:,} kept", flush=True)
            if len(self.got) == len(TABLES):
                return self.got
        raise ValueError(f"the file lacks {sorted(TABLES.keys() - self.got.keys())}")


def read(facts: list[dict], folder: Path, log=print) -> dict[str, dict]:
    """folder: what was kept of the tables, about 1 GB, so that a mistake later does not cost another half hour."""
    if (folder / "done").exists():
        return joined({t: parquet.read_table(folder / f"{t}.parquet") for t in TABLES}, facts)
    ids = {i for f in facts for i in f.get("mbids", ())}
    reader = Reader(ids, {f["title"] for f in facts}, {n for f in facts for n in f.get("singers", ())}, log)
    url = newest_core_file()
    log(url, flush=True)
    how = [shutil.which("lbzip2") or shutil.which("bzip2") or "bzip2", "-dc"] + (["-n", "2"] if shutil.which("lbzip2") else [])
    with subprocess.Popen(how, stdin=subprocess.PIPE, stdout=subprocess.PIPE, bufsize=1 << 20) as unpack:

        def feed() -> None:
            try:
                for part in _arrive(url, log):
                    unpack.stdin.write(part)
                unpack.stdin.close()
            except BrokenPipeError:  # the last table that we need has been read
                pass

        feeder = Thread(target=feed, daemon=True)
        feeder.start()
        with tarfile.open(fileobj=unpack.stdout, mode="r|", bufsize=1 << 20) as tar:
            got = reader.read(tar)
        unpack.kill()
    folder.mkdir(parents=True, exist_ok=True)
    for name, rows in got.items():
        parquet.write_table(rows, folder / f"{name}.parquet")
    (folder / "done").write_text(url, encoding="utf8")
    return joined(got, facts)


def _lists(keys, values) -> dict[int, list]:
    out = defaultdict(list)
    for k, v in zip(keys, values, strict=True):
        out[k].append(v)
    return out


def joined(got: dict[str, pa.Table], facts: list[dict]) -> dict[str, dict]:
    """The tables as the three lists named above."""
    col = lambda t, c: np.asarray(pc.fill_null(got[t][c], -1))  # noqa: E731
    rec = got["recording"].to_pylist()
    # Releases of our recordings
    medium = np.zeros(col("medium", "id").max(initial=0) + 1, np.int32)
    medium[col("medium", "id")] = col("medium", "release")
    track_rec, track_rel = col("track", "recording"), medium[col("track", "medium")]
    wanted = np.unique(track_rel)
    date: dict[int, str] = {}
    for t in ("release_country", "release_unknown_country"):
        some = np.isin(col(t, "release"), wanted)
        for r, y, m, d in zip(*(col(t, c)[some].tolist() for c in ("release", "y", "m", "d")), strict=True):
            if y in YEARS:
                said = f"{y}" + (f"-{m:02d}" + (f"-{d:02d}" if d > 0 else "") if m > 0 else "")
                date[r] = min(said, date.get(r, "9"))
    some = np.isin(col("release", "id"), wanted)
    release = {r: (c, g, s) for r, c, g, s in zip(*(col("release", c)[some].tolist() for c in ("id", "artist_credit", "release_group", "status")), strict=True)}
    kinds_of = dict(zip(col("release_group_secondary_type", "id").tolist(), got["release_group_secondary_type"]["name"].to_pylist(), strict=True))
    j = "release_group_secondary_type_join"
    kinds = _lists(col(j, "release_group").tolist(), [kinds_of[k] for k in col(j, "secondary_type").tolist()])
    groups = pa.array(sorted({g for _, g, _ in release.values()}), pa.int32())
    group = {r["id"]: r for r in got["release_group"].filter(pc.is_in(got["release_group"]["id"], value_set=groups)).to_pylist()}
    # Credits
    credits = pa.array(sorted({r["artist_credit"] for r in rec} | {c for c, _, _ in release.values()}), pa.int32())
    names = (
        got["artist_credit_name"]
        .filter(pc.is_in(got["artist_credit_name"]["artist_credit"], value_set=credits))
        .sort_by([("artist_credit", "ascending"), ("position", "ascending")])
    )
    kind = {r["id"]: r for r in got["link_type"].to_pylist()}
    link = np.full(col("link", "id").max(initial=0) + 1, -1, np.int32)
    link[col("link", "id")] = col("link", "link_type")
    of_work = got["l_artist_work"].filter(pc.is_in(got["l_artist_work"]["entity1"], value_set=got["work"]["id"].combine_chunks())).to_pylist()
    people = pa.array(sorted({*names["artist"].to_pylist(), *(x["entity0"] for x in of_work)}), pa.int32())
    artist = {r["id"]: r for r in got["artist"].filter(pc.is_in(got["artist"]["id"], value_set=people)).to_pylist()}
    credit = _lists(names["artist_credit"].to_pylist(), [[artist[r["artist"]]["gid"], artist[r["artist"]]["name"], r["name"]] for r in names.to_pylist()])
    # Works
    code = dict(zip(col("language", "id").tolist(), got["language"]["iso_code_3"].to_pylist(), strict=True))
    spoken = _lists(col("work_language", "work").tolist(), [code.get(x) or "und" for x in col("work_language", "language").tolist()])
    makers = _lists([x["entity1"] for x in of_work], [[kind[int(link[x["link"]])]["name"], artist[x["entity0"]]["gid"], artist[x["entity0"]]["name"]] for x in of_work])
    work = {w["id"]: {"id": w["gid"], "title": w["name"], "languages": spoken.get(w["id"], []), "people": makers.get(w["id"], [])} for w in got["work"].to_pylist()}
    sung = [x for x in got["l_recording_work"].to_pylist() if kind[int(link[x["link"]])]["gid"] == PERFORMANCE and x["entity1"] in work]
    works_of = _lists([x["entity0"] for x in sung], [work[x["entity1"]] for x in sung])
    # Recordings
    releases = _lists(track_rec.tolist(), track_rel.tolist())
    every: dict[int, dict] = {}
    for r in rec:
        albums: dict[str, dict] = {}
        for n in dict.fromkeys(releases.get(r["id"], ())):
            c, g, status = release[n]
            if status in (OFFICIAL, -1) and g in group:
                old = albums.get(group[g]["gid"], {"date": ""})
                albums[group[g]["gid"]] = {
                    "title": group[g]["name"], "kinds": kinds.get(g, []), "credit": credit.get(c, []), "date": min(filter(None, (old["date"], date.get(n))), default=""),
                }  # fmt: skip
        first = min((date[n] for n in releases.get(r["id"], ()) if n in date and release[n][2] != CANCELLED), default="")
        every[r["id"]] = {"id": r["gid"], "title": r["name"], "credit": credit.get(r["artist_credit"], []), "date": first, "groups": albums}
    number = {x["id"]: i for i, x in every.items()}
    number |= {old: new for old, new in zip(got["recording_gid_redirect"]["gid"].to_pylist(), got["recording_gid_redirect"]["new_id"].to_pylist(), strict=True) if new in every}
    by_title = _lists([base_title(x["title"]) for x in every.values()], list(every))
    named = {}
    for f in facts:
        singer = next(iter(f.get("singers", ())), "")
        fits = [i for i in by_title.get(base_title(f["title"]), ()) if fold(singer) in {fold(n) for _, *some in every[i]["credit"] for n in some}] if fold(singer) else []
        fits.sort(key=lambda i: (every[i]["date"] or "9", every[i]["id"]))
        named[f"{f['title']}|{singer}"] = {every[i]["id"]: every[i] for i in fits[:MOST]}
    recordings = {i: every[number[i]] if i in number else None for f in facts for i in f.get("mbids", ())}
    shown = {r["id"] for some in (recordings.values(), *(x.values() for x in named.values())) for r in some if r}
    return {"recordings": recordings, "named": named, "works": {every[i]["id"]: works_of.get(i, []) for i in every if every[i]["id"] in shown}}
