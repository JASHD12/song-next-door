"""The comparison: every method guesses the next song of people it never learned from."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
from scipy import sparse

from . import language as lang
from .engine import Clues, Engine
from .rivals import SameSinger, popular, popular_in_language
from .score import Plays, Settings, listeners_per_song, normal, pairs, visit_weights
from .trial import Guesses, Result, best, compare, fill, groups, judge, line, make_guesses, per_listener

# Months are counted as year * 12 + month - 1. Settings are chosen on May to July 2026. The final test is August to December.
TUNE, TEST, END = 2026 * 12 + 4, 2026 * 12 + 7, 2026 * 12 + 12
PLACES = 10


@dataclass(frozen=True)
class Split:
    """Who the methods learn from, whose plays they guess, and when."""

    learners: np.ndarray  # one yes or no per listener
    strangers: np.ndarray
    until: int  # learn only from plays before this month
    end: int  # guess plays from `until` to before this month


def tuning_splits(listeners: int, folds: int = 5, start: int = TUNE, end: int = TEST) -> list[Split]:
    """Everyone outside the final test group takes one turn as a stranger."""
    group, turn = groups(listeners), np.random.default_rng(11).integers(0, folds, listeners)
    return [Split((group == 0) & (turn != f), (group == 0) & (turn == f), start, end) for f in range(folds)]


def check_splits(listeners: int, folds: int = 5) -> list[Split]:
    """The same people and turns, but August to December. No setting was ever chosen on these months, so each step of
    docs/ML-PLAN.md looks at them once, when everything about it is decided."""
    return tuning_splits(listeners, folds, TEST, END)


def final_split(listeners: int) -> Split:
    group = groups(listeners)
    return Split(group == 0, group == 1, TEST, END)


class Lesson:
    """What the methods may know, and nothing else."""

    def __init__(self, plays: Plays, facts: list[dict], singer_language: dict, split: Split, s: Settings, sure: dict | None = None, of: np.ndarray | None = None):
        self.plays = plays.where(split.learners[plays.listener] & (plays.month < split.until))
        self.facts, self.settings, self.split = facts, s, split
        self.recent = listeners_per_song(self.plays, since=split.until - 12)
        self.reach = listeners_per_song(self.plays)
        self.weight, self.count = pairs(self.plays, s, of)
        # Songs played near each other help to guess a language. With `of` all languages are known, and the table would be large.
        self.near = normal(self.weight, self.reach, s) if of is None else sparse.csr_array(self.weight.shape, dtype=np.float32)
        self.language = lang.guess(facts, self.near, singer_language, sure)
        self.popular = popular(self.recent)[:400].tolist()
        self.by_language = popular_in_language(self.recent, self.language)

    @classmethod
    def of_everybody(cls, plays: Plays, facts: list[dict], singer_language: dict, s: Settings, sure: dict | None = None) -> Lesson:
        """No test: learns from all plays. This is what the website ships."""
        everybody = np.ones(int(plays.listener.max()) + 1, bool)
        return cls(plays, facts, singer_language, Split(everybody, ~everybody, int(plays.month.max()) + 1, 0), s, sure)

    def engine(self) -> Engine:
        return Engine(self.plays, self.facts, self.weight, self.reach, self.recent, self.language, len(lang.CODES))

    def exam(self, plays: Plays, **more) -> Guesses:
        return make_guesses(plays.where(self.split.strangers[plays.listener]), self.split.until, self.split.end, **more)

    def spare(self, g: Guesses) -> Callable[[int], list[int]]:
        """What fills empty places: the same singers' popular songs, then popular songs in the language."""
        same = SameSinger(self.facts, self.recent, "first name")

        def give(r: int) -> list[int]:
            last = g.visits[r][-1]
            return same(last) + self.by_language[int(self.language[last])] + self.popular

        return give


def from_matrix(name: str, matrix, g: Guesses, s: Settings, spare=None, k: int = PLACES) -> Result:
    lists = best(sparse.csr_array(visit_weights(g.visits, matrix.shape[0], s) @ matrix), g.visits, k)
    return judge(name, fill(lists, g.visits, spare) if spare else lists, g)


def from_engine(name: str, engine: Engine, g: Guesses, s: Settings, c: Clues, k: int = PLACES) -> Result:
    out = [best(engine.visit(g.visits[i : i + 2000], s, c), g.visits[i : i + 2000], k) for i in range(0, len(g.visits), 2000)]
    return judge(name, np.concatenate(out), g)


def from_lists(name: str, g: Guesses, give: Callable[[int], list[int]], k: int = PLACES) -> Result:
    return judge(name, fill(np.full((len(g.visits), k), -1), g.visits, give), g)


def rivals(lesson: Lesson, g: Guesses, k: int = PLACES) -> list[Result]:
    last = [v[-1] for v in g.visits]
    talk = [lesson.by_language[int(lesson.language[x])] for x in last]
    lists = [
        from_lists("popular songs", g, lambda r: lesson.popular, k),
        from_lists("popular in the same language", g, lambda r: talk[r] + lesson.popular, k),
    ]
    for how in ("first name", "any", "most shared"):
        same = SameSinger(lesson.facts, lesson.recent, how)
        lists.append(from_lists(f"same singer, {how}", g, lambda r, same=same: same(last[r]) + talk[r], k))
    return lists


def together(parts: list[tuple[Guesses, list[Result]]]) -> tuple[Guesses, list[Result]]:
    """Joins the turns of tuning_splits. Every listener appears in one turn only."""
    g = Guesses(
        [v for p, _ in parts for v in p.visits],
        np.concatenate([p.answer for p, _ in parts]),
        np.concatenate([p.listener for p, _ in parts]),
        np.concatenate([p.same_film for p, _ in parts]),
    )
    names = [r.name for r in parts[0][1]]
    return g, [Result(n, np.concatenate([rs[i].hit for _, rs in parts]), np.concatenate([rs[i].place for _, rs in parts])) for i, n in enumerate(names)]


def mean(r: Result, g: Guesses, keep: np.ndarray | None = None) -> float:
    return float(per_listener(r.hit.astype(float), g, keep)[1].mean())


def strongest(results: list[Result], g: Guesses) -> Result:
    return max(results, key=lambda r: mean(r, g))


def report(results: list[Result], g: Guesses, against: Result | None = None, log=print) -> None:
    for r in results:
        text = line(r, g)
        if against is not None and r is not against:
            m, low, high = compare(r, against, g)
            text += f" | lead {m * 100:+.1f} ({low * 100:+.1f} to {high * 100:+.1f})"
        log(text)
