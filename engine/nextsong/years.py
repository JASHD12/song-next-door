"""Release years from public-domain data only: Wikidata for films, MusicBrainz' core database file for the other songs.

A learned model may use these years. Apple's are never read here (docs/ML-PLAN.md, section 3).

The file is `mbdump.tar.bz2` in the folder named by https://data.metabrainz.org/pub/musicbrainz/data/fullexport/LATEST
(CC0, 7.9 GB). Its neighbour `mbdump-derived.tar.bz2` is not CC0 and is not needed.
"""

from __future__ import annotations

import bz2
import tarfile
import time
from collections.abc import Iterable, Iterator
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
from pyarrow import csv

from .search import fold
from .source import fetch
from .wikidata import Released

FOLDER = "https://data.metabrainz.org/pub/musicbrainz/data/fullexport/"
YEARS = range(1930, time.gmtime().tm_year + 1)  # dates outside are mistakes: India's first film with sound is from 1931
LATE = 9999  # stands for "no year"
CANCELLED = 6  # status of a release that was planned but never came out. MusicBrainz leaves these out of its own first dates too
SCHEMA = "31"  # MusicBrainz raises this number when a table changes. Then compare TABLES with the page below before raising it here
# All columns of each table in their order, then the two that are read. The file itself has no column names.
# https://github.com/metabrainz/musicbrainz-server/blob/master/admin/sql/CreateTables.sql
TABLES = {
    "medium": ("id release position format name edits_pending last_updated track_count gid", "id release"),
    "recording": ("id gid name artist_credit length comment edits_pending last_updated video", "id gid"),
    "recording_gid_redirect": ("gid new_id created", "new_id gid"),
    "release": (
        "id gid name artist_credit release_group status packaging language script barcode comment edits_pending quality last_updated",
        "id status",
    ),
    "release_country": ("release country date_year date_month date_day", "release date_year"),
    "release_unknown_country": ("release date_year date_month date_day", "release date_year"),
    "track": ("id gid recording medium position number name artist_credit length edits_pending last_updated is_data_track", "recording medium"),
}
NAMES = ("recording", "recording_gid_redirect")  # today's ids, and the old ids of recordings that were merged into another


def newest_core_file() -> str:
    return f"{FOLDER}{fetch(FOLDER + 'LATEST').decode().strip()}/mbdump.tar.bz2"


def _pairs(file, table: str, ids: pa.Array) -> Iterator[np.ndarray]:
    """The two columns as whole numbers, part by part. Instead of a recording id: its place in `ids`, or -1.

    The text format is PostgreSQL's COPY. Tabs and line ends inside a text are written as \\t and \\n, so a real one always
    ends a column or a row, and quotes mean nothing. A row with more or fewer columns than TABLES says is an error.
    """
    every, read = (names.split() for names in TABLES[table])
    parts = csv.open_csv(
        file,
        csv.ReadOptions(column_names=every, block_size=1 << 24),
        csv.ParseOptions(delimiter="\t", quote_char=False),
        csv.ConvertOptions(include_columns=read, column_types={c: pa.string() if c == "gid" else pa.int32() for c in read}, null_values=["\\N"]),
    )
    for part in parts:
        columns = [pc.index_in(c, value_set=ids) if c.type == pa.string() else c for c in part.columns]
        yield np.stack([np.asarray(pc.fill_null(c, -1)) for c in columns])


def _load(packed: Path, ids: pa.Array, log) -> dict[str, np.ndarray]:
    """Goes through the file once and stops after the last table it needs. Nothing is unpacked to disk.

    Any order of the tables gives the same result. Today `track`, the longest one, comes last, so only the tracks of the
    wanted recordings are kept. If it came first, all of them would be, in about 1 GB of memory.
    """
    got: dict[str, np.ndarray] = {}
    schema = None
    with bz2.open(packed) as plain, tarfile.open(fileobj=plain, mode="r|", bufsize=1 << 20) as tar:
        for member in tar:
            if member.name == "SCHEMA_SEQUENCE":
                schema = tar.extractfile(member).read().decode().strip()
                if schema != SCHEMA:
                    raise ValueError(f"{packed.name} has tables of version {schema}, this code knows version {SCHEMA}")
            table = member.name.removeprefix("mbdump/")
            if table in TABLES:
                wanted = np.concatenate([got[t][0] for t in NAMES]) if got.keys() >= set(NAMES) else None
                parts, rows = [np.empty((2, 0), np.int32)], 0
                for pair in _pairs(tar.extractfile(member), table, ids):
                    rows += pair.shape[1]
                    if table in NAMES:
                        pair = pair[:, pair[1] >= 0]
                    elif table == "track" and wanted is not None:
                        pair = pair[:, np.isin(pair[0], wanted)]
                    parts.append(pair)
                got[table] = np.hstack(parts)
                log(f"{table}: {rows:,} rows read, {got[table].shape[1]:,} kept")
            if schema and len(got) == len(TABLES):
                return got
    raise ValueError(f"{packed.name} lacks {sorted(TABLES.keys() - got.keys()) or 'SCHEMA_SEQUENCE'}")


def _earliest(size: int, of: np.ndarray, year: np.ndarray) -> np.ndarray:
    first = np.full(size, LATE, np.int32)
    np.minimum.at(first, of, year)
    return first


def recording_years(packed: Path, wanted: Iterable[str], log=print) -> dict[str, int]:
    """Recording id -> year of the earliest release that has the recording. Ids without a known year are left out."""
    ids = sorted(set(wanted))
    got = _load(packed, pa.array(ids, pa.string()), log)
    release, status = got["release"]
    dated, year = np.hstack([got["release_country"], got["release_unknown_country"]])
    year = np.where((year >= YEARS[0]) & (year <= YEARS[-1]), year, LATE)
    of_release = _earliest(release.max() + 1, dated, year)
    of_release[release[status == CANCELLED]] = LATE
    medium, belongs = got["medium"]
    of_medium = np.full(medium.max() + 1, LATE, np.int32)
    of_medium[medium] = of_release[belongs]
    recording, on = got["track"]
    number, place = np.hstack([got[t] for t in NAMES])
    first = _earliest(max(recording.max(initial=0), number.max(initial=0)) + 1, recording, of_medium[on])
    return {ids[p]: int(first[n]) for n, p in zip(number, place, strict=True) if first[n] < LATE}


def _film_year(film: str, released: Released, about: int) -> int:
    """The year of the film, or `about` if the name does not help, or 0 if it shows that `about` is wrong.

    `about` is the song's year from MusicBrainz, 0 = unknown. It can be too late, because old songs come out again on
    collections, but hardly too early. So a film that is more than a year younger is not the song's film. (Songs may come
    out the winter before their film.) Of the others the youngest is the nearest. It is clear in two cases: no other is
    left, or the song came out within a year of it. Else the song is from one of these films but was first seen on a later
    collection. Then every year would be a guess, also the one from MusicBrainz.

    Only whole names count. `Released.year` also tries shorter ones, which is safe only next to a year that is about right:
    it would date "Awarapan 2" to 2007 and "Jewel Thief: The Heist Begins" to 1967.
    """
    name = fold(film)
    if name in released.by_hand:
        return released.by_hand[name]
    years = released.years.get(name, set()) if name else set()  # a name in a script that `fold` cannot read becomes ""
    if len(years) == 1:
        return min(years)
    could = [y for y in years if y <= about + 1]
    if not could:
        return about
    return max(could) if len(could) == 1 or about - max(could) <= 1 else 0


def open_years(facts: list[dict], released: Released, recorded: dict[str, int]) -> list[int]:
    """One year per song, 0 = unknown. `recorded` comes from `recording_years`.

    Reads only `mbids`, `film` and `film_sure`. The film must be the one that listeners' files name (`own_film` in match.py):
    `match.match` lets Apple's album choose another `film` for some songs, and nobody can see that in the facts afterwards.
    """
    out = []
    for f in facts:
        about = min((recorded[m] for m in f["mbids"] if recorded.get(m, 0) in YEARS), default=0)
        year = _film_year(f["film"], released, about) if f["film_sure"] else about
        out.append(year if year in YEARS or not year else about)  # a film of next year whose song is out already
    return out
