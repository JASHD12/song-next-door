"""Which moods stay: a tag needs two models that agree, and songs that really are played together more often.

Gate 2 of docs/ML-PLAN.md, step 5, needs no human. If "sad" means something, the songs that people play around a sad song
are sad more often than the songs around a look-alike: same language, same decade, about as well known, known to both
models, but not sad. Two things would make that too easy, so such neighbours do not count: songs of the same film, and
songs that share a singer (a model may tag the singer instead of the song).

This is stricter than studies/themes.py, which leaves out only the same film. The range comes from drawing main singers
again and again, not songs, because the songs of one singer are not independent.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass

import numpy as np

from nextsong import rank
from nextsong.label import UNSURE

NEAR = 30  # real neighbours of each song that we look at
ALIKE = 12  # look-alikes of each song
LEAST = 20  # songs that a mood needs to be judged
AGAIN = 2000

Said = dict[int, list[str]]  # row -> tags of one model


def joined(a: Said, b: Said) -> dict[int, list[str]]:
    """Row -> the tags that both name, in the order of the first. Only songs that both know, even if no tag is left."""
    return {r: [t for t in a[r] if t in b[r]] for r in a if r in b and UNSURE not in a[r] and UNSURE not in b[r]}


def only_one(a: Said, b: Said) -> dict[int, list[str]]:
    """The tags that just one of the two names, for songs that both know."""
    return {r: [*(t for t in a[r] if t not in b[r]), *(t for t in b[r] if t not in a[r])] for r in joined(a, b)}


def agreement(a: Said, b: Said) -> dict[str, tuple[int, int, int]]:
    """Tag -> (both name it, only the first, only the second), over the songs that both know."""
    count: dict[str, Counter] = defaultdict(Counter)
    for r in joined(a, b):
        for t in {*a[r], *b[r]}:
            count[t][(t in a[r]) + 2 * (t in b[r])] += 1
    return {t: (c[3], c[1], c[2]) for t, c in count.items()}


@dataclass(frozen=True)
class Verdict:
    songs: int  # songs with the tag that have neighbours to look at
    mine: float  # share of their neighbours with the tag
    theirs: float  # the same for look-alikes
    times: float
    low: float  # 95% range of times
    high: float

    @property
    def passed(self) -> bool:
        return self.songs >= LEAST and self.low > 1


class Neighbours:
    """Who is really played near whom, from the lists of the website."""

    def __init__(self, shop: rank.Shop, known: set[int]) -> None:
        self.songs, self.known = shop.songs, known
        self.near = {}
        for i in known:
            a = self.songs[i]
            rows = [row for row, _, why in shop.next.get(i, ()) if why == rank.PLAYED][:NEAR]
            some = [r for r in rows if r in known and not (a.film >= 0 and self.songs[r].film == a.film) and not {*a.singers} & {*self.songs[r].singers}]
            if some:
                self.near[i] = some
        self.alike: dict[tuple, list[int]] = defaultdict(list)
        for i in sorted(self.near):
            self.alike[self._box(i)].append(i)

    def _box(self, i: int) -> tuple:
        return self.songs[i].language, self.songs[i].year // 10

    def judge(self, theme: set[int], not_these: set[int] = frozenset()) -> Verdict:
        """not_these: songs that may carry the tag, so they are no look-alikes."""
        rows, mine, theirs, singer = [], [], [], []
        for i in sorted(theme & self.near.keys()):
            pool = [j for j in self.alike[self._box(i)] if j not in theme and j not in not_these]
            pool = sorted(pool, key=lambda j: (abs(j - i), j))[:ALIKE]
            if not pool:
                continue
            rows.append(i)
            mine.append(self._share(i, theme))
            theirs.append(np.mean([self._share(j, theme) for j in pool]))
            singer.append(self.songs[i].singers[0] if self.songs[i].singers else -1 - i)
        if not rows:
            return Verdict(0, 0, 0, 0, 0, 0)
        _, who = np.unique(singer, return_inverse=True)
        sums = np.stack([np.bincount(who, x) for x in (np.array(mine), np.array(theirs), np.ones(len(rows)))])
        rng = np.random.default_rng(1)
        drawn = sums[:, rng.integers(0, sums.shape[1], (AGAIN, sums.shape[1]))].sum(axis=2)
        floor = 0.5 / (NEAR * ALIKE * len(rows))  # so that "none at all" does not become an endless factor
        times = (drawn[0] / drawn[2]) / np.maximum(drawn[1] / drawn[2], floor)
        a, b = float(np.mean(mine)), float(np.mean(theirs))
        low, high = np.quantile(times, (0.025, 0.975))
        return Verdict(len(rows), a, b, a / max(b, floor), float(low), float(high))

    def _share(self, i: int, theme: set[int]) -> float:
        return sum(r in theme for r in self.near[i]) / len(self.near[i])


def verdicts(shop: rank.Shop, both: dict[int, list[str]], one: dict[int, list[str]], names: list[str]) -> dict[str, tuple[Verdict, Verdict]]:
    """Tag -> (songs where both models name it, songs where only one does)."""
    around = Neighbours(shop, set(both))
    out = {}
    for t in names:
        sure, weak = {r for r in both if t in both[r]}, {r for r in one if t in one[r]}
        out[t] = around.judge(sure, weak), around.judge(weak, sure)
    return out


def chance(shop: rank.Shop, both: dict[int, list[str]], names: list[str], times: int = 5) -> list[int]:
    """[how many invented moods passed, how many there were]. Each real mood gives its number of songs, languages, decades
    and fame to an invented one, whose songs are drawn from the look-alikes. The test should let hardly any of them pass."""
    around = Neighbours(shop, set(both))
    rng = np.random.default_rng(2)
    passed = judged = 0
    for t in names:
        real = {r for r in both if t in both[r]} & around.near.keys()
        if len(real) < LEAST:
            continue
        for _ in range(times):
            fake: set[int] = set()
            for i in sorted(real):
                pool = [j for j in around.alike[around._box(i)] if j not in real and j not in fake]
                pool = sorted(pool, key=lambda j: (abs(j - i), j))[:ALIKE]
                if pool:
                    fake.add(int(rng.choice(pool)))
            verdict = around.judge(fake, real)
            judged += verdict.songs >= LEAST
            passed += verdict.passed
    return [passed, judged]


SHEET = 60


def sheet(shop: rank.Shop, places, kept: dict[int, list[str]]) -> str:
    """The best-known songs of each language in turn, for the owner to look at."""
    by: dict[str, list[int]] = defaultdict(list)
    for r in sorted(kept):
        by[shop.songs[r].language].append(r)
    order = sorted(by, key=lambda c: (-len(by[c]), c))
    rows: list[int] = []
    while len(rows) < min(SHEET, sum(map(len, by.values()))):
        rows += [by[c].pop(0) for c in order if by[c]][: SHEET - len(rows)]
    from nextsong.language import NAMES

    out = ["# Moods of 60 well-known songs, for you to check", "", "Two computers agreed on these moods. Write next to each: right, wrong, or don't know.", ""]
    out += ["| Song | Film or album | Singers | Language | Moods | Right? |", "|---|---|---|---|---|---|"]
    for r in sorted(rows, key=lambda r: (order.index(shop.songs[r].language), r)):
        s = shop.songs[r]
        cells = [s.title, places.films[s.film] if s.film >= 0 else "", ", ".join(places.singers[k] for k in s.singers[:3]), NAMES[s.language], ", ".join(kept[r]), ""]
        out.append("| " + " | ".join(str(c).replace("|", "/") for c in cells) + " |")
    return "\n".join(out) + "\n"
