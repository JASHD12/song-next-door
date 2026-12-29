"""From the form that a model wrote to songs, with the tools that are there already: the steps of the music graph (assistant/graph/steps.py) and
the checks of the exam (evals/facts.py). Only our own open facts: ask/<version>/, never songs.json, where Apple's facts are.

Each wish of the form is one walk through the graph, and a song has to be in all of them. What the graph does not know never counts as a yes: those
songs stay out, and their number is told. Every reason names the source that says so.

This is not the website's search. That one runs in the browser (site/src/ask/tools.ts), knows more, and forgives more ways to write a name.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import quote

from assistant.graph.steps import S_COMPOSERS, S_FILM, S_LANGUAGE, S_SINGERS, S_YEAR, Music, Refused, _base, checked
from evals import facts as f_
from evals import rivals
from nextsong.search import fold

SITE = "https://listen.song-nextdoor.workers.dev"
FIVE = 5
NAMES, LONG = 4, 80  # names of one kind in a form, letters in one
KINDS, SPEECHES, SAME = ("songs", "unclear", "other"), ("en", "hi", "hinglish"), ("film", "singer", "composer", "year")
LISTS = ("languages", "moods", "singers", "composers", "films", "same", "notLanguages", "notSingers", "notFilms")
TEXTS = ("like", "by", "title", "words")
FLAGS = ("clean", "original", "taste")
FOREIGN = f_.FOREIGN
SOURCES = {
    "wikidata film": ("Wikidata", "https://www.wikidata.org/wiki/"),
    "musicbrainz recording": ("MusicBrainz", "https://musicbrainz.org/recording/"),
    "musicbrainz work": ("MusicBrainz", "https://musicbrainz.org/work/"),
    "musicbrainz release-group": ("MusicBrainz", "https://musicbrainz.org/release-group/"),
    "listenbrainz": ("ListenBrainz", ""),
    "song next door": ("our own list", ""),
}
SAYS = {"singer": "Sung by {}", "composer": "Music by {}", "film": "From the film {}", "language": "Language: {}", "year": "From {}"}


def _line(x: object) -> str:
    """One line of plain text without signs that nobody sees, or ""."""
    return " ".join("".join(c if c.isprintable() else " " for c in x).split())[:LONG].strip() if isinstance(x, str) else ""


def clean(form: object) -> dict | None:
    """Reads a form field by field, as the website does (`cleanPlan` in site/src/ask/shapes.ts). What is wrong is left out, and so is what is empty. None: no form."""
    if not isinstance(form, dict):
        return None
    out: dict = {"kind": form.get("kind") if form.get("kind") in KINDS else "songs", "speech": form.get("speech") if form.get("speech") in SPEECHES else "en"}
    for k in LISTS:
        given = form.get(k)
        some = [s for x in (given if isinstance(given, list) else [given]) if (s := _line(x))]
        some = [s for s in some if k != "same" or s in SAME]
        # Languages and moods come from short lists of ours: more of them than names is no nonsense
        if some := list(dict.fromkeys(some))[: 18 if k in ("languages", "moods", "notLanguages") else NAMES]:
            out[k] = some
    out |= {k: s for k in TEXTS if (s := _line(form.get(k)))}
    years = {k: y for k in ("from", "to") if isinstance(y := form.get(k), int) and not isinstance(y, bool) and 1900 <= y <= 2100}
    if len(years) == 2 and years["from"] > years["to"]:
        years = {"from": years["to"], "to": years["from"]}
    out |= years
    out |= {"known": form["known"]} if form.get("known") in ("well", "less") else {}
    out |= {k: True for k in FLAGS if form.get(k) is True}
    for yes, no in (("singers", "notSingers"), ("films", "notFilms"), ("notLanguages", "languages")):
        if yes in out and no in out:
            left = [n for n in out[yes] if fold(n) not in {fold(x) for x in out[no]}]
            out = {k: v for k, v in out.items() if k != yes} | ({yes: left} if left else {})
    if "like" not in out:
        out.pop("same", None)
    if out["kind"] != "other":
        out["kind"] = "songs" if out.keys() - {"kind", "speech", "by", "taste"} else "unclear"
    return out


@dataclass(frozen=True)
class Reason:
    is_: str  # the kinds of evals.facts.REASONS
    of: object
    says: str
    source: str = ""
    link: str = ""


@dataclass
class Pick:
    row: int
    title: str
    singers: list[str]
    music: list[str]
    film: str
    year: int
    language: str
    link: str
    reasons: list[Reason]


@dataclass
class Found:
    songs: list[Pick] = field(default_factory=list)
    fit: int = 0  # so many songs fit for sure
    looked: int = 0
    note: str = ""  # why there are none
    left_out: dict[str, int] = field(default_factory=dict)  # fact -> songs of which the graph does not know it
    unchecked: list[str] = field(default_factory=list)  # what the form wants and nobody here can check


class Shelf(Music):
    """The songs with their open facts. `data`: the folder that build.py writes."""

    def __init__(self, data: Path) -> None:
        def read(name: str) -> dict:
            return json.loads((data / name).read_text(encoding="utf-8"))

        own, moods = read("shelf.json"), read("moods.json")
        super().__init__(read("graph.json"), read("graph-numbers.json"), own["titles"])
        if not own["data"] == moods["data"] == self.numbers["data"] or not len(own["next"]) == len(moods["songs"]) == len(self.songs):
            raise ValueError("these files belong to different versions of the songs")
        self.tags = moods["tags"]
        self.moods = [[moods["tags"][t] for t in some] for some in moods["songs"]]
        self.next, self.foreign, self.names = own["next"], frozenset(own["foreign"]), own["languages"]
        self.facts = self._facts(own["data"])
        self.words = rivals.Words(self.facts)

    def _facts(self, version: str) -> f_.Facts:
        """The same open facts in the form of the exam's own checks. A song's number is its row here."""
        code = {name: c for c, name in self.names.items() if c}
        songs = []
        for row, s in enumerate(self.songs):
            spoken = FOREIGN if row in self.foreign else code.get(self.languages[s[S_LANGUAGE]], "") if s[S_LANGUAGE] >= 0 else ""
            songs.append([row, self.titles[row], s[S_FILM], list(dict.fromkeys([*s[S_SINGERS], *s[S_COMPOSERS]])), s[S_YEAR], spoken, 0])
        makers = sorted({k for s in self.songs for k in s[S_COMPOSERS]})
        body = {"version": version, "songs": songs, "films": [[f[0], 1] for f in self.films], "singers": [p[0] for p in self.people], "music": makers, "languages": self.names}
        out = f_.make(body)
        out.moods = {row: frozenset(some) for row, some in enumerate(self.moods)}  # else they are read from the repo
        return out

    # ---- Names

    def _names(self, n: int, step: dict, kind: str) -> list[int]:
        """Of several films or people with one name the one with most songs, as on the page."""
        try:
            return super()._names(n, step, kind)
        except Refused as no:
            if no.why != "several" or kind == "song":
                raise
            key = fold(step["is"])
            if kind == "film":
                return [max(self.film_at.get(key) or self.film_other_at[key], key=lambda i: (len(self.film_songs[i]), -i))]
            some = [k for k in self.person_at.get(key, []) if self.work_of(kind, k)] or self.other_at[key]
            return [max(some, key=lambda k: (len(self.work_of(kind, k)), -k))]

    def song(self, title: str, by: str = "") -> int:
        """The best-known song with this title, by this singer or from this film if it is said. Refused: we have none."""
        try:
            rows = super()._names(0, {"is": title}, "song")
        except Refused as no:
            if no.why != "several":
                near = [self._song(s.row) for s in self.words.find(f"{title} {by}", 3)]
                raise Refused("unknown name", 0, no.say, no.names or near) from None
            rows = self.title_at[_base(title)]
        right = [r for r in rows if by and fold(by) in self.facts.songs[r].names | {fold(self.facts.songs[r].film)}]
        return (right or rows)[0]

    # ---- One wish of the form each

    def walk(self, *steps: dict) -> tuple[dict[int, list[dict]], dict[str, int]]:
        """All songs at the end of these steps, each with its last link: what, from, to, source, number, says."""
        got = self._walk(checked(list(steps), self.languages), len(self.songs))
        return {x["row"]: x["path"][-1:] for x in got["found"]}, got["unknown"]

    def any_of(self, walks: Iterable[tuple[dict, ...]]) -> tuple[dict[int, list[dict]], dict[str, int]]:
        rows: dict[int, list[dict]] = {}
        unknown: dict[str, int] = {}
        for steps in walks:
            try:
                some, missing = self.walk(*steps)
            except Refused as no:
                if no.why in ("nothing", "bad step"):  # a language of which we have no song
                    continue
                raise
            rows |= {r: p for r, p in some.items() if r not in rows}
            unknown |= missing
        return rows, unknown

    # ---- The whole form

    def find(self, form: object, most: int = FIVE) -> Found:
        plan, out = clean(form), Found(looked=len(self.songs))
        if plan is None:
            out.note = "This is no form that the search could read."
        elif plan["kind"] == "other":
            out.note = "The form says that this is not a wish for songs, so nothing is searched."
        elif plan["kind"] == "unclear":
            out.note = "The form holds nothing to search by. The website would ask back here."
        else:
            try:
                self._find(plan, out, most)
            except Refused as no:
                near = list(dict.fromkeys(x.get("title") or x["name"] for x in no.names))
                out.note = (no.say if no.why == "unknown name" else "Nothing in our open facts fits.") + (f" Similar: {', '.join(near)}." if near else "")
        return out

    def _find(self, plan: dict, out: Found, most: int) -> None:
        has, facts = plan.get, self.facts
        every = {"from": "songs"}
        rows: dict[int, list[dict]] | None = None

        def keep(some: dict[int, list[dict]], unknown: dict[str, int] | None = None) -> None:
            nonlocal rows
            rows = some if rows is None else {r: rows[r] + some[r] for r in rows if r in some}
            out.left_out |= unknown or {}

        start = self.song(plan["like"], has("by", "")) if has("like") else None
        if has("title"):
            keep({(title := self.song(plan["title"], has("by", ""))): []})
        else:
            title = None
        for role, names in (("singer", has("singers", [])), ("composer", has("composers", []))):
            for name in names:
                keep(*self.walk({"from": role, "is": name}, {"to": "songs"}))
        if has("films"):
            keep(*self.any_of([({"from": "film", "is": n}, {"to": "songs"}) for n in plan["films"]]))
        first, last = has("from", 0), has("to", 0)
        for what in has("same", []):
            if what == "year":
                if not (year := self.songs[start][S_YEAR]):
                    raise Refused("unknown name", 0, f'Our facts do not know the year of "{self.titles[start]}".')
                first = last = year
            else:
                keep(*self.walk({"from": "song", "row": start}, {"to": what}, {"to": "songs"}))
        if first or last:
            keep(*self.walk(every, {"keep": "years"} | ({"after": first - 1} if first > 1900 else {}) | ({"before": last + 1} if last and last < 2100 else {"before": 2100})))
        if has("languages"):
            tongues = [self.names.get(c, c) for c in plan["languages"] if c != FOREIGN]
            some, unknown = self.any_of([(every, {"keep": "language", "is": n}) for n in tongues])
            keep(some | ({r: [] for r in sorted(self.foreign)} if FOREIGN in plan["languages"] else {}), unknown)
        if has("notLanguages"):
            keep({s.row: [] for s in facts.songs if s.language and s.language not in plan["notLanguages"]}, {"language": sum(not s.language for s in facts.songs)})
        for what, names in (("singer", has("notSingers", [])), ("film", has("notFilms", []))):
            for name in names:
                try:
                    keep(*self.walk(every, {"drop": what, "is": name}))
                except Refused as no:
                    if no.why != "unknown name":  # a name that we do not have can't come up either
                        raise
        if has("moods"):
            want = set(plan["moods"])
            keep({r: [] for r, some in enumerate(self.moods) if want & set(some)}, {"mood": sum(not some for some in self.moods)})
        if has("known"):
            keep({s.row: [] for s in facts.songs if facts.known(s, plan["known"])})
        said = [w for w in re.findall(r"[\w\u0900-\u097f]+", has("words", "")) if fold(w) not in self.words.empty]
        if said:
            keep({s.row: [] for s in facts.songs if facts.title(s, said)})
        if start is not None and not has("same"):
            keep({r: [] for r in self.next[start]})
        if has("clean"):
            out.unchecked.append("explicit words: our open facts do not know which songs have some")
        if has("taste") and not has("moods") and start is None:
            out.unchecked.append("the feeling or moment in the wish: on the website a larger model reads the list for that")
        if rows is None:
            if has("clean") or has("original"):
                keep({r: [] for r in range(len(self.songs))})
            else:
                raise Refused("nothing", 0, "")

        named = any(has(k) for k in ("singers", "composers", "films", "title")) or FOREIGN in has("languages", []) or (start is not None and start in self.foreign)
        version = bool(f_.VERSION.search(has("words", "")))
        begin = facts.songs[start] if start is not None else None

        def meant(row: int, versions: bool) -> bool:
            """International songs, remixes and the like come only if somebody asks for them, or if there is hardly anything else."""
            s = facts.songs[row]
            return (named or row not in self.foreign) and (versions or row == title or not facts.version_of(s, True)) and not (begin and facts.same_song(s, begin))

        fit = [r for r in rows if meant(r, version)]
        if len(fit) < most and not has("original"):
            fit = [r for r in rows if meant(r, True)]
        near = {r: i for i, r in enumerate(self.next[start])} if start is not None else {}
        want = set(has("moods", []))
        fit.sort(key=lambda r: (-len(want & set(self.moods[r])), near.get(r, len(near)), r))
        seen: set[str] = set()
        for r in fit:
            if (one := f_.base(self.titles[r])) not in seen:
                seen.add(one)
                if len(out.songs) < most:
                    out.songs.append(self.pick(r, rows[r], plan, start if r in near else None, title, said))
        out.fit = len(seen)
        if not fit:
            out.note = "Nothing in our open facts fits all of this for sure."

    # ---- What is shown

    def pick(self, row: int, path: list[dict], plan: dict, start: int | None, title: int | None, said: list[str]) -> Pick:
        s, facts = self.songs[row], self.facts
        song, why = facts.songs[row], []
        if row == title:
            why.append(Reason("title", next(w for w in re.split(r"[^\w]+", song.title) if w), "The song that was named"))
        for x in path:
            name, base = SOURCES.get(x["source"], ("", ""))
            kind = {"singer": "singers", "year": "years"}.get(x["what"], x["what"])
            of = (s[S_YEAR],) * 2 if kind == "years" else song.language if kind == "language" else x["to"]
            why.append(Reason(kind, of, SAYS[x["what"]].format(x["to"]), name, base + x["number"] if base and x["number"] else ""))
        if row in self.foreign and FOREIGN in plan.get("languages", []):
            why.append(Reason("language", FOREIGN, "An international song"))
        why += [Reason("mood", m, f"Mood: {m}", "two language models that agreed") for m in self.moods[row] if m in plan.get("moods", [])]
        if start is not None:
            why.append(Reason("often played with", start, f"Often played with {self.titles[start]}", "ListenBrainz"))
        if word := next((w for w in re.split(r"[^\w]+", self.titles[row]) if w and fold(w) in {fold(x) for x in said}), ""):
            why.append(Reason("title", word, f'"{word}" is in the title'))
        if plan.get("known"):
            why.append(Reason("known", plan["known"], "Well known in its language" if plan["known"] == "well" else "Less known in its language", "ListenBrainz"))
        if not why and facts.known(song, "well"):  # as on the page: a wish such as "nothing explicit" is no fact about a song
            why.append(Reason("known", "well", "Well known in its language", "ListenBrainz"))
        singers, music = ([self.people[k][0] for k in s[at]] for at in (S_SINGERS, S_COMPOSERS))
        language = "International" if row in self.foreign else self.languages[s[S_LANGUAGE]] if s[S_LANGUAGE] >= 0 else ""
        link = f"{SITE}/?find={quote(' '.join([self.titles[row], *singers[:1]]))}"  # a search on our page: no song number of Apple's leaves the repo
        return Pick(row, self.titles[row], singers, music, self.films[s[S_FILM]][0] if s[S_FILM] >= 0 else "", s[S_YEAR], language, link, list(dict.fromkeys(why)))
