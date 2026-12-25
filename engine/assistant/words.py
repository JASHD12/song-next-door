"""Word search: BM25 over title, film, names, language and moods, in one spelling for Hindi, Hinglish and English.

Each fact has a weight, as in BM25F: a word in the title counts more than one in the moods. Beside each word stands its
frame of consonants ("~ksry" for "kesariya"), which counts less and catches vowels written another way. A word of the wish
that means a mood also looks for the mood's tag, so "udaas" finds what is marked "sad".
"""

from __future__ import annotations

import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass

import numpy as np

from nextsong.search import bones, fold

from .texts import Doc
from .wish import EMPTY, Wish


@dataclass(frozen=True)
class Weights:
    title: float = 3.0
    film: float = 2.0
    names: float = 2.0
    facts: float = 1.0  # language and decade
    moods: float = 1.0
    known: float = 0.5  # words that the reader took for a language, a year or a mood. They can still stand in a title
    frame: float = 0.4  # the frame of consonants, against the word itself
    k: float = 1.2
    b: float = 0.5


def terms(text: str) -> list[str]:
    return [f for w in re.findall(r"[^\s,.!?;:()\"\[\]/&-]+", text) if (f := fold(w))]


def _frame(term: str) -> str:
    f = bones(term)
    return "~" + f if len(f) >= 3 and not term.isdigit() else ""


class Words:
    def __init__(self, docs: list[Doc], w: Weights | None = None) -> None:
        w = w or Weights()
        self.w, self.size = w, len(docs)
        found: dict[str, dict[int, float]] = defaultdict(dict)
        length = np.zeros(len(docs))
        for i, d in enumerate(docs):
            count: Counter = Counter()
            for some, weight in ((terms(d.title), w.title), (terms(d.film), w.film), (terms(" ".join(d.singers + d.music)), w.names)):
                for t in some:
                    count[t] += weight
                    if f := _frame(t):
                        count[f] += weight * w.frame
            length[i] = sum(count.values())  # only of words. What is marked "#" is there or not, whatever else is written
            count[f"#{d.language}"] += w.facts * bool(d.language)
            count[f"#{d.year // 10 * 10}"] += w.facts * bool(d.year)
            for m in d.moods:
                count[f"#{m}"] += w.moods
            for t, n in count.items():
                if n > 0:
                    found[t][i] = n
        norm = 1 - w.b + w.b * length / max(length.mean(), 1e-9)
        self.lists = {}
        for t, some in found.items():
            at, n = np.fromiter(some, np.int64), np.fromiter(some.values(), float)
            rare = math.log(1 + (self.size - len(at) + 0.5) / (len(at) + 0.5))
            self.lists[t] = at, rare * n * (w.k + 1) / (n + w.k * (1 if t[0] == "#" else norm[at]))

    def scores(self, typed: str, wish: Wish, language: str = "") -> np.ndarray:
        """typed: the wish as written. wish: what wish.py read out of it. language: the English name of wish.language."""
        asked = [t for t in terms(typed) if t not in EMPTY]
        rest = {t for w in wish.rest for t in terms(w)}
        some = [*asked, *(f for t in asked if (f := _frame(t))), *(f"#{m}" for m in wish.moods)]
        light = {x for t in asked if t not in rest for x in (t, _frame(t))} if not wish.empty else set()
        some += [f"#{language}"] if language else []
        some += [f"#{y}" for y in range(wish.since // 10 * 10, wish.until + 1, 10)] if wish.since else []
        out = np.zeros(self.size)
        for t in dict.fromkeys(some):
            if t in self.lists:
                at, points = self.lists[t]
                out[at] += points * (self.w.known if t in light else 1)
        return out


def best(scores: np.ndarray, most: int) -> list[int]:
    """The highest scores first; equal ones by row, which is by how well known a song is. Zero is not found."""
    order = np.lexsort((np.arange(len(scores)), -scores))[:most]
    return [int(i) for i in order if scores[i] > 0]


def joined(lists: list[tuple[list[int], float]], k: int, most: int) -> list[int]:
    """Reciprocal rank fusion: a song gets weight / (k + place) from each list it stands in."""
    total: dict[int, float] = defaultdict(float)
    for some, weight in lists:
        if weight <= 0:
            continue
        for place, row in enumerate(some, 1):
            total[row] += weight / (k + place)
    return sorted(total, key=lambda r: (-total[r], r))[:most]
