"""Which search finds more? Filters, words, meaning, words and meaning joined, all three joined, and that with a reranker.

The wishes are in cases.py. Settings are chosen on one half, the numbers come from the other half.
"""

from __future__ import annotations

import itertools
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass, replace

import numpy as np

from nextsong import rank
from nextsong.language import NAMES
from nextsong.rank import Shop

from . import vectors
from .cases import Case
from .moods import Neighbours
from .texts import FOREIGN, Doc
from .wish import Reader, Wish
from .words import Weights, Words, best, joined

FIRST = 100  # songs that each search hands on
DEEP = 30  # songs that the reranker reads
SHOWN = 10


@dataclass(frozen=True)
class Settings:
    k: int = 60
    meaning: float = 1.0  # weight of the vectors, words have 1
    filters: float = 1.0
    beside: float = 1.0  # what is left of that weight if the wish has words that the filters do not know, perhaps a title
    strict: bool = True  # language and years of the wish are kept to
    reranker: float = 1.0  # weight of the reranker's order beside the joined one


def fits(shop: Shop, wish: Wish) -> np.ndarray:
    """Songs that the website's own facts allow. An unknown year does not fit a wish for years."""
    out = np.ones(shop.shipped, bool)
    for i in range(shop.shipped):
        s = shop.songs[i]
        out[i] = (
            (not wish.language or s.language == wish.language)
            and (not wish.until or (s.year and wish.since <= s.year <= wish.until))
            and not (wish.no_remix and "remix" in s.title.lower())
        )
    return out


class Bench:
    def __init__(self, shop: Shop, docs: list[Doc], moods: dict[int, list[str]], reader: Reader, some: list[Case], weights: Weights | None = None) -> None:
        self.shop, self.docs, self.moods, self.cases = shop, docs, moods, some
        self.wishes = [reader.read(c.typed) for c in some]
        self.fits = [fits(shop, w) for w in self.wishes]
        self.weigh(weights or Weights())
        self.near = Neighbours(shop, set(range(shop.shipped))).near
        self.with_mood: dict[str, set[int]] = defaultdict(set)
        for row, some_ in moods.items():
            for m in some_:
                self.with_mood[m].add(row)

    def weigh(self, weights: Weights) -> None:
        words = Words(self.docs, weights)
        self.words = []
        for c, w in zip(self.cases, self.wishes, strict=True):
            name = FOREIGN if w.language == rank.WORLD else NAMES.get(w.language, "")
            self.words.append(words.scores(c.typed, w, name))

    # The searches. Each gives rows, best first

    def filters(self, i: int, moods: bool = True) -> list[int]:
        w = self.wishes[i]
        if w.empty:
            return []
        rows = np.flatnonzero(self.fits[i])
        songs = self.shop.songs
        if w.singers or w.films:
            by, of = ([r for r in rows if w.singers & {*songs[r].singers}], [r for r in rows if songs[r].film in w.films])
            both = [r for r in by if r in set(of)]
            rows = both or sorted({*by, *of})  # one name can be a singer and a film
        return [int(r) for r in rows if not moods or all(m in self.moods.get(int(r), ()) for m in w.moods)][:FIRST]

    def by_words(self, i: int, strict: bool = False) -> list[int]:
        return best(self.words[i] * self.fits[i] if strict else self.words[i], FIRST)

    def by_meaning(self, i: int, close: np.ndarray, strict: bool = False) -> list[int]:
        found = close[i] - close[i].min() + 1e-6
        return best(found * self.fits[i] if strict else found, FIRST)

    def lists(self, i: int, close: np.ndarray, s: Settings) -> list[list[int]]:
        return [self.by_words(i, s.strict), self.by_meaning(i, close, s.strict), self.filters(i)]

    def weight(self, i: int, s: Settings) -> float:
        return s.filters * (s.beside if self.wishes[i].more else 1)

    def all_joined(self, i: int, close: np.ndarray, s: Settings) -> list[int]:
        words, meaning, filters = self.lists(i, close, s)
        return joined([(words, 1.0), (meaning, s.meaning), (filters, self.weight(i, s))], s.k, FIRST)

    # The marks

    def mark(self, i: int, found: list[int]) -> float:
        """title: is it among five? facts: share of right ones among ten, or of all that there are. mood: see cases.py."""
        c = self.cases[i]
        if c.kind == "title":
            return float(bool(c.right & set(found[:5])))
        ten = found[:SHOWN]
        if c.kind == "facts":
            return len(c.right & set(ten)) / min(SHOWN, len(c.right))
        # A song that nobody plays near others can't be judged. It is left out if it has the right language and decade
        some = [self.around(r, c.mood) if r in c.right else 0.0 for r in ten if r not in c.right or r in self.near]
        return float(np.mean(some)) if some else 0.0

    def around(self, row: int, mood: str) -> float:
        """Share of the songs played around this one that carry the mood."""
        return sum(r in self.with_mood[mood] for r in self.near[row]) / len(self.near[row])

    def marks(self, search: Callable[[int], list[int]], at: list[int]) -> np.ndarray:
        return np.array([self.mark(i, search(i)) for i in at])

    def at(self, half: str, kind: str = "", way: str = "") -> list[int]:
        return [i for i, c in enumerate(self.cases) if c.half == half and kind in ("", c.kind) and way in ("", c.way)]


KINDS = ("title", "facts", "mood")


def total(bench: Bench, search: Callable[[int], list[int]], half: str = "tune") -> float:
    """One number for choosing: each kind counts the same."""
    return float(np.mean([bench.marks(search, bench.at(half, k)).mean() for k in KINDS]))


WEIGHTS = [
    Weights(title=t, names=n, moods=m, facts=a, known=x, frame=f)
    for t, n, m, a, x, f in itertools.product((2.0, 4.0), (1.0, 2.0), (1.0, 3.0), (1.0, 3.0), (0.0, 0.3, 1.0), (0.2, 0.5))
]
SETTINGS = [
    Settings(k, meaning, filters, beside, strict)
    for k, meaning, filters, beside, strict in itertools.product((10, 60), (0.5, 1.0, 2.0), (0.5, 1.0, 2.0, 4.0), (0.0, 0.3, 1.0), (True, False))
]


def choose_weights(bench: Bench) -> Weights:
    def points(w: Weights) -> float:
        bench.weigh(w)
        return total(bench, bench.by_words)

    found = max(WEIGHTS, key=points)
    bench.weigh(found)
    return found


def choose_settings(bench: Bench, close: np.ndarray, some: list[Settings] = SETTINGS) -> Settings:
    kept: dict[tuple[int, bool], list[list[int]]] = {}

    def search(i: int, s: Settings) -> list[int]:  # the same as all_joined, but each list is made only once
        if (i, s.strict) not in kept:
            kept[i, s.strict] = bench.lists(i, close, s)
        words, meaning, filters = kept[i, s.strict]
        return joined([(words, 1.0), (meaning, s.meaning), (filters, bench.weight(i, s))], s.k, FIRST)

    return max(some, key=lambda s: total(bench, lambda i: search(i, s)))


def pairs(bench: Bench, close: np.ndarray, s: Settings) -> list[tuple[int, int]]:
    """(wish, row) that the reranker has to read."""
    return [(i, r) for i in range(len(bench.cases)) for r in bench.all_joined(i, close, s)[:DEEP]]


def reranked(bench: Bench, close: np.ndarray, s: Settings, points: dict[tuple[int, int], float]) -> Callable[[int], list[int]]:
    def search(i: int) -> list[int]:
        found = bench.all_joined(i, close, s)
        head = found[:DEEP]
        order = sorted(head, key=lambda r: (-points[i, r], r))
        return joined([(order, s.reranker), (head, 1.0)], s.k, DEEP) + found[DEEP:] if s.reranker < 100 else order + found[DEEP:]

    return search


def choose_reranker(bench: Bench, close: np.ndarray, s: Settings, points: dict) -> Settings:
    return max((replace(s, reranker=x) for x in (0.5, 1.0, 2.0, 100.0)), key=lambda x: total(bench, reranked(bench, close, x, points)))


def spread(marks: np.ndarray, base: np.ndarray | None = None) -> tuple[float, float, float]:
    """Average with its 95% range, or the average lead over base, from drawing the wishes again and again."""
    x = marks if base is None else marks - base
    drawn = x[np.random.default_rng(1).integers(0, len(x), (4000, len(x)))].mean(axis=1)
    return float(x.mean()), *map(float, np.quantile(drawn, (0.025, 0.975)))


def table(bench: Bench, searches: dict[str, Callable[[int], list[int]]], base: str) -> dict:
    """name -> kind -> average and range on the check half, the lead over base, and the average for each way of writing."""
    marks = {(n, k): bench.marks(s, bench.at("check", k)) for n, s in searches.items() for k in KINDS}
    out: dict = defaultdict(dict)
    for (name, kind), got in marks.items():
        at = bench.at("check", kind)
        ways = {w: float(np.mean([m for m, i in zip(got, at, strict=True) if bench.cases[i].way == w])) for w in ("en", "hinglish", "hi")}
        out[name][kind] = {"mean": spread(got), "lead": spread(got, marks[base, kind]), "ways": ways, "wishes": len(at)}
    return dict(out)


TWO = 9  # 1 bit first, then 8 bits: see vectors.two_steps


def sizes(songs: np.ndarray, wishes: np.ndarray, forms: list[tuple[int, int]]) -> dict[tuple[int, int], np.ndarray]:
    """(numbers, bits) -> closeness of every wish to every song. 32 bits: as they are."""
    out = {}
    for size, bits in forms:
        v, q = vectors.shortened(songs, size), vectors.shortened(wishes, size)
        if bits == 32:
            out[size, bits] = q @ v.T
        elif bits == TWO:
            small, whole = vectors.packed(v, 1), vectors.packed(v, 8)
            out[size, bits] = np.stack([vectors.two_steps(small, whole, size, x) for x in q])
        else:
            p = vectors.packed(v, bits)
            out[size, bits] = np.stack([vectors.closeness(p, bits, size, x) for x in q])
    return out


def same_ten(a: np.ndarray, b: np.ndarray) -> float:
    """How many of the ten nearest songs stay the same."""
    return float(np.mean([len(set(best(x - x.min() + 1e-6, SHOWN)) & set(best(y - y.min() + 1e-6, SHOWN))) / SHOWN for x, y in zip(a, b, strict=True)]))
