"""The researcher: collects proof for one suspicion. It decides nothing.

Three open sources (MusicBrainz, ListenBrainz' play counts, Wikidata) and Apple's search. What Apple says is marked, so that
the page can show it to the owner and no model ever gets it.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable, Iterable, Iterator
from dataclasses import dataclass, field
from functools import partial
from pathlib import Path

from nextsong.apple import later
from nextsong.lines import json_lines
from nextsong.search import fold
from nextsong.titles import plain, roles, split_title

from .collect import APPLE, Open, Search
from .facts import Known, Played, Song, Track, shared, track_of
from .finder import DOUBLE, FILM, NEAR, RECORDING, YEAR, Finding, album_says, lengths, same_recording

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

    def __init__(self, known: Known, folder: Path, offline: bool = False, log=print) -> None:
        self.known, self.offline, self.log = known, offline, log
        self.searches, self.recordings, self.films = (Kept(folder / f"{name}.jsonl") for name in ("searches", "mb-searches", "wikidata"))
        self.apple, self.open = Search(log), Open(log)
        self.silent: dict[str, int] = {}

    def tracks(self, words: str) -> list[Track]:
        if words not in self.searches.answers and not self.offline:
            got = self._try("Apple", partial(self.apple.ask, "search", term=words, entity="song", media="music", limit=100))
            if got is not None:
                self.searches.keep(words, [{k: a.get(k) for k in APPLE} for a in got if a.get("trackId") and a.get("isStreamable", True)])
        return [track_of(a) for a in self.searches.answers.get(words, [])]

    def prepare(self, findings: Iterable[Finding]) -> None:
        """Asks MusicBrainz and Wikidata about many songs at once, before `research` looks at them one by one."""
        songs = [(f, self.known.songs[f.row]) for f in findings]
        pairs = [_pair(s) for f, s in songs if f.kind == RECORDING and not lengths(s, self.known)]
        films = [s.film for f, s in songs if f.kind in (YEAR, FILM) and s.film_sure and s.film]
        if self.offline:
            return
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
        try:
            return ask()
        except OSError as e:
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
            more = [Played(r["id"], r["title"], tuple(r["names"]), r["album"], r["year"], r["seconds"]) for r in lines]
            case.played += [p for p in more if p.id not in seen and same_recording(song, p) and shared(p.names, song.singers)]
        if finding.kind == RECORDING:
            linked = {n for p in case.played for n in p.apple}
            for words in [f"{base} {singer(song)}"] + ([f"{base} {song.heard_films[0]}"] if song.heard_films else []):
                there = {t.number for t in case.found}
                case.found += [t for t in self.tracks(words) if t.number != song.number and t.number not in there]
                if better(case, [p.seconds for p in case.played if p.seconds]):
                    break
            case.found.sort(key=lambda t: t.number not in linked)
        if finding.kind in (YEAR, FILM) and song.film_sure and song.film:
            case.films = [(i, name, year) for i, name, year in self.films.answers.get(song.film, [])]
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
    (a, v), (b, w) = split_title(song.title), split_title(t.title)
    return fold(a) == fold(b) and v == w and later(song.title) == later(t.title) and not album_says(song, t) and bool(shared(song.singers, [t.credit]))


def better(case: Case, real: Iterable[float]) -> Track | None:
    """The track that is as long as the recording that people played. Among several the one from the film, then with all singers."""
    lengths_ = list(real)
    song, films = case.song, {fold(f) for f in case.song.heard_films}
    good = [t for t in case.found if t.seconds and fits(song, t) and any(abs(t.seconds - s) <= NEAR for s in lengths_)]
    linked = {n for p in case.played for n in p.apple}

    def rank(t: Track) -> tuple:
        album = fold(split_title(t.album)[0])
        return (t.number in linked, album in films, len(shared(song.singers, [t.credit])), -abs(t.seconds - lengths_[0]))

    return max(good, key=rank, default=None)
