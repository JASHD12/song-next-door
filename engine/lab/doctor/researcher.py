"""The researcher: collects proof for one suspicion. It decides nothing.

Three open sources (MusicBrainz, ListenBrainz' play counts, Wikidata) and Apple's search. What Apple says is marked, so that
the page can show it to the owner and no model ever gets it.
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass, field
from functools import partial
from pathlib import Path

from nextsong.apple import _close, later
from nextsong.corrections import OWN
from nextsong.lines import json_lines
from nextsong.search import bones, fold
from nextsong.titles import film_name, plain, roles, split_title
from nextsong.wikidata import Released

from .collect import APPLE, Open, Search
from .facts import Known, Played, Song, Track, alike, shared, track_of
from .finder import DOUBLE, FILM, RECORDING, YEAR, Finding, album_says, lengths, more, same_recording

CLOSE = 5.0  # seconds between the recording that people played and the one that we propose
PATIENCE = 2  # so many searches without an answer, and this run asks no more
MUSICBRAINZ = "https://musicbrainz.org/ws/2/recording"
TOGETHER = 8  # songs in one question to MusicBrainz, whose search is often too busy to answer
FILMS = 60  # films in one question to Wikidata


@dataclass(frozen=True)
class Proof:
    """One fact with its source. apple: only for the owner's eyes and for plain code."""

    text: str
    link: str = ""
    apple: bool = False


@dataclass
class Case:
    """A suspicion on its way through the roles."""

    song: Song
    finding: Finding
    track: Track | None = None
    played: list[Played] = field(default_factory=list)  # recordings of our song in MusicBrainz, the most played first
    found: list[Track] = field(default_factory=list)  # what Apple's search has under this title
    films: list[tuple[str, str, int]] = field(default_factory=list)  # Wikidata: (number of the entry, name, year)
    searched: bool = True  # False: Apple's search did not answer, so "nothing better found" means nothing
    other: Song | None = None
    other_track: Track | None = None


class Kept:
    """Answers on disk, one line each, so that no question is asked twice."""

    def __init__(self, file: Path) -> None:
        self.file = file
        self.answers: dict[str, list] = {a["asked"]: a["answer"] for a in json_lines(file)} if file.exists() else {}

    def keep(self, asked: str, answer: list) -> list:
        self.answers[asked] = answer
        self.file.parent.mkdir(parents=True, exist_ok=True)
        with self.file.open("a", encoding="utf8") as f:
            f.write(json.dumps({"asked": asked, "answer": answer}, ensure_ascii=False) + "\n")
        return answer


def singer(song: Song) -> str:
    """The name to search with: the first who really sings."""
    crew = roles()
    return next((n for n in song.singers if plain(n) not in crew), song.singers[0] if song.singers else "")


class Researcher:
    """offline: only answers that were kept. A service that does not answer leaves its part empty and is named in `silent`."""

    def __init__(self, known: Known, folder: Path, offline: bool = False, log=print, released: Released | None = None) -> None:
        self.known, self.offline, self.log = known, offline, log
        self.searches, self.recordings, self.films = (Kept(folder / f"{name}.jsonl") for name in ("searches", "mb-searches", "wikidata"))
        self.records, self.shelves = Kept(folder / "apple-records.jsonl"), Kept(folder / "apple-shelves.jsonl")
        self.titled: dict[str, dict[int, Track]] | None = None  # what the shelves hold, by title
        self.apple, self.open = Search(log), Open(log)
        self.released = released
        self.row: Counter[str] = Counter()  # calls in a row without an answer
        self.refused = 0  # searches in a row without an answer
        self.silent: dict[str, int] = {}

    def _shelves(self, songs: list[Song]) -> None:
        """Up to 200 songs of each singer and the albums that hold other songs of the film. Apple answers this kind of question
        far more readily than a search, and for several singers at once."""
        by_film: dict[str, list[int]] = defaultdict(list)
        for s in self.known.songs:
            by_film[fold(s.film)].append(s.number)
        beside = {n for s in songs for f in s.heard_films[:3] if f for n in by_film.get(fold(f), [])[:5]}
        for some in _parts([n for n in dict.fromkeys([*(s.number for s in songs), *sorted(beside)]) if n not in OWN and str(n) not in self.records.answers], 200):
            got = self._try("Apple", partial(self.apple.ask, "lookup", id=",".join(map(str, some))))
            found = {a["trackId"]: [a.get("artistId") or 0, a.get("collectionId") or 0] for a in got or () if a.get("trackId")}
            for n in some if got is not None else ():
                self.records.keep(str(n), found.get(n, []))
        artists = [r[0] for s in songs if (r := self.records.answers.get(str(s.number)))]
        albums = [r[1] for n in sorted(beside) if (r := self.records.answers.get(str(n)))]
        for what, ids, size in (("artist", artists, 3), ("album", albums, 8)):
            for some in _parts([i for i in dict.fromkeys(ids) if i and f"{what} {i}" not in self.shelves.answers], size):
                got = self._try("Apple", partial(self.apple.ask, "lookup", id=",".join(map(str, some)), entity="song", limit=200))
                songs_ = [{k: a.get(k) for k in APPLE} for a in got or () if a.get("trackId") and a.get("isStreamable", True)]
                for at, i in enumerate(some) if got is not None else ():
                    self.shelves.keep(f"{what} {i}", [] if at else songs_)  # the answer names no order, so the first one holds all

    def shelved(self, song: Song) -> list[Track]:
        """Songs of nearly this title from the shelves."""
        if self.titled is None:
            self.titled = defaultdict(dict)
            for answer in self.shelves.answers.values():
                for a in answer:
                    self.titled[bones(fold(split_title(a["trackName"] or "")[0]))][a["trackId"]] = track_of(a)
        return list(self.titled.get(bones(fold(split_title(song.title)[0])), {}).values())

    def tracks(self, words: str) -> list[Track] | None:
        """None: no answer."""
        if words not in self.searches.answers and not self.offline and self.refused < PATIENCE:
            got = self._try("Apple's search", partial(self.apple.ask, "search", term=words, entity="song", media="music", limit=100))
            self.refused = 0 if got is not None else self.refused + 1
            if self.refused == PATIENCE:
                self.log("Apple's search wants a long pause: the rest stays open until the next run")
            if got is not None:
                self.searches.keep(words, [{k: a.get(k) for k in APPLE} for a in got if a.get("trackId") and a.get("isStreamable", True)])
        return [track_of(a) for a in self.searches.answers[words]] if words in self.searches.answers else None

    def prepare(self, findings: Iterable[Finding]) -> None:
        """Asks MusicBrainz and Wikidata about many songs at once, before `research` looks at them one by one."""
        songs = [(f, self.known.songs[f.row]) for f in findings]
        pairs = [_pair(s) for f, s in songs if f.kind == RECORDING and not lengths(s, self.known)]
        films = [s.film for f, s in songs if f.kind in (YEAR, FILM) and s.film_sure and s.film]
        if self.offline:
            return
        self._shelves([s for f, s in songs if f.kind == RECORDING])
        for some in _parts([p for p in dict.fromkeys(pairs) if "\t".join(p) not in self.recordings.answers], TOGETHER):
            query = " OR ".join(f"(recording:{_quoted(title)} AND artist:{_quoted(name)})" for title, name in some)
            got = self._try("MusicBrainz", partial(self.open.ask, MUSICBRAINZ, query=query, fmt="json", limit=100))
            for title, name in some if got else ():
                mine = [_short(r) for r in got.get("recordings", ()) if fold(split_title(r.get("title", ""))[0]) == fold(title)]
                self.recordings.keep(f"{title}\t{name}", [r for r in mine if shared(r["names"], [name])])
        for names in _parts([n for n in dict.fromkeys(films) if n not in self.films.answers], FILMS):
            rows = self._try("Wikidata", partial(self.open.table, _FILMS % " ".join(f"{_quoted(n)}@en" for n in names)))
            for name in names if rows is not None else ():
                self.films.keep(name, [[r["film"].rsplit("/", 1)[-1], name, int(r["year"])] for r in rows if r["name"] == name and r.get("year")])

    def _try(self, who: str, ask: Callable):
        """None: no answer. After several in a row this run asks that service no more."""
        if self.row[who] >= PATIENCE:
            return None
        try:
            got = ask()
            self.row[who] = 0
            return got
        except OSError as e:
            self.row[who] += 1
            self.silent[who] = self.silent.get(who, 0) + 1
            self.log(f"{who}: {e}")
            return None

    def research(self, finding: Finding) -> Case:
        song = self.known.songs[finding.row]
        case = Case(song, finding, self.known.tracks.get(song.number), [p for p in self.known.heard(song) if same_recording(song, p)])
        base = song.title
        if finding.kind == DOUBLE:
            case.other = self.known.songs[finding.other]
            case.other_track = self.known.tracks.get(case.other.number)
            return case
        if finding.kind == RECORDING and not lengths(song, self.known):
            seen = {p.id for p in case.played}
            lines = self.recordings.answers.get("\t".join(_pair(song)), [])
            others = [Played(r["id"], r["title"], tuple(r["names"]), r["album"], r["year"], r["seconds"]) for r in lines]
            case.played += [p for p in others if p.id not in seen and same_recording(song, p) and shared(p.names, song.singers)]
        if finding.kind == RECORDING:
            linked = {n for p in case.played for n in p.apple}
            real = [p.seconds for p in case.played if p.seconds]
            case.found = [t for t in self.shelved(song) if t.number != song.number]
            for words in [f"{base} {singer(song)}"] + ([f"{base} {song.heard_films[0]}"] if song.heard_films else []):
                if better(case, real[:1] or [0]):
                    break
                there, tracks = {t.number for t in case.found} | {song.number}, self.tracks(words)
                case.searched &= tracks is not None
                case.found += [t for t in tracks or () if t.number not in there]
            case.found.sort(key=lambda t: t.number not in linked)
        if finding.kind in (YEAR, FILM) and song.film_sure and song.film:
            case.films = [(i, name, year) for i, name, year in self.films.answers.get(song.film, [])]
            # Without an answer today: the list of films that was taken from Wikidata for the site
            stored = self.released.year(song.film, song.year) if self.released and not case.films else 0
            case.films += [("", song.film, stored)] if stored else []
        return case


def _short(r: dict) -> dict:
    first = str(r.get("first-release-date") or "")[:4]
    names = [c["artist"]["name"] for c in r.get("artist-credit", ()) if isinstance(c, dict) and "artist" in c]
    album = next((x.get("title", "") for x in r.get("releases", ())), "")
    return {
        "id": r["id"],
        "title": r.get("title", ""),
        "names": names,
        "album": album,
        "year": int(first) if first.isdigit() else 0,
        "seconds": round((r.get("length") or 0) / 1000, 1),
    }


_FILMS = """SELECT ?film ?name (YEAR(MIN(?d)) AS ?year) WHERE { VALUES ?name { %s } VALUES ?kind { wd:Q11424 wd:Q24862 wd:Q5398426 wd:Q506240 wd:Q1259759 }
?film rdfs:label ?name ; wdt:P31 ?kind ; wdt:P577 ?d } GROUP BY ?film ?name"""


def _pair(song: Song) -> tuple[str, str]:
    return split_title(song.title)[0], singer(song)


def _quoted(text: str) -> str:
    return '"' + re.sub(r'(["\\])', r"\\\1", text) + '"'


def _parts(some: list, size: int) -> Iterator[list]:
    return (some[i : i + size] for i in range(0, len(some), size))


def fits(song: Song, t: Track) -> bool:
    """Is this track of Apple's our song in the same version, by its words?"""
    (_, v), (_, w) = split_title(song.title), split_title(t.title)
    ours = " ".join([song.title, song.film, *song.heard_films, *song.singers])
    return _named(song, t) and v == w and not more(t.title, ours)


VOICES = {"male", "female", "duet"}


def _named(song: Song, t: Track) -> bool:
    """The same name, singer, and no word of a later version. Another spelling of the name is allowed."""
    (a, _), (b, _) = split_title(song.title), split_title(t.title)
    same = bones(fold(a)) == bones(fold(b)) and _close(fold(a), fold(b)) >= 0.7
    who = [t.credit]
    return same and later(song.title) == later(t.title) and not album_says(song, t) and bool(shared(song.singers, who) or alike(song.singers, who))


def _as_long(song: Song, t: Track, seconds: float) -> bool:
    """As long as the real one. Then "(Male Vocals)" or "Pt. 1" behind the name does no harm."""
    (_, v), (_, w) = split_title(song.title), split_title(t.title)
    return bool(t.seconds) and abs(t.seconds - seconds) <= CLOSE and _named(song, t) and not set(v.split()) ^ set(w.split()) - VOICES


_TALK = re.compile(r"\b(dialogues?|narration|commentary)\b")  # speech over the song: never what a song without that word means


def better(case: Case, real: Iterable[float]) -> Track | None:
    """The track that is as long as the recording that people played. Among several the one from the film, then with all singers."""
    lengths_ = list(real)
    song, films = case.song, {fold(f) for f in case.song.heard_films}
    good = [t for t in case.found if any(_as_long(song, t, s) for s in lengths_) and (_TALK.search(plain(song.title)) or not _TALK.search(plain(t.title)))]
    linked = {n for p in case.played for n in p.apple}

    def rank(t: Track) -> tuple:
        movie, sure = film_name(t.title, t.album)
        return (t.number in linked, fold(movie) in films, fits(song, t), sure, len(shared(song.singers, [t.credit])), -abs(t.seconds - lengths_[0]), -t.number)

    return max(good, key=rank, default=None)


def lead(song: Song) -> str:
    """The singer whom the song belongs to."""
    crew = roles()
    return next((n for n in song.heard_singers if plain(n) not in crew), singer(song))
