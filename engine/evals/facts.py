"""What is true about a song, and if a song fits what a wish asks for.

The facts are those of `site/public/data/<version>/songs.json`, the same that the visitor reads on the page. They mark
answers and nothing else: some years, films and languages there come from Apple, so they never go into a model, an index or
the text for the judge (HANDOVER.md, section 6).

There are three answers to "does it fit": True, False, and None for "the facts cannot tell". None is never counted as
right, and never as a mistake.
"""

from __future__ import annotations

import csv
import json
import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from functools import cached_property
from pathlib import Path

from nextsong.search import fold

HERE = Path(__file__).parent
REPO = HERE.parent.parent
FOREIGN = "wo"
ONE_SPEECH = {"hi", "ur"}  # one spoken language with two names, and our lists put singers in the one or the other
NEAR = 1  # a film's songs may come out the winter before it: one year beyond the wished ones is a doubt, not a mistake
WELL, KNOWN_LEAST, LESS = 0.10, 100, 0.25
VERSION = re.compile(r"\b(re-?mix|mix|lo-?fi|slowed|reverb|instrumental|karaoke|unplugged|acoustic|reprise|live|version|mashup|cover|sped up|revival|trap|jhankar)\b", re.I)
WISHES = {"language", "years", "film", "singers", "one_of", "composer", "title", "known", "clean"}
NOTS = {"language", "years", "film", "singers", "composer", "title", "version"}


def plain(name: str) -> str:
    """For films: `fold` forgives too much there. It takes "Dum" for "Dhoom", "Rokstarr" for "Rockstar", "Lagan" for "Lagaan"."""
    return "".join(c for c in name.casefold() if c.isalnum())


def _table(name: str) -> list[list[str]]:
    with (HERE / name).open(encoding="utf-8") as f:
        return [row for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE) if row and not row[0].startswith("#")]


@dataclass(frozen=True)
class Song:
    row: int
    id: int
    title: str
    film: str
    sure_film: bool
    singers: tuple[str, ...]  # with composers, as the page shows them
    year: int
    language: str
    explicit: bool
    share: float = 0.0  # how many songs of its language are better known, 0 to 1
    place: int = 0  # the same as a number

    @cached_property
    def names(self) -> frozenset[str]:
        return frozenset(fold(n) for n in self.singers)

    @cached_property
    def films(self) -> frozenset[str]:
        """Some records hold two films: "Mere Jeevan Saathi / Apna Desh"."""
        return frozenset(plain(f) for f in [self.film, *self.film.split("/")] if f.strip())

    @cached_property
    def words(self) -> frozenset[str]:
        return frozenset(fold(w) for w in re.split(r"[^\w]+", self.title) if w)


def occasions() -> dict[str, list[list[str]]]:
    """Day of the year -> the songs that we chose for it: title and film."""
    return json.loads((REPO / "site/src/ask/occasions.json").read_text(encoding="utf-8"))


def base(title: str) -> str:
    """'Lag Ja Gale (Remix)' and 'Lag Ja Gale - Lofi' are the song 'Lag Ja Gale'."""
    return fold(re.split(r"\s[-|–]\s|[(\[]", title, maxsplit=1)[0]) or fold(title)


def all_of(answers: Iterable[bool | None]) -> bool | None:
    seen = list(answers)
    return False if False in seen else None if None in seen else True


@dataclass
class Facts:
    version: str
    songs: list[Song]
    languages: dict[str, str]
    music: frozenset[str] = frozenset()  # folded names of people who make the music
    scores: dict[str, tuple[int, str]] = field(default_factory=dict)  # plain film -> (year, composer), written by hand
    voices: dict[str, tuple[int, int]] = field(default_factory=dict)  # folded singer -> first and last year of their own new records
    folder: Path | None = None

    @cached_property
    def by_id(self) -> dict[int, Song]:
        return {s.id: s for s in self.songs}

    @cached_property
    def names(self) -> frozenset[str]:
        """Every title, film and singer that we have, folded."""
        return frozenset({fold(s.title) for s in self.songs} | {base(s.title) for s in self.songs} | {n for s in self.songs for n in s.names} | {fold(s.film) for s in self.songs})

    @cached_property
    def films(self) -> dict[str, tuple[frozenset[str], int, int]]:
        """Plain film or album -> (everybody on it, its first year, its last year). 0: no year is known."""
        out: dict[str, tuple[frozenset[str], int, int]] = {}
        for s in self.songs:
            for f in s.films:
                names, first, last = out.get(f, (frozenset(), 0, 0))
                out[f] = names | s.names, min(first or s.year, s.year or first), max(last, s.year)
        return out

    # one fact each

    def language(self, s: Song, asked: list[str]) -> bool | None:
        if s.language in asked:
            return True
        return None if not s.language or (s.language in ONE_SPEECH and ONE_SPEECH & set(asked)) else False

    def years(self, s: Song, asked: list[int]) -> bool | None:
        first, last = asked
        old = [self.voices[n] for n in s.names if n in self.voices and (not s.year or s.year > self.voices[n][1])]
        if old:  # a new edition of an old song, or a new song made with an old voice, or no year at all: only the time of the voice counts
            from_, to = max(a for a, _ in old), min(b for _, b in old)  # all of them were singing then
            return None if first <= s.year <= last or (first <= to and last >= from_) else False
        if not s.year:
            return None
        if first <= s.year <= last:
            return True
        return None if first - NEAR <= s.year <= last + NEAR else False

    def film(self, s: Song, asked: list[str]) -> bool | None:
        want = {plain(f) for f in asked}
        if want & s.films:
            return True
        # A film's song may stand here with another album's name. That can only be so if the years meet and somebody of the film sings it.
        at = [self.films[f] for f in want if f in self.films]
        return None if not s.sure_film and any(s.names & voices and first - NEAR <= s.year <= last + NEAR for voices, first, last in at) else False

    def singers(self, s: Song, asked: list[str]) -> bool:
        return {fold(n) for n in asked} <= s.names

    def one_of(self, s: Song, asked: list[str]) -> bool:
        return bool({fold(n) for n in asked} & s.names)

    def composer(self, s: Song, asked: list[str]) -> bool | None:
        want = {fold(n) for n in asked}
        if want & s.names:
            return True
        for f in s.films:
            if f in self.scores and abs(self.scores[f][0] - s.year) <= 2:
                return fold(self.scores[f][1]) in want
        return False if s.names & self.music else None

    def title(self, s: Song, asked: list[str]) -> bool:
        return bool({fold(w) for w in asked} & s.words)

    def known(self, s: Song, asked: str) -> bool | None:
        well = s.place < KNOWN_LEAST or s.share < WELL
        less = s.share >= LESS and not well
        return None if not well and not less else (well if asked == "well" else less)

    def clean(self, s: Song, asked: bool) -> bool:
        return not s.explicit

    def version_of(self, s: Song, asked: bool) -> bool:
        return bool(VERSION.search(s.title))

    def same_song(self, s: Song, start: Song) -> bool:
        """The song itself, or another version of it: 'Lag Ja Gale Se' is 'Lag Ja Gale Se Phir', and so is its remix."""
        a, b = sorted((base(s.title), base(start.title)), key=len)
        near = a == b or (len(a) >= 8 and b.startswith(a))
        return s.id == start.id or (near and bool(s.names & start.names or s.films & start.films or self.version_of(s, True)))

    # together

    def fits(self, want: dict, s: Song) -> bool | None:
        got = [getattr(self, k)(s, v) for k, v in want.items() if k in WISHES]
        for k, v in want.get("not", {}).items():
            one = self.version_of(s, v) if k == "version" else self.one_of(s, v) if k == "singers" else getattr(self, k)(s, v)
            got.append(None if one is None else not one)
        if want.get("start"):
            got.append(not self.same_song(s, self.by_id[want["start"]]))
        return all_of(got)

    def right(self, want: dict) -> tuple[list[Song], list[Song]]:
        """(songs that surely fit, songs that may)."""
        got = [(s, self.fits(want, s)) for s in self.songs]
        return [s for s, x in got if x], [s for s, x in got if x is None]

    # reasons

    @cached_property
    def moods(self) -> dict[int, frozenset[str]]:
        file = REPO / "ask" / self.version / "moods.json"
        if not file.exists():
            return {}
        body = json.loads(file.read_text(encoding="utf-8"))
        return {s.id: frozenset(body["tags"][t] for t in tags) for s, tags in zip(self.songs, body["songs"], strict=True)}

    @cached_property
    def voice(self) -> dict[int, int]:
        """1 if only women sing, 2 if only men do, as Wikidata has it. Songs with somebody of whom it is not known are missing."""
        file = REPO / "ask" / self.version / "graph.json"
        if not file.exists():
            return {}
        body = json.loads(file.read_text(encoding="utf-8"))
        all_ = {row: {body["people"][k][1] for k in s[2]} for row, s in enumerate(body["songs"])}
        return {row: next(iter(v)) for row, v in all_.items() if len(v) == 1 and 0 not in v}

    def next(self, song: int) -> dict[int, int]:
        """Row of each next song -> why it is there, as the page would say it (types.ts, Reason)."""
        file = self.folder / "next" / f"{song % 256}.json" if self.folder else None
        if not file or not file.exists():
            return {}
        return {row: why for row, _, why in json.loads(file.read_text()).get(str(song), [])}

    def true(self, s: Song, reason: dict) -> bool:
        """If a reason holds. What the facts cannot tell does not hold: we show only what we know."""
        kind, of = reason["is"], reason["of"]
        match kind:
            case "language":
                return s.language == of
            case "years":
                return bool(s.year) and of[0] <= s.year <= of[1]
            case "film" | "singers" | "composer" | "title":
                return getattr(self, kind)(s, [of]) is True
            case "known":
                return self.known(s, of) is True
            case "mood":
                return of in self.moods.get(s.id, ())
            case "occasion":  # chosen by hand: site/src/ask/occasions.json
                return any(plain(title) in plain(s.title) for title, _ in occasions().get(of, []))
            case "voice":
                return of in ("woman", "man") and self.voice.get(s.row) == (1 if of == "woman" else 2)
            case "same film" | "same singer" | "often played with" | "fans also play":
                other = self.by_id.get(of)
                if not other or other.id == s.id:
                    return False
                if kind == "same film":
                    return bool(s.films & other.films)
                if kind == "same singer":
                    return bool(s.names & other.names)
                return self.next(of).get(s.row) == (0 if kind == "often played with" else 3)
        raise ValueError(f"unknown reason: {kind}")


REASONS = ("language", "years", "film", "singers", "composer", "title", "known", "mood", "occasion", "voice", "same film", "same singer", "often played with", "fans also play")


def make(body: dict, folder: Path | None = None, scores: dict | None = None, voices: dict | None = None) -> Facts:
    many: dict[str, int] = {}
    for s in body["songs"]:
        many[s[5]] = many.get(s[5], 0) + 1
    seen: dict[str, int] = {}
    songs = []
    for row, (number, title, film, singers, year, language, explicit) in enumerate(body["songs"]):
        place = seen.get(language, 0)
        seen[language] = place + 1
        name, sure = body["films"][film] if film >= 0 else ("", 0)
        songs.append(Song(row, number, title, name, bool(sure), tuple(body["singers"][k] for k in singers), year, language, bool(explicit), place / many[language], place))
    music = frozenset(fold(body["singers"][k]) for k in body["music"])
    return Facts(body["version"], songs, body["languages"], music, scores or {}, voices or {}, folder)


def load(version: str | None = None) -> Facts:
    data = REPO / "site/public/data"
    version = version or json.loads((data / "version.json").read_text())["version"]
    body = json.loads((data / version / "songs.json").read_text(encoding="utf-8"))
    scores = {plain(film): (int(year), who) for film, year, who in _table("composers.tsv")}
    voices = {fold(name): (int(first), int(last)) for name, first, last in _table("voices.tsv")}
    return make(body, data / version, scores, voices)
