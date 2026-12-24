"""Songs by artists from outside South Asia that the same listeners play: "International" on the site.

The listeners are the ones of choose.py, chosen because they play a lot of Indian music. Their whole histories were fetched,
so the foreign songs in them need no further download. A foreign artist is one with a country in MusicBrainz that is not in
South Asia, and that choose.py did not count as ours. Without a country nobody knows, so the artist is left out. A song
of an Indian and a foreign artist stays with the Indian songs.
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass, replace
from hashlib import blake2b
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.parquet as pq

from . import display
from .apple import Apple, Matcher, Store, same_film
from .artists import SOUTH_ASIA
from .choose import Top, countries
from .corrections import OWN
from .engine import Clues
from .evaluate import Lesson, Split
from .lines import json_lines
from .rank import WORLD, Shop
from .score import Plays, Settings
from .search import bones, fold
from .site import Site
from .songs import FIRST, IDS, LAST, READ, _codes, smaller
from .titles import HERE, LISTED, film_name, plain, singers, split_title

LEAST = 40  # listeners that a song needs to be read at all. Below this there are 200,000 more songs, too many for the memory
MOST = 2000  # foreign songs on the site
ASKED = 30  # listeners that a song of world_asked.tsv needs. Songs with so few were in the test, docs/RESULTS.md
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
    kept = raw / "foreign_artists.json"  # reading them anew takes 2 GB of memory
    if kept.exists():
        return Foreign(*json.loads(kept.read_text(encoding="utf8")))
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
    kept.write_text(json.dumps([names, by_name], ensure_ascii=False), encoding="utf8")
    return Foreign(names, by_name)


_MIX = np.uint64(0x9E3779B97F4A7C15)


def _table(name: str) -> list[list[str]]:
    """A hand-made list with tabs between its fields."""
    return [r.split("\t") for r in (HERE / name).read_text(encoding="utf8").splitlines() if r and not r.startswith("#")]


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
    song = np.where(title == 0, np.uint64(0), title * _MIX ^ first[who])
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
        wished = [(np.uint64(_title_number(title)), np.uint64(_number(plain(who)))) for title, who, _ in _table("world_asked.tsv")]
        with np.errstate(over="ignore"):
            wished = np.array([title * _MIX ^ who for title, who in wished], np.uint64)
        known = songs[((reach >= least) | (np.isin(songs, wished) & (reach >= min(least, ASKED)))) & (songs != 0)]
        del parts, songs, back, reach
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


# --- the songs for the site ------------------------------------------------------------------

# Words that only say which pressing it is. "Taylor's version" and "Felix Jaehn remix" stay.
_PRESSING = re.compile(
    r"\s*(?:[(\[]|\s-\s)\s*(?:(?:\d{4}\s*)?(?:digital(?:ly)?\s*)?re-?master(?:ed)?(?:\s*(?:version|\d{4}))*|(?:\d{4}\s*)?(?:single|album|radio|original|solo|main|po clean|7\""
    r"|explicit)\s*(?:version|edit|mix)|edit)\s*(?:[)\]]|$)",
    re.I,
)
SAY_NO = "-"


def titled(facts: list[dict]) -> None:
    """Writes the title that the page shows over the one from the files, and marks the songs that stay out."""
    by_hand = {(t, plain(who)): shown for t, who, shown in _table("world_titles.tsv")}
    for f in facts:
        if not f.get("foreign"):
            continue
        shown = by_hand.get((f["title"], plain(f["singers"][0])), "")
        f["title"] = shown or display.title(_PRESSING.sub("", f["title"]) or f["title"])
        f["version"] = split_title(f["title"])[1]
        f["out"] = shown == SAY_NO or no_song(f)


def asked(f: dict) -> bool:
    return any(fold(f["title"]) == fold(t) and plain(who) in f["singers"] for t, who, _ in _table("world_asked.tsv"))


def candidates(facts: list[dict], most: int) -> list[int]:
    """The best known foreign songs, more than are needed because Apple does not have all, and those that were asked for."""
    some = [i for i in rows(facts, LEAST) if not facts[i]["out"]][:most]
    return some + [i for i in rows(facts, ASKED) if asked(facts[i]) and not facts[i]["out"] and i not in set(some)]


def artist_numbers(raw: Path, facts: list[dict], some: Iterable[int]) -> tuple[list[int], list[str]]:
    """Apple's numbers of the artists of these songs, from MusicBrainz, and the names that have none there."""
    known = {}
    for a in json_lines(raw / "artist_details.jsonl"):
        known[a["id"]] = a["apple"]
    by_name = artists(raw).by_name
    numbers: dict[int, None] = {}
    missing: dict[str, None] = {}
    for i in some:
        name = facts[i]["singers"][0]
        found = known.get(by_name.get(name, ""), [])[:2]
        numbers |= dict.fromkeys(found)
        if not found:
            missing[name] = None
    return list(numbers), list(missing)


def search_artists(apple: Apple, store: Store, names: list[str], log=print) -> list[int]:
    """Apple's numbers of artists whose number MusicBrainz does not know. The whole name must be the same."""
    out = []
    for name in names:
        what = f"artist {name}"
        if what not in store.done:
            found = apple.ask("search", term=name, media="music", entity="musicArtist", limit=5)
            numbers = [a["artistId"] for a in found if a.get("artistId") and plain(a.get("artistName", "")) == name][:1]
            store.add(what, [{"id": f"artist {n}", "title": "", "credit": name, "album": "", "year": 0, "genre": "", "singer": n} for n in numbers])
        out += [t["singer"] for t in store.tracks.values() if str(t["id"]).startswith("artist ") and t["credit"] == name]
    log(f"{len(out)} of {len(names)} artists found by name")
    return out


def new_names() -> dict[str, str]:
    return dict(_table("world_names.tsv"))


def _named(f: dict) -> dict:
    """The song for the Matcher: names cut the way it cuts Apple's credits, so that "Earth, Wind & Fire" fits itself."""
    new = new_names()
    return f | {"singers": [n for name in f["singers"] for one in (name, new.get(name, name)) for n in singers(one)]}


# Words that make another recording of the same song. The Matcher was made for Indian songs and does not know them all.
_RECORDING = re.compile(
    r"taylor.?s version|\bdemo\b|broadway|low and slow|\blive\b|acoustic|instrumental|electric version|12\W* version|anniversary (?:version|edition)"
    r"|\d+ minute version|orchestral|a cappella|karaoke|sped up|slowed|stripped|reimagined|\bcover\b|em beihold|latino gang|high and fast|solo version|clean ver|\(italian\)"
)
_MIXED_BY = re.compile(r"[(\[-]([^()\[\]]*?)\b(?:re)?mix\b")
_EVERY = re.compile(r"broadway|taylor.?s version")  # an album says this of all its songs


def recording(title: str, album: str = "") -> frozenset[str]:
    """What sets this recording apart: "Dancin (Krono remix)" is not the one by Paul Rincon, and a demo is not the song."""
    text = title.lower().replace("’", "'")
    words = {fold(w) for w in _RECORDING.findall(text) + _EVERY.findall(album.lower().replace("’", "'"))}
    return frozenset(words | {f"mix {fold(who)}" for who in _MIXED_BY.findall(text) if fold(who)})


def _year(matcher: Matcher, f: dict, hit: dict) -> int:
    """The earliest year among the same recordings, as for Indian songs. But samplers from all over the world are dated
    carelessly ("The Sound of Silence": 1920), so an early year needs two of them. world_years.tsv has what is still wrong."""
    for title, who, year in _table("world_years.tsv"):
        if title == f["title"] and set(singers(who)) & set(f["singers"]):
            return int(year)
    own = matcher.first_year(f, hit)
    base = fold(split_title(f["title"])[0])
    dated = Counter(t["year"] for t, title, _, who, *_ in matcher.by_bones.get(bones(base), ()) if title == base and who & set(f["singers"]))
    if own != hit["year"] and dated[own] < 2:
        own = min((y for y, n in dated.items() if n > 1 and y > 1900), default=hit["year"])
    return own


def match(facts: list[dict], some: list[int], tracks: list[dict], there: set[int], most: int = MOST) -> list[int]:
    """Gives the songs their Apple number, year and album, and returns the ones for the site. there: numbers that the site has.

    Only what the page shows comes from here. The scores learned from the plays and the listeners' own album names."""
    kinds: dict[frozenset[str], list[dict]] = defaultdict(list)
    for t in tracks:
        if not str(t["id"]).startswith("artist ") and int(t["id"]) not in OWN:  # an old number of Apple's may lie among ours
            kinds[recording(t["title"], t["album"])].append(t)
    matchers = {kind: Matcher(some_tracks, {}) for kind, some_tracks in kinds.items()}
    by_number = {str(t["id"]): t for t in tracks}
    by_hand = {(title, plain(who)): by_number.get(number) for title, who, number in _table("world_numbers.tsv")}
    taken, out = set(there), []
    for i in some:
        f = facts[i]
        if len(out) >= most and not asked(f):
            continue
        matcher = matchers.get(recording(f["title"]))
        hit = by_hand.get((f["title"], f["singers"][0])) or (matcher and matcher.find(_named(f)))
        if matcher is None or hit is None or hit["id"] in taken:
            continue
        taken.add(hit["id"])
        out.append(i)
        movie, sure = film_name(hit["title"], hit["album"])
        fits = [n for n in dict.fromkeys([f["film"], *f.get("films", ())]) if same_film(fold(movie), fold(n))]
        f |= {"apple": hit["id"], "explicit": hit["explicit"], "shown_year": _year(matcher, _named(f), hit)}
        # An album that Apple does not sell the song on would only confuse: then none is shown.
        fits.sort(key=lambda n: (fold(n) != fold(movie), len(n)))  # "Starboy" before "Starboy = 星聞人物"
        if fits and not fits[0].isascii() and plain(movie).isascii():  # some listeners' files have a second name in another script
            fits = [plain(movie)]
        f |= {"shown_film": fits[0] if fits and fits[0] != split_title(f["title"])[0] else "", "shown_sure": sure}
    return out


def written(table: pa.Table, raw: Path, facts: list[dict]) -> dict[str, dict[str, str]]:
    """How albums and artists are written: albums as in most plays, artists as in MusicBrainz."""
    wanted = {n for f in facts if f.get("foreign") for n in f.get("films", ())}
    (titles, title_text), (albums, album_text) = _codes(table["recording_name"]), _codes(table["release_name"])
    both, count = np.unique(titles.astype(np.int64) * len(album_text) + albums, return_counts=True)
    seen: dict[str, Counter] = defaultdict(Counter)
    for k, n in zip(both.tolist(), count.tolist(), strict=True):
        title, album = title_text[k // len(album_text)], album_text[k % len(album_text)]
        name = film_name(title, album)[0]
        if name in wanted:
            seen[name][display.film(title, album)] += n
    people = {name: artist for artist in reversed(artists(raw).names.values()) if (name := plain(artist))}
    here = {n for f in facts if f.get("foreign") for n in f["singers"]}
    return {"films": {n: c.most_common(1)[0][0] for n, c in sorted(seen.items())}, "people": {n: people[n] for n in sorted(here) if n in people} | new_names()}


def albums(made: Site, facts: list[dict]) -> None:
    """Puts the album and the year that the page shows beside each foreign song. The engine keeps the album that the
    listeners saw, and knows no year: it would be Apple's."""
    at: dict[tuple[str, str], int] = {}
    for r, i in enumerate(made.at.tolist()):
        f = facts[i]
        if not f.get("foreign"):
            continue
        name, sure = f["shown_film"], f["shown_sure"]
        place = -1
        if name:  # two artists may have an album of the same name, but a film has many
            key = (name, "" if sure else f["singers"][0])
            place = at.setdefault(key, len(made.films))
            if place == len(made.films):
                made.films.append((name, int(sure)))
        made.rows[r] = replace(made.rows[r], film=place, year=f["shown_year"])


def site(plays: Plays, facts: list[dict], chosen: list[int], most: int, full: int) -> tuple[Site, Shop]:
    """The site with the chosen foreign songs, learned from all plays. Only their own lists are used of it."""
    foreign = np.array([bool(f.get("foreign")) for f in facts])
    sure = {i: WORLD if f.get("foreign") else f.get("sure_language", "") for i, f in enumerate(facts)}
    everybody = np.ones(int(plays.listener.max()) + 1, bool)
    split = Split(everybody, ~everybody, int(plays.month.max()) + 1, 0)
    lesson = Lesson(plays, facts, {}, split, Settings(), sure, of=foreign)
    engine = lesson.engine()
    chosen = sorted(chosen, key=lambda i: (-engine.pop[i], i))
    made = Site(engine, facts, lesson.language, lesson.count, most, full=full, world=chosen)
    albums(made, facts)
    return made, made.shop(Clues())
