"""Learned clues for songs that have just come from the chart.

Nobody has played such a song yet, so the page gives it next songs by its facts alone (rank.from_clues). That rule has fixed
parts. Here a factor for each fact is learned from songs that were new once: what did people play right after a song that
nobody had played before that month?

The points of from_clues stay the start. A song's points are multiplied by the factors of its facts, so the page needs no
more than a small table of whole numbers.

Learned from open data only: plays from ListenBrainz, facts from learned.open_facts().
"""

from __future__ import annotations

import json
from collections import Counter
from collections.abc import Iterable
from dataclasses import dataclass, replace
from pathlib import Path

import numpy as np

from . import choose, evaluate
from .learned import fit, open_facts, open_language
from .rank import FACTOR, FLOOR, YEARS, Factors, Shop, Song, clue_points, from_clues
from .ruler import Room, alone
from .score import Plays
from .site import Site
from .trial import Guesses, make_guesses, per_listener, spread

NAMES = ("same language", "years apart (3)", "years apart (10)", "year not known")  # more facts were tried, see docs/RESULTS.md
MONTHS = 3  # one lesson: this many months, and the songs that nobody had played before them
MOST = 30  # moments of one listener in one lesson
EQUAL = 10  # a listener with more moments than this counts no more than that
LESSONS = 4  # so many times MONTHS before August 2026
FILE = Path(__file__).parent / "chart_clues.json"  # what the site ships, written by `python -m nextsong chart`


@dataclass
class Lesson:
    """The new songs of some months, and what people played right after them. One line per pair."""

    song: np.ndarray
    facts: np.ndarray
    start: np.ndarray  # log(points of the fixed rule + FLOOR)
    right: np.ndarray  # share of this candidate in what people played next
    worth: np.ndarray


def columns(shop: Shop, song: Song, rows: list[int]) -> np.ndarray:
    """The facts of the pairs (song, r) as numbers."""
    out = np.zeros((len(rows), len(NAMES)), np.float32)
    for k, r in enumerate(rows):
        b = shop.songs[r]
        near, unknown = (0.0, 0.0), song.year > 0 and b.year == 0
        if song.year > 0 and b.year > 0:
            apart = abs(song.year - b.year)
            near = (np.exp(-apart / 3), np.exp(-apart / 10))
        out[k] = (song.language == b.language, *near, unknown)
    return out


def open_room(room: Room, rows: list[dict]) -> Room:
    """The same songs with facts from open data only. Their numbers are made up, because Apple's are not open."""
    facts = open_facts(room.facts, rows)
    talk = open_language(facts, room.lesson.near, choose.known())
    for i in room.site.at.tolist():
        facts[i]["apple"] = i + 1
    out = object.__new__(Room)
    lesson = object.__new__(evaluate.Lesson)
    lesson.__dict__ |= room.lesson.__dict__ | {"facts": facts, "language": talk}
    out.facts, out.split, out.lesson = facts, room.split, lesson
    out.site = Site(lesson.engine(), facts, talk, lesson.count, len(room.site.at), least=0)
    if not np.array_equal(out.site.at, room.site.at):
        raise ValueError("the open room has other songs")
    out.name_places()
    return out


def moments(plays: Plays, room: Room) -> Guesses:
    """What the learners themselves did in the test months right after a song that none of them had played before."""
    until, end = room.split.until, room.split.end
    g = make_guesses(plays.where(room.split.learners[plays.listener]), until, end, most=10**6, least=1)
    last = np.array([v[-1] for v in g.visits])
    count: Counter[int] = Counter()
    keep = []
    for i in np.random.default_rng(4).permutation(np.flatnonzero((room.row[g.answer] >= 0) & (room.lesson.reach[last] == 0))).tolist():
        count[int(g.listener[i])] += 1
        if count[int(g.listener[i])] <= MOST:
            keep.append(i)
    keep.sort()
    return Guesses([[int(last[i])] for i in keep], g.answer[keep], g.listener[keep], g.same_film[keep])


def lesson(room: Room, g: Guesses) -> Lesson:
    """room must come from open_room()."""
    if any("sure_language" in f for f in room.facts):
        raise ValueError("these facts hold something from Apple")
    many = Counter(g.listener.tolist())
    next_: dict[int, Counter] = {}
    for v, a, who in zip(g.visits, room.row[g.answer].tolist(), g.listener.tolist(), strict=True):
        next_.setdefault(v[-1], Counter())[a] += EQUAL / max(EQUAL, many[who])
    parts, n = [], 0
    for i, answers in next_.items():
        song = room.as_chart_song(i)
        points, _ = clue_points(room.site_shop, song)
        rows = sorted(points)
        right = np.array([answers.get(r, 0.0) for r in rows])
        if right.sum() > 0:
            size = len(rows)
            start = np.log(np.array([points[r] for r in rows]) + float(FLOOR))
            parts.append((np.full(size, n), columns(room.site_shop, song, rows), start, right / right.sum(), np.full(size, right.sum())))
            n += 1
    return Lesson(*(np.concatenate(p) for p in zip(*parts, strict=True)))


def learn(some: list[Lesson], ridge: float = 1.0) -> np.ndarray:
    """One weight per name."""
    before, songs = 0, []
    for x in some:
        songs.append(x.song + before)
        before += int(x.song[-1]) + 1

    def join(name: str) -> np.ndarray:
        return np.concatenate([getattr(x, name) for x in some])

    return fit(join("facts"), join("right"), np.concatenate(songs), join("worth"), ridge, base=join("start"))


def table(weights: np.ndarray) -> Factors:
    """The weights as the whole numbers that the page multiplies with."""
    w = dict(zip(NAMES, weights.tolist(), strict=True))

    def whole(x: float) -> int:
        return max(1, int(np.floor(FACTOR * np.exp(x) + 0.5)))

    years = [whole(w["years apart (3)"] * np.exp(-k / 3) + w["years apart (10)"] * np.exp(-k / 10)) for k in range(YEARS)]
    return Factors(whole(w["same language"]), years, whole(w["year not known"]))


def rooms(plays: Plays, facts: list[dict], songs: int, sure: dict, periods: Iterable[tuple[int, int]]) -> Iterable[Room]:
    """One room for each (first month, month after the last). The final test group stays out of all of them."""
    group = evaluate.groups(int(plays.listener.max()) + 1) == 0
    for until, end in periods:
        yield Room(plays, facts, evaluate.Split(group, group, until, end), songs, sure, 5)


def learn_all(plays: Plays, facts: list[dict], rows: list[dict], songs: int, sure: dict, log=print) -> Factors:
    """From August 2025 to July 2026. The months after that are only for the check."""
    some = []
    for room in rooms(plays, facts, songs, sure, [(evaluate.TUNE - MONTHS * q, evaluate.TUNE - MONTHS * (q - 1)) for q in range(LESSONS)]):
        g = moments(plays, room)
        some.append(lesson(open_room(room, rows), g))
        log(f"{len({v[-1] for v in g.visits}):,} new songs, {len(g.visits):,} moments")
    weights = learn(some)
    log(", ".join(f"{n} {w:+.2f}" for n, w in zip(NAMES, weights, strict=True)))
    return table(weights)


def check(plays: Plays, facts: list[dict], songs: int, sure: dict, clues: Factors) -> dict[str, float]:
    """The gate: August to December 2026, five picks after a song that nobody had played before. In percent."""
    (room,) = rooms(plays, facts, songs, sure, [(evaluate.TEST, evaluate.END)])
    g = moments(plays, room)
    answer = room.row[g.answer]
    hit, other = np.zeros((2, len(answer))), np.zeros((2, len(answer)))
    for way, shop in enumerate((room.site_shop, replace(room.site_shop, clues=clues))):
        known: dict[int, tuple[list[int], float]] = {}
        for m, visit in enumerate(g.visits):
            i = visit[-1]
            if i not in known:
                song = room.as_chart_song(i)
                rows = alone(shop, song, from_clues(shop, song))
                known[i] = rows, float(np.mean([shop.songs[r].language != song.language for r in rows])) if rows else 0.0
            hit[way, m], other[way, m] = answer[m] in known[i][0], known[i][1]
    _, before = per_listener(hit[0], g)
    _, after = per_listener(hit[1], g)
    lead, low, high = spread(after - before)
    change = spread(per_listener(other[1] - other[0], g)[1])
    out = {"before": before.mean(), "after": after.mean(), "lead": lead, "low": low, "high": high, "other": change[0], "other_low": change[1], "other_high": change[2]}
    return {k: round(100 * float(v), 2) for k, v in out.items()} | {"listeners": len(before), "moments": len(answer)}


def save(clues: Factors) -> None:
    FILE.write_text(json.dumps(vars(clues)) + "\n", encoding="utf8")


def load() -> Factors:
    return Factors(**json.loads(FILE.read_text(encoding="utf8")))
