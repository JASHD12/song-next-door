"""Turns raw plays into songs and visits: joins versions and spellings, names the film, cuts visits."""

from __future__ import annotations

import hashlib
import json
import re
import secrets
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from . import display
from .lines import json_lines
from .score import Plays
from .search import fold, pairs_of
from .titles import film_name, singers, singers_first, split_title
from .titles import table as hand_list

GAP = 30 * 60  # seconds: a longer pause starts a new visit
FIRST, LAST = 1_104_537_600, 1_800_000_000  # 2005 to early 2027: times outside are mistakes
READ = ["user_id", "listened_at", "artist_name", "release_name", "recording_name", "recording_mbid"]
IDS = "artist_credit_mbids"
# Titles that many different songs share. For these the film must match as well.
GENERIC = {"title track", "title song", "theme", "theme song", "intro", "outro", "interlude", "alaap", "alap", "prelude"}


COLLECTION = re.compile(
    r"\b(?:best|hits?|jukebox|collection|playlist|top \d+|love songs|essentials?|evergreen|golden|mixtape|favou?rites?|valentine|"
    r"special|anthems|classics|unforgettable|ultimate|various|now that|party|vol(?:ume)? ?\d*|mashup|romantic|songs of|songs from)\b"
)


class Join:
    """Union-find: which raw recordings are one song."""

    def __init__(self, n: int) -> None:
        self.up = list(range(n))

    def root(self, i: int) -> int:
        while self.up[i] != i:
            self.up[i] = self.up[self.up[i]]
            i = self.up[i]
        return i

    def one(self, a: int, b: int) -> None:
        a, b = self.root(a), self.root(b)
        if a != b:
            self.up[max(a, b)] = min(a, b)


def _by_id(ids: pa.Array, wanted: pa.Array) -> tuple[np.ndarray, np.ndarray]:
    """Per row: (has artist ids at all, at least one of them is wanted)."""
    count = np.asarray(pc.fill_null(pc.list_value_length(ids), 0))
    row = np.repeat(np.arange(len(ids)), count)
    hit = np.asarray(pc.fill_null(pc.is_in(pc.list_flatten(ids), value_set=wanted), False))
    return count > 0, np.bincount(row[hit], minlength=len(ids)) > 0


def load(raw: Path, ids: set[str], names: set[str], small: bool = False) -> pa.Table:
    """Every play of a wanted artist. Artist ids decide; the name decides only where no id is known."""
    parts, wanted = [], pa.array(sorted(ids), pa.string())
    for file in sorted(raw.glob("*.parquet"), key=lambda p: int(p.stem)):
        if pq.read_schema(file).names == ["user_id"]:
            continue
        table = pq.read_table(file, columns=[*READ, IDS]).combine_chunks()
        credit = table["artist_name"].combine_chunks().dictionary_encode()
        by_name = np.array([bool(c) and any(s in names for s in singers(c)) for c in credit.dictionary.to_pylist()], bool)
        named = by_name[np.asarray(credit.indices.fill_null(0))] & ~np.asarray(credit.indices.is_null())
        has, hit = _by_id(table[IDS].combine_chunks(), wanted)
        time = np.asarray(table["listened_at"])
        keep = np.where(has, hit, named) & (time > FIRST) & (time < LAST)
        table = table.filter(pa.array(keep)).drop_columns([IDS])
        parts.append(smaller(table) if small else table)
    return pa.concat_tables(parts)


def alike(a: str, b: str) -> float:
    """0 to 1: how many neighbouring letters two folded titles share."""
    x, y = pairs_of(a), pairs_of(b)
    return 2 * len(x & y) / (len(x) + len(y))


def join_versions(raw: list[tuple[str, str, str, str]], weight: np.ndarray, same: dict[str, str]) -> np.ndarray:
    """raw = (title, credit, recording id, album). One number per raw recording; equal numbers are the same song.

    A recording id joins two rows only if their titles are alike. Some files carry a wrong id, and without this check
    one such row glued "Agar Tum Saath Ho" to "Raanjhan".
    """
    join = Join(len(raw))
    by_id: dict[tuple[str, str], list[tuple[str, int]]] = defaultdict(list)
    by_title: dict[tuple[str, str, str], dict[str, int]] = defaultdict(dict)
    for i in np.argsort(-weight, kind="stable"):  # most played first, so the main version leads
        title, credit, mbid, album = raw[i]
        base, version = split_title(title)
        flat = fold(base) or base
        if mbid:
            for other, j in by_id[mbid, version]:
                if alike(flat, other) >= 0.5:
                    join.one(j, int(i))
                    break
            else:
                by_id[mbid, version].append((flat, int(i)))
        extra = film_name(title, album)[0] if base in GENERIC else ""
        people = by_title[(flat, version, extra)]
        for s in singers(credit):
            join.one(people.setdefault(same.get(s, s), int(i)), int(i))
    return np.array([join.root(i) for i in range(len(raw))])


TEXT = pa.dictionary(pa.int32(), pa.string())


def smaller(table: pa.Table) -> pa.Table:
    """The same table with every different name kept once. With tens of millions of plays this saves gigabytes."""
    for i, field in enumerate(table.schema):
        if field.type == pa.string():
            table = table.set_column(i, field.name, pc.fill_null(table[field.name], "").cast(TEXT))
    return table


def _codes(column: pa.ChunkedArray) -> tuple[np.ndarray, list[str]]:
    """Numbers of 32 bits, to save memory: make them larger before you multiply."""
    if column.type == TEXT:
        coded = column.unify_dictionaries().combine_chunks()
        # Arrow may keep a name twice, so names are numbered anew.
        names = coded.dictionary.dictionary_encode()
        return np.asarray(names.indices, dtype=np.int32)[np.asarray(coded.indices)], names.dictionary.to_pylist()
    coded = column.combine_chunks().fill_null("").dictionary_encode()
    return np.asarray(coded.indices, dtype=np.int32), coded.dictionary.to_pylist()


def secret(file: Path) -> bytes:
    """A random key, made once and kept with the raw files. It must never leave them: it links new numbers to old ones."""
    if not file.exists():
        file.write_bytes(secrets.token_bytes(32))
        file.chmod(0o600)
    return file.read_bytes()


def shuffled(people: np.ndarray, key: bytes) -> np.ndarray:
    """A new number for each listener. The same key gives the same numbers, so test people stay test people."""
    mark = [hashlib.blake2b(str(int(p)).encode(), key=key, digest_size=16).digest() for p in people]
    new = np.empty(len(people), np.int64)
    new[sorted(range(len(people)), key=lambda i: mark[i])] = np.arange(len(people))
    return new


def build(table: pa.Table, same: dict[str, str], key: bytes = b"test") -> tuple[Plays, list[dict]]:
    """The cleaned plays and one row of facts per song, most listeners first."""
    titles, title_text = _codes(table["recording_name"])
    credits, credit_text = _codes(table["artist_name"])
    ids, id_text = _codes(table["recording_mbid"])
    albums, album_text = _codes(table["release_name"])

    # Every different (title, credit, recording id), then the song it belongs to.
    kinds, first, kind = np.unique((titles.astype(np.int64) * len(credit_text) + credits) * len(id_text) + ids, return_index=True, return_inverse=True)
    raw = [(title_text[titles[i]], credit_text[credits[i]], id_text[ids[i]], album_text[albums[i]]) for i in first]
    del credits, ids
    people, listener = np.unique(np.asarray(table["user_id"]), return_inverse=True)
    listener = shuffled(people, key)[listener]  # the pack must not say who is who
    time = np.asarray(table["listened_at"], dtype=np.int64)
    ours = ~np.asarray(table["foreign"]) if "foreign" in table.column_names else None
    del table  # gigabytes, if the caller does not hold it either
    root = join_versions(raw, np.bincount(kind, minlength=len(kinds)), same)

    # Order songs by different listeners.
    roots, song_of_kind = np.unique(root, return_inverse=True)
    song = song_of_kind[kind]
    both = np.unique(listener * len(roots) + song)
    reach = np.bincount(both % len(roots), minlength=len(roots))
    order = np.argsort(-reach, kind="stable")
    rank = np.empty(len(order), dtype=np.int64)
    rank[order] = np.arange(len(order))
    song = rank[song]

    # Film of each play, as a number.
    _, a_first, album = np.unique(titles.astype(np.int64) * len(album_text) + albums, return_index=True, return_inverse=True)
    films = [film_name(title_text[titles[i]], album_text[albums[i]]) for i in a_first]
    names = {name: i for i, name in enumerate(sorted({f for f, _ in films if f}))}
    film = np.array([names.get(f, -1) for f, _ in films])[album]
    sure = np.array([s for _, s in films])[album]
    del titles, albums, album, both

    facts = describe(song, listener, kind, raw, film, sure, sorted(names), len(roots), same)
    if ours is not None:  # one play under an Indian artist's name is enough to make the song ours, see world.py
        for f, mine in zip(facts, (np.bincount(song[ours], minlength=len(roots)) > 0).tolist(), strict=True):
            f["foreign"] = not mine

    del kind, kinds, first, raw, root, roots, song_of_kind, sure
    turn = np.argsort(listener * 2**32 + time, kind="stable")
    listener = listener[turn]
    time = time[turn]
    song = song[turn]
    film = film[turn]
    del turn
    new = np.r_[True, (listener[1:] != listener[:-1]) | (np.diff(time) > GAP)]
    visit = np.cumsum(new) - 1
    keep = ~np.r_[False, (song[1:] == song[:-1]) & (visit[1:] == visit[:-1])]
    # A visit belongs to the month in which it began.
    month = (time[new].astype("datetime64[s]").astype("datetime64[M]").astype(np.int64) + 1970 * 12)[visit]
    del time, new
    return Plays(listener[keep], visit[keep], song[keep], month[keep], film[keep], len(facts)), facts


def _leaders(what: np.ndarray, count: np.ndarray) -> np.ndarray:
    """For each song (row 0 of what) the entry with the highest count."""
    best = np.lexsort((-count, what[0]))
    return best[np.r_[True, np.diff(what[0][best]) != 0]]


def describe(song, listener, kind, raw, film, sure, film_names, songs, same) -> list[dict]:
    """Title, singers and film that most different listeners saw."""
    facts: list[dict] = [{} for _ in range(songs)]
    people = int(listener.max()) + 1
    # Different listeners of each (song, kind).
    seen = np.unique((song * len(raw) + kind) * people + listener) // people
    pair, count = np.unique(seen, return_counts=True)
    what = np.stack([pair // len(raw), pair % len(raw)])
    for j in _leaders(what, count):
        title, credit, _mbid, _ = raw[what[1][j]]
        facts[what[0][j]] = {"title": title, "credit": credit, "version": split_title(title)[1]}
    crew: list[dict[str, int]] = [defaultdict(int) for _ in range(songs)]
    ids: list[dict[str, int]] = [defaultdict(int) for _ in range(songs)]
    for s, k, n in zip(*what, count, strict=True):
        for name in singers(raw[k][1]):
            crew[s][same.get(name, name)] += int(n)
        if raw[k][2]:
            ids[s][raw[k][2]] += int(n)
    # Film: the name that most listeners saw, whether their file called it a soundtrack or not. An album named like the
    # song itself (a single) or like a collection says little, so it wins only when there is nothing better.
    has = film >= 0
    size = len(film_names) + 1
    seen = np.unique((song[has] * size + film[has]) * people + listener[has]) // people
    pair, count = np.unique(seen, return_counts=True)
    seen = np.unique((song[has][sure[has]] * size + film[has][sure[has]]) * people + listener[has][sure[has]]) // people
    pair_sure, count_sure = np.unique(seen, return_counts=True)
    really = np.zeros(len(pair))
    really[np.searchsorted(pair, pair_sure)] = count_sure
    what = np.stack([pair // size, pair % size])
    weak = np.array([bool(COLLECTION.search(n)) for n in film_names] + [False])[what[1]]
    own = np.array([film_names[f] == split_title(facts[s]["title"])[0] for s, f in zip(*what, strict=True)])
    worth = (count + 0.5 * really) * np.where(weak | own, 0.2, 1.0)
    for j in _leaders(what, worth):
        facts[what[0][j]] |= {"film": film_names[what[1][j]], "film_sure": bool(really[j] >= max(1, 0.1 * count[j]))}
    others: list[list[tuple[float, str]]] = [[] for _ in range(songs)]
    for j in np.flatnonzero(count >= 2):  # other films that at least two listeners saw; Apple's album may settle it later
        others[what[0][j]].append((-worth[j], film_names[what[1][j]]))
    reach = np.bincount(np.unique(song * people + listener) // people, minlength=songs)
    for s in range(songs):
        lead = [same.get(x, x) for x in singers(facts[s]["credit"])]
        rest = sorted((n for n in crew[s] if n not in lead), key=lambda n: -crew[s][n])
        facts[s] |= {
            "singers": singers_first(lead + [n for n in rest if crew[s][n] >= max(2, 0.2 * reach[s])][:6]),
            "listeners": int(reach[s]),
            "mbids": sorted(ids[s], key=lambda m: -ids[s][m])[:20],
            "films": [name for _, name in sorted(others[s])[:8]],
        }
        facts[s].setdefault("film", "")
        facts[s].setdefault("film_sure", False)
    return facts


def other_names(raw: Path, ids: set[str]) -> dict[str, str]:
    """Other spelling -> main name of the wanted artists: 'mohammad rafi' -> 'mohammed rafi'."""
    main, other = set(), defaultdict(set)
    for artist in json_lines(raw / "artist_details.jsonl"):
        if artist["id"] not in ids:
            continue
        name = singers(artist["name"])
        if len(name) != 1:
            continue
        main.add(name[0])
        for alias in artist["other"]:
            low = singers(alias)
            if len(low) == 1 and len(low[0]) > 3:
                other[low[0]].add(name[0])
    # A spelling that could mean two people, or that is somebody's main name, is not used.
    found = {a: next(iter(m)) for a, m in other.items() if a not in main and len(m) == 1}
    by_hand = hand_list("same.tsv")
    return {a: by_hand.get(m, m) for a, m in found.items()} | by_hand


def written(table: pa.Table, facts: list[dict], raw: Path | None = None, least: int = 5) -> dict[str, dict[str, str]]:
    """How to write films and people on the page: the spelling most files use, or MusicBrainz's spelling for artists."""
    films, people = set(), set()
    for f in facts:
        if f["listeners"] >= least:
            films.add(f["film"])
            people.update(f["singers"])
    main = {}
    for artist in json_lines(raw / "artist_details.jsonl") if raw else []:
        name = artist["name"]
        low = singers(name)
        if len(low) == 1 and low[0] in people and name.isascii():
            main.setdefault(low[0], name)
    seen: dict[str, Counter] = defaultdict(Counter)
    kinds = table.group_by(["recording_name", "release_name"]).aggregate([("user_id", "count_distinct")])
    for title, album, count in zip(*(kinds[c].to_pylist() for c in kinds.column_names), strict=True):
        name = film_name(title or "", album or "")[0]
        if name in films and name:
            seen[name][display.film(title or "", album or "")] += count
    credits = Counter({r["values"]: r["counts"] for r in pc.value_counts(table["artist_name"].combine_chunks()).to_pylist() if r["values"]})
    names = display.people(credits, main)
    return {"films": {n: c.most_common(1)[0][0] for n, c in sorted(seen.items())}, "people": {n: names[n] for n in sorted(people) if n in names}}


def save(plays: Plays, facts: list[dict], out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    table = pa.table(
        {
            "listener": pa.array(plays.listener, pa.int32()),
            "visit": pa.array(plays.visit, pa.int32()),
            "song": pa.array(plays.song, pa.int32()),
            "month": pa.array(plays.month, pa.int32()),
            "film": pa.array(plays.film, pa.int32()),
        }
    )
    pq.write_table(
        table, out / "plays.parquet", compression="zstd", compression_level=19, use_dictionary=["song", "film", "month"],
        column_encoding={"listener": "DELTA_BINARY_PACKED", "visit": "DELTA_BINARY_PACKED"},
    )  # fmt: skip
    (out / "songs.jsonl").write_text("".join(json.dumps(f, ensure_ascii=False) + "\n" for f in facts), encoding="utf8")


SLIM = ("title", "version", "singers", "film", "film_sure", "listeners", "apple", "year", "explicit", "sure_language")


def save_slim(plays: Plays, facts: list[dict], out: Path, least: int = 5) -> None:
    """The copy that goes into the pack: only what the engine reads. Albums are only compared inside one visit, so they
    are numbered anew in each visit, which makes the file much smaller. Titles with fewer than `least` listeners are left
    out: some are the names of private files, with phone numbers or addresses in them, and no page ever shows them."""
    size = int(plays.film.max()) + 2
    _, first, number = np.unique(plays.visit * size + plays.film + 1, return_index=True, return_inverse=True)
    start = np.flatnonzero(np.r_[True, plays.visit[1:] != plays.visit[:-1]])
    small = np.where(plays.film < 0, -1, first[number] - start[np.searchsorted(start, first[number], side="right") - 1])
    slim = Plays(plays.listener, plays.visit, plays.song, plays.month, small, plays.songs)
    save(slim, [{k: f[k] for k in SLIM if k in f} | ({} if f["listeners"] >= least else {"title": ""}) for f in facts], out)


def read(out: Path) -> tuple[Plays, list[dict]]:
    facts = json_lines(out / "songs.jsonl")
    t = pq.read_table(out / "plays.parquet")
    columns = [np.asarray(t[c]).astype(np.int64) for c in ("listener", "visit", "song", "month", "film")]
    return Plays(*columns, len(facts)), facts
