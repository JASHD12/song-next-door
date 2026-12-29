"""What the roles talk about: our song, Apple's record of its number, and the recordings that listeners really played.

Two sides are kept apart. `Song` and `Played` come from our list and from open sources (ListenBrainz and MusicBrainz,
public domain). `Track` is Apple's: plain code may compare it, no model or index may see it (HANDOVER.md, section 2).
"""

from __future__ import annotations

import json
import re
from collections import defaultdict
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, field
from pathlib import Path

from nextsong.apple import CERTAIN
from nextsong.lines import json_lines
from nextsong.search import fold
from nextsong.titles import LISTED, singers

HOME = Path(__file__).parents[3]
SITE = HOME / "site/public/data"
KEPT = HOME / "data/doctor"  # answers of other services: never in git


# A link to one song at Apple: ".../song/1615392987" or ".../album/name/1615392980?i=1615392987". An album alone does not count.
_APPLE = re.compile(r"(?:/song/(?:[^/\s?]+/)?|[?&]i=)(\d+)")


@dataclass(frozen=True)
class Track:
    """Apple's record of one number. Only compared."""

    number: int
    title: str
    credit: str
    album: str
    year: int
    seconds: float
    explicit: bool = False

    @property
    def record(self) -> dict:
        """As check.doubt reads it."""
        return {"trackName": self.title, "artistName": self.credit, "collectionName": self.album, "releaseDate": str(self.year)}


@dataclass(frozen=True)
class Played:
    """One recording in MusicBrainz that listeners of our song played."""

    id: str
    title: str
    names: tuple[str, ...]
    album: str = ""
    year: int = 0
    seconds: float = 0  # 0: not known
    apple: tuple[int, ...] = ()  # the numbers that people at MusicBrainz linked to it
    isrcs: tuple[str, ...] = ()

    @property
    def link(self) -> str:
        return f"https://musicbrainz.org/recording/{self.id}"


@dataclass(frozen=True)
class Song:
    """One song of the list, as it stands on the site."""

    row: int
    number: int
    title: str
    singers: tuple[str, ...]
    film: str = ""
    film_sure: bool = False
    year: int = 0
    language: str = ""
    explicit: bool = False
    heard: tuple[str, ...] = ()  # MusicBrainz ids, the most played first
    listeners: int = 0
    heard_title: str = ""  # title, singers and films as the listeners' files have them: nothing from Apple is in these
    heard_singers: tuple[str, ...] = ()
    heard_films: tuple[str, ...] = ()


@dataclass
class Known:
    """Everything the roles may look at."""

    songs: list[Song]
    tracks: dict[int, Track] = field(default_factory=dict)
    played: dict[str, Played] = field(default_factory=dict)
    spoken: dict[int, tuple[str, str]] = field(default_factory=dict)  # row -> (language, who says so) from open sources
    genres: dict[int, str] = field(default_factory=dict)  # Apple's number -> the language that its genre surely names

    def heard(self, song: Song) -> list[Played]:
        return [self.played[m] for m in song.heard if m in self.played]


def songs_of(body: dict, listened: Iterable[dict] = ()) -> list[Song]:
    """songs.json with the listeners' facts beside each song, found by title and a shared singer."""
    by_title: dict[str, list[tuple[set[str], dict]]] = defaultdict(list)
    for f in listened:
        by_title[fold(f["title"])].append(({fold(n) for n in f["singers"]}, f))
    out = []
    for row, (number, title, film, people, year, language, explicit, *_) in enumerate(body["songs"]):
        names = tuple(body["singers"][k] for k in people)
        name, sure = body["films"][film] if film >= 0 else ("", 0)
        mine = {fold(n) for n in names}
        near = [(len(who & mine), f["listeners"], n) for n, (who, f) in enumerate(by_title.get(fold(title), ())) if who & mine]
        more = {}
        if near:
            f = by_title[fold(title)][max(near)[2]][1]
            films = tuple(dict.fromkeys(x for x in ([f["film"]] if f["film_sure"] else []) + f["films"] if x))
            more = {"heard": tuple(f["mbids"]), "listeners": f["listeners"], "heard_title": f["title"]}
            more |= {"heard_singers": tuple(f["singers"]), "heard_films": films}
        out.append(Song(row, number, title, names, name, bool(sure), year, language, bool(explicit), **more))
    return out


def track_of(answer: dict) -> Track:
    year = int((answer.get("releaseDate") or "0")[:4])
    seconds = round((answer.get("trackTimeMillis") or 0) / 1000, 1)
    text = (answer.get("trackName") or "", answer.get("artistName") or "", answer.get("collectionName") or "")
    return Track(answer["trackId"], *text, year, seconds, answer.get("trackExplicitness") == "explicit")


def tracks_in(file: Path) -> dict[int, Track]:
    return {a["trackId"]: track_of(a) for a in json_lines(file) if "trackId" in a} if file.exists() else {}


def played_of(id: str, answer: dict) -> Played | None:
    """ListenBrainz' answer about one recording."""
    r = answer.get("recording") or {}
    if not r.get("name"):
        return None
    people = tuple(a["name"] for a in (answer.get("artist") or {}).get("artists", ()) if a.get("name"))
    release = answer.get("release") or {}
    links = " ".join(x.get("url", "") for x in r.get("url_rels") or () if "apple.com" in x.get("url", ""))
    apple = tuple(dict.fromkeys(int(n) for n in _APPLE.findall(links)))
    first = str(r.get("first_release_date") or "")[:4]
    year = int(first) if first.isdigit() else int(release.get("year") or 0)
    return Played(id, r["name"], people, release.get("name") or "", year, round((r.get("length") or 0) / 1000, 1), apple, tuple(r.get("isrcs") or ()))


def played_in(file: Path) -> dict[str, Played]:
    out = {}
    for line in json_lines(file) if file.exists() else ():
        p = played_of(line["id"], line["answer"])
        if p:
            out[p.id] = p
    return out


def spoken_in(graph: dict, languages: dict[str, str]) -> dict[int, tuple[str, str]]:
    """What the music graph (ask/<version>/graph.json) knows from MusicBrainz' works and Wikidata's films. Its third source is
    our own list, which cannot be a witness about itself."""
    code = {name: short for short, name in languages.items()}
    out = {}
    for row, song in enumerate(graph["songs"]):
        who, _ = graph["ways"][song[10]]
        name = graph["languages"][song[9]]
        if who in ("musicbrainz work", "wikidata film") and name in code:
            out[row] = (code[name], "MusicBrainz" if who == "musicbrainz work" else "Wikidata")
    return out


def genres_in(file: Path) -> dict[int, str]:
    lines = json_lines(file) if file.exists() else []
    return {a["trackId"]: CERTAIN[g] for a in lines if "trackId" in a and (g := (a.get("primaryGenreName") or "").lower()) in CERTAIN}


def shared(a: Iterable[str], b: Iterable[str]) -> set[str]:
    """Names that stand in both, in any spelling that the site's search takes for the same."""
    return set(_folded(a)) & set(_folded(b))


def alike(a: Iterable[str], b: Iterable[str]) -> bool:
    """Two spellings of one person: "Mohd. Rafi" and "Mohammed Rafi", "Chinmayi" and "Chinmayi Sripada", "R.D. Burman" and "Rahul Dev Burman"."""
    return any(_alike(x, y) for x in _people(a) for y in _people(b))


def _people(names: Iterable[str]) -> list[list[str]]:
    return [one.replace(".", " ").split() for name in names for one in singers(name.removeprefix(LISTED))]


def _alike(x: list[str], y: list[str]) -> bool:
    few, many = sorted((x, y), key=len)
    if not few or sum(map(len, few)) < 4:
        return False
    if set(few) <= set(many):
        return True
    return few[-1] == many[-1] and len(few[-1]) > 2 and [w[0] for w in few] == [w[0] for w in many]


def _folded(names: Iterable[str]) -> Iterator[str]:
    for name in names:
        for one in singers(name.removeprefix(LISTED)):
            yield fold(one)


def dump(file: Path, lines: Iterable[object]) -> None:
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in lines), encoding="utf8")
