"""The ruler for docs/ML-PLAN.md: several ways to choose songs take the same test, five picks as on the website.

Three questions are asked of every way:

    known    the song on the page is on the site, and its plays are known
    as new   the same moments, but the song is treated like one from the chart: no plays, only its facts
    unheard  the song on the page is one that none of the learners had ever played. This is the honest test for chart
             songs, with fewer moments to look at

Settings are chosen on May to July 2026 (evaluate.tuning_splits). The months after that are looked at once per step
(evaluate.check_splits). The final test group is never touched here.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from multiprocessing import get_context

import numpy as np

from . import choose, evaluate
from .engine import Clues, Engine
from .rank import Shop, Song, from_clues, picks
from .score import Plays, Settings
from .site import Site
from .trial import per_listener, spread

FIVE = 5
EXAMS = ("known", "as new", "unheard")
FEW = 20  # with fewer listeners than this a part says nothing
Next = list[tuple[int, int, int]]


class Room:
    """What one turn of the test may know: the lesson, the site made from it, and the moments to guess."""

    def __init__(self, plays: Plays, facts: list[dict], split: evaluate.Split, songs: int, sure: dict | None = None, most: int = 60) -> None:
        self.facts, self.split = facts, split
        self.lesson = evaluate.Lesson(plays, facts, choose.known(), split, Settings(), sure)
        self.site = Site(self.lesson.engine(), facts, self.lesson.language, self.lesson.count, songs)
        self.g = self.lesson.exam(plays, most=most)
        self.name_places()

    def name_places(self) -> None:
        self.row = np.full(len(self.facts), -1)
        self.row[self.site.at] = np.arange(len(self.site.at))
        self.site_shop = Shop(list(self.site.rows), {})
        self.film_at = {name: k for k, (name, _) in enumerate(self.site.films)}
        self.singer_at = {name: k for k, name in enumerate(self.site.singers)}

    def as_chart_song(self, i: int) -> Song:
        """Song i the way a chart song reaches the page: names that the site does not know are left out."""
        f = self.facts[i]
        singers = tuple(self.singer_at[n] for n in f["singers"] if n in self.singer_at)[:5]
        return Song(-1 - i, f["title"], self.film_at.get(f["film"], -1), singers, f.get("year", 0), evaluate.lang.CODES[self.lesson.language[i]])


@dataclass(frozen=True)
class Way:
    """One way to choose songs."""

    name: str
    shop: Callable[[Room], Shop] = lambda room: room.site.shop(Clues())
    new: Callable[[Room, Shop, list[Song]], list[Next]] = lambda room, shop, songs: [from_clues(shop, s) for s in songs]
    engine: Callable[[Room], Engine] | None = None  # for ways that build on another way's engine


@dataclass
class Sheet:
    """What one way answered in one exam. One entry per moment."""

    hit: np.ndarray
    other: np.ndarray  # share of the picks that are in another language than the song on the page
    ids: np.ndarray  # Apple numbers of the picks, 0 = none
    top: np.ndarray  # share of the picks among the 100 best-known songs


@dataclass
class Paper:
    """The moments of one exam and the answers of all ways."""

    listener: np.ndarray
    newest: np.ndarray  # row of the song on the page, or -1
    language: np.ndarray
    same_film: np.ndarray
    sheets: dict[str, Sheet] = field(default_factory=dict)


def _sheet(shop: Shop, found: list[list[int]], answer: np.ndarray, language: np.ndarray) -> Sheet:
    hit, other, top = np.zeros(len(found), bool), np.zeros(len(found)), np.zeros(len(found))
    ids = np.zeros((len(found), FIVE), np.int64)
    for i, rows in enumerate(found):
        hit[i] = answer[i] in rows
        if rows:
            other[i] = np.mean([shop.songs[r].language != language[i] for r in rows])
            top[i] = np.mean([r < 100 for r in rows])
            ids[i, : len(rows)] = [shop.songs[r].id for r in rows]
    return Sheet(hit, other, ids, top)


def alone(shop: Shop, song: Song, following: Next) -> list[int]:
    """Five picks after a song that has just come from the chart and is the only one of the visit."""
    n = len(shop.songs)
    page = Shop([*shop.songs, song], {n: following}, shipped=n, bases=dict(shop.bases))
    return [p.row for p in picks(page, [n])]


def answer(room: Room, ways: Iterable[Way]) -> dict[str, Paper]:
    g, row, songs = room.g, room.row, room.site.rows
    last = np.array([v[-1] for v in g.visits])
    target = row[g.answer]
    on = np.flatnonzero((target >= 0) & (row[last] >= 0))
    fresh = np.flatnonzero((target >= 0) & (room.lesson.reach[last] == 0))
    visits = [[int(row[x]) for x in g.visits[i] if row[x] >= 0] for i in on]
    talk = np.array([evaluate.lang.CODES[k] for k in room.lesson.language])

    def paper(at: np.ndarray) -> Paper:
        return Paper(g.listener[at], row[last[at]], talk[last[at]], g.same_film[at])

    out = {"known": paper(on), "as new": paper(on), "unheard": paper(fresh)}
    for way in ways:
        shop = way.shop(room)
        known = [[p.row for p in picks(shop, v)] for v in visits]
        out["known"].sheets[way.name] = _sheet(shop, known, target[on], talk[last[on]])
        # Only the song on the page counts here, so each song needs one answer.
        asked = np.unique(row[last[on]]).tolist()
        lists = way.new(room, shop, [songs[r] for r in asked])
        once = {r: [p.row for p in picks(Shop(shop.songs, {r: x}, bases=shop.bases), [r])] for r, x in zip(asked, lists, strict=True)}
        out["as new"].sheets[way.name] = _sheet(shop, [once[r] for r in row[last[on]].tolist()], target[on], talk[last[on]])
        asked = np.unique(last[fresh]).tolist()
        chart = [room.as_chart_song(i) for i in asked]
        once = {i: alone(shop, song, x) for i, song, x in zip(asked, chart, way.new(room, shop, chart) if chart else [], strict=True)}
        out["unheard"].sheets[way.name] = _sheet(shop, [once[i] for i in last[fresh].tolist()], target[fresh], talk[last[fresh]])
    return out


def together(turns: list[dict[str, Paper]]) -> dict[str, Paper]:
    """Joins the turns. Every listener appears in one turn only."""

    def join(parts: list) -> np.ndarray:
        return np.concatenate(parts)

    out = {}
    for exam in turns[0]:
        some = [t[exam] for t in turns]
        paper = Paper(*(join([getattr(p, f) for p in some]) for f in ("listener", "newest", "language", "same_film")))
        for name in some[0].sheets:
            paper.sheets[name] = Sheet(*(join([getattr(p.sheets[name], f) for p in some]) for f in ("hit", "other", "ids", "top")))
        out[exam] = paper
    return out


_JOB: tuple = ()  # set before the processes split up, so that each of them has it


def _turn(split: evaluate.Split) -> dict[str, Paper]:
    plays, facts, songs, sure, most, ways = _JOB
    return answer(Room(plays, facts, split, songs, sure, most), ways)


def measure(plays: Plays, facts: list[dict], splits: list[evaluate.Split], ways: list[Way], songs: int, sure=None, cores: int = 2, most: int = 60) -> dict[str, Paper]:
    """All ways on all turns. One turn needs about 3 GB, so not more than `cores` at a time."""
    global _JOB
    _JOB = (plays, facts, songs, sure, most, ways)
    if cores == 1:
        return together([_turn(s) for s in splits])
    with get_context("fork").Pool(cores, maxtasksperchild=1) as team:
        return together(team.map(_turn, splits, chunksize=1))


def parts(paper: Paper) -> dict[str, np.ndarray]:
    """Which moments belong to which line of the table."""
    out = {"all": np.ones(len(paper.listener), bool), "album changes": ~paper.same_film}
    if (paper.newest >= 0).any():
        for name, a, b in (("songs 1 to 1000", 0, 1000), ("1001 to 4000", 1000, 4000), ("4001 and later", 4000, 10**9), ("8001 and later", 8000, 10**9)):
            out[name] = (paper.newest >= a) & (paper.newest < b)
    codes, count = np.unique(paper.language, return_counts=True)
    return out | {str(c) or "other": paper.language == c for c in codes[np.argsort(-count, kind="stable")]}


def summary(paper: Paper, base: str) -> dict[str, dict]:
    """way -> its numbers, all in percent or percentage points. The lead is against the way named `base`."""
    out: dict[str, dict] = {}
    for name, sheet in paper.sheets.items():
        lines: dict[str, dict] = {}
        for part, keep in parts(paper).items():
            who, mine = per_listener(sheet.hit.astype(float), paper, keep)
            if len(who) < FEW:
                continue
            lead, low, high = spread(mine - per_listener(paper.sheets[base].hit.astype(float), paper, keep)[1])
            numbers = {"right": mine.mean(), "lead": lead, "lead_low": low, "lead_high": high}
            lines[part] = {"listeners": len(who)} | {k: round(100 * float(v), 2) + 0.0 for k, v in numbers.items()}
        change, low, high = spread(per_listener(sheet.other - paper.sheets[base].other, paper)[1])
        out[name] = {
            "moments": len(sheet.hit),
            "other_language": round(100 * float(per_listener(sheet.other, paper)[1].mean()), 2),
            "other_language_change": [round(100 * x, 2) + 0.0 for x in (change, low, high)],
            "top_100": round(100 * float(per_listener(sheet.top, paper)[1].mean()), 1),
            "different_songs": len(np.unique(sheet.ids[sheet.ids != 0])),
            "parts": lines,
        }
    return out


def show(papers: dict[str, Paper], base: str, log=print, details: bool = True) -> dict[str, dict]:
    """Prints the table and returns its numbers."""
    out = {}
    for exam, paper in papers.items():
        if len(per_listener(paper.listener, paper)[0]) < FEW:
            log(f"{exam}: too few listeners to say anything")
            continue
        out[exam] = summary(paper, base)
        log(f"{exam}: {len(paper.listener):,} moments of {len(np.unique(paper.listener)):,} listeners")
        for name, x in out[exam].items():
            a = x["parts"]["all"]
            lead = "" if name == base else f"  lead {a['lead']:+.2f} ({a['lead_low']:+.2f} to {a['lead_high']:+.2f})"
            log(f"  {name:36s} {a['right']:5.2f}%  other language {x['other_language']:4.1f}%  top 100 {x['top_100']:3.0f}%  {x['different_songs']:6,} different songs{lead}")
            for part, p in x["parts"].items() if details else ():
                if part != "all":
                    lead = "" if name == base else f"  lead {p['lead']:+.2f} ({p['lead_low']:+.2f} to {p['lead_high']:+.2f})"
                    log(f"      {part:18s} {p['right']:5.2f}%  {p['listeners']:5,} listeners{lead}")
    return out


def passes(numbers: dict[str, dict], name: str, better: str, not_worse: Iterable[str] = ()) -> bool:
    """The gate: clearly better in one exam, not worse in the others, and not more picks in another language."""

    def lead(exam: str) -> dict:
        return numbers[exam][name]["parts"]["all"]

    calm = all(numbers[e][name]["other_language_change"][1] <= 0 for e in (better, *not_worse))
    return lead(better)["lead_low"] > 0 and all(lead(e)["lead"] >= 0 for e in not_worse) and calm


def curve(splits: list[evaluate.Split], share: float, seed: int = 5) -> list[evaluate.Split]:
    """The same turns, but learning from only a part of the listeners. Smaller parts lie inside larger ones."""
    luck = np.random.default_rng(seed).random(len(splits[0].learners))
    return [evaluate.Split(s.learners & (luck < share), s.strangers, s.until, s.end) for s in splits]
