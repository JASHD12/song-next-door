"""Songs by artists from outside South Asia that the same listeners play: "International" on the site.

The listeners are the ones of choose.py, chosen because they play a lot of Indian music. Their whole histories were fetched,
so the foreign songs in them need no further download. A foreign artist is one with a country in MusicBrainz that is not in
South Asia, and that choose.py did not count as ours. Without a country nobody knows, so the artist is left out. A song
of an Indian and a foreign artist stays with the Indian songs.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from hashlib import blake2b
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from .artists import SOUTH_ASIA
from .choose import Top, countries
from .search import fold
from .songs import FIRST, IDS, LAST, READ, smaller
from .titles import LISTED, plain, split_title

LEAST = 40  # listeners that a song needs to be read at all. Below this there are 200,000 more songs, too many for the memory
# Not music, or not for this list: sleep noises, songs for small children, speech
NOT_SONGS = re.compile(
    r"\b(?:white|brown|pink) noise\b|\brain sounds?\b|\bsleep (?:sounds?|music|aid)\b|\bnature sounds?\b|\basmr\b|\bbinaural\b|\bnursery\b|"
    r"\bcocomelon\b|\bpinkfong\b|\bbaby shark\b|\bpodcast\b|\baudiobook\b|\bchapter \d+\b|\bepisode \d+\b"
)


@dataclass(frozen=True)
class Foreign:
    """names: MusicBrainz id -> name. by_name: for plays without an id, the whole credit in small letters -> id."""

    names: dict[str, str]
    by_name: dict[str, str]


def artists(raw: Path) -> Foreign:
    wanted = json.loads((raw / "wanted.json").read_text(encoding="utf8"))
    ours, our_names = set(wanted["ids"]), set(wanted["names"])
    top, where = Top(raw), countries(raw)
    reach = top.reach()
    names: dict[str, str] = {}
    by_name: dict[str, str] = {}
    for i in np.argsort(-reach, kind="stable").tolist():  # the best known spelling and the best known namesake lead
        name, mbid = top.names[i]
        if mbid and mbid not in ours and where.get(mbid, "") not in ("", *SOUTH_ASIA):
            names.setdefault(mbid, name)
            if plain(name) not in our_names:
                by_name.setdefault(plain(name), mbid)
    return Foreign(names, by_name)


_ALL: tuple[Foreign, frozenset[str]]


def _start(foreign: Foreign, ours: frozenset[str]) -> None:
    global _ALL
    _ALL = foreign, ours


def _number(text: str) -> int:
    return int.from_bytes(blake2b(text.encode(), digest_size=8).digest(), "little")


def _title_number(title: str) -> int:
    base, version = split_title(title)
    return _number(f"{fold(base) or base}\n{version}") if base else 0


def _read(file: Path) -> tuple[pa.Table, np.ndarray] | None:
    """The foreign plays of one file, with the artist's ids as the credit, and the number of the song of each."""
    foreign, ours = _ALL
    if pq.read_schema(file).names == ["user_id"]:
        return None
    table = pq.read_table(file, columns=[*READ, IDS]).combine_chunks()
    time = np.asarray(table["listened_at"])
    table = table.filter(pa.array((time > FIRST) & (time < LAST)))
    # The artists of each play as one text, so that every different one is looked at once.
    ids = pc.fill_null(pc.binary_join(table[IDS].combine_chunks().cast(pa.list_(pa.string())), " "), "")
    names = pc.binary_join_element_wise("name", pc.fill_null(table["artist_name"].combine_chunks(), ""), ":")
    people = pc.if_else(pc.equal(ids, ""), names, ids).dictionary_encode()
    credit: list[str] = []
    for text in people.dictionary.to_pylist():
        if text.startswith("name:"):
            mbid = foreign.by_name.get(plain(text[5:]))
            credit.append(LISTED + foreign.names[mbid] if mbid else "")
        else:
            some = text.split(" ")
            # The first name decides. The others are kept if they are known.
            fits = some[0] in foreign.names and not any(x in ours for x in some)
            credit.append(LISTED + LISTED.join(foreign.names[x] for x in some if x in foreign.names) if fits else "")
    who = np.asarray(people.indices)
    keep = np.array([bool(c) for c in credit], bool)[who]
    table, who = table.filter(pa.array(keep)), who[keep]
    titles = table["recording_name"].combine_chunks().fill_null("").dictionary_encode()
    title = np.array([_title_number(t) for t in titles.dictionary.to_pylist()], np.uint64)[np.asarray(titles.indices)]
    first = np.array([_number(plain(c[1:].split(LISTED)[0])) if c else 0 for c in credit], np.uint64)
    song = np.where(title == 0, np.uint64(0), title * np.uint64(0x9E3779B97F4A7C15) ^ first[who])
    table = table.set_column(table.schema.get_field_index("artist_name"), "artist_name", pa.array(np.array(credit, object)[who], pa.string()))
    return table.drop_columns([IDS]), song


def _heard(file: Path) -> tuple[np.ndarray, np.ndarray, int]:
    """Every (song, listener) of one file once. A listener's plays are all in one file."""
    found = _read(file)
    if found is None or not len(found[1]):
        return np.empty(0, np.uint64), np.empty(0, np.int64), 0
    table, song = found
    both = np.unique(np.rec.fromarrays([song, np.asarray(table["user_id"])], names="song,user"))
    songs, count = np.unique(both["song"], return_counts=True)
    return songs, count, table.num_rows


def _chosen(job: tuple[Path, np.ndarray]) -> pa.Table | None:
    found = _read(job[0])
    return None if found is None else smaller(found[0].filter(pa.array(np.isin(found[1], job[1]))))


def _files(raw: Path) -> list[Path]:
    return sorted((raw / "listens").glob("*.parquet"), key=lambda p: int(p.stem))


def load(raw: Path, least: int = LEAST, cores: int = 2, log=print) -> pa.Table:
    """All plays of foreign songs that at least `least` listeners played."""
    wanted = frozenset(json.loads((raw / "wanted.json").read_text(encoding="utf8"))["ids"])
    foreign = artists(raw)
    log(f"foreign artists with a country: {len(foreign.names):,}")
    with ProcessPoolExecutor(cores, initializer=_start, initargs=(foreign, wanted)) as team:
        parts = list(team.map(_heard, _files(raw)))
        songs, back = np.unique(np.concatenate([p[0] for p in parts]), return_inverse=True)
        reach = np.bincount(back, weights=np.concatenate([p[1] for p in parts])).astype(np.int64)
        log(f"their plays: {sum(p[2] for p in parts):,}, different songs {len(songs):,}")
        for n in (5, 10, 20, 30, 40, 60, 80, 100, 150, 200):
            log(f"  songs with {n:3d} or more listeners: {(reach >= n).sum():,}")
        known = songs[(reach >= least) & (songs != 0)]
        tables = [t for t in team.map(_chosen, ((f, known) for f in _files(raw))) if t is not None]
    return pa.concat_tables(tables)


def both(ours: pa.Table, foreign: pa.Table) -> pa.Table:
    """One table for songs.build. The column "foreign" says where a play comes from. Who played nothing of ours is left
    out, so that songs.build gives every listener the same number with and without the foreign songs."""
    foreign = foreign.filter(pc.is_in(foreign["user_id"], value_set=pc.unique(ours["user_id"])))
    ours = smaller(ours)
    foreign = smaller(foreign).select(ours.column_names)
    return pa.concat_tables([t.append_column("foreign", pa.array(np.full(t.num_rows, yes))) for t, yes in ((ours, False), (foreign, True))])


def no_song(fact: dict) -> bool:
    """Noises, songs for small children and speech stay out."""
    return any(NOT_SONGS.search(plain(text)) for text in (fact["title"], *fact["singers"]))


def rows(facts: list[dict], least: int) -> Iterator[int]:
    """Foreign songs with enough listeners, best known first."""
    return (i for i, f in enumerate(facts) if f.get("foreign") and f["listeners"] >= least and not no_song(f))
