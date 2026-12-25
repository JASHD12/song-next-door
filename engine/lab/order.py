"""The best order for the songs of a playlist: songs that belong together near each other, and no singer twice in a row.

Real listeners say what belongs together (order_learn.py). For two songs a and b of a list, chance(b | a) is the learned
chance that b is the one that they play right after a. pull(a, b) = chance(b | a) + chance(a | b). An order costs

    sum over all pairs of  pull(a, b) * places between them   +   sum over neighbours of  smooth * price of the step

So it is the order in which the next song is expected to be nearest, made smooth in language, years and sound. A step to a
song with the same singer costs BAN, more than everything else together, so it is only taken if there is no other way.
The first song stays the first: it is the one that the visitor chose. The search itself is order.ts, for the browser.
"""

from __future__ import annotations

import json
import subprocess
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from scipy import sparse

BAN = 100_000_000
MOST_SONGS = 30  # MOST in order.ts
UNIT = 1000  # a chance of 1 is written as 1000
YEARS = (2, 5, 10, 20)  # up to 1 year apart, 2 to 4, 5 to 9, 10 to 19, more
TEMPO = (4, 10, 20)  # percent between the tempos, where double and half count as the same
PLACES = (2, 5, 12, 30, 60, 100)  # one stands among the first 2, 5, ... next songs of the other
# Each question has a table with one price for each answer. The last answer is always "unknown" or "in no list".
TABLES = {"years": 6, "language": 3, "film": 2, "tempo": 5, "key": 3, "lists": 7, "singer": 2}
SMOOTH = ("years", "language", "tempo", "key")  # what a visitor notices from one song to the next
RUN = Path(__file__).with_name("order_run.ts")
Prices = dict[str, tuple[float, ...]]


def keys_fit(a: int, b: int) -> int:
    """0: the same key, a neighbour in the circle of fifths, or major and minor of the same notes. 1: not. 2: unknown.
    Keys: 0 to 11 is major from C upwards, 12 to 23 minor from C upwards, -1 unknown."""
    if a < 0 or b < 0:
        return 2
    fifths = [(k * 7) % 12 if k < 12 else ((k - 12 + 3) * 7) % 12 for k in (a, b)]  # minor sits where its major is
    apart = abs(fifths[0] - fifths[1])
    apart = min(apart, 12 - apart)
    return 0 if apart == 0 or (apart == 1 and (a < 12) == (b < 12)) else 1


FITS = np.array([[keys_fit(a, b) for b in range(-1, 24)] for a in range(-1, 24)])


def tempo_apart(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """Percent between two tempos. Double and half feel alike, and programs often take one for the other."""
    turns = np.abs(np.log2(a / b))
    return 100 * 2 ** np.abs(turns - np.round(turns)) - 100


@dataclass
class Facts:
    """What we know about the songs, as columns. One row per song."""

    language: np.ndarray  # -1: unknown
    year: np.ndarray  # 0: unknown
    singers: sparse.csr_array  # song x voice, without composers and writers
    film: np.ndarray  # -1: none
    tempo: np.ndarray  # beats in a minute, 0: unknown
    key: np.ndarray  # -1: unknown
    place: sparse.csr_array | None = None  # song x song: 1 + place in the list of next songs, 0: not in the list

    def questions(self, a: np.ndarray, b: np.ndarray, names: Iterable[str]) -> dict[str, np.ndarray]:
        """For each step from a to b: the answer to each question."""
        out: dict[str, np.ndarray] = {}
        for name in names:
            if name == "years":
                known = (self.year[a] > 0) & (self.year[b] > 0)
                out[name] = np.where(known, np.searchsorted(YEARS, np.abs(self.year[a] - self.year[b]), side="right"), len(YEARS) + 1)
            elif name == "language":
                x, y = self.language[a], self.language[b]
                out[name] = np.where((x < 0) | (y < 0), 2, x != y)
            elif name == "film":
                out[name] = ((self.film[a] >= 0) & (self.film[a] == self.film[b])).astype(int)
            elif name == "tempo":
                known = (self.tempo[a] > 0) & (self.tempo[b] > 0)
                far = tempo_apart(np.where(known, self.tempo[a], 1), np.where(known, self.tempo[b], 1))
                out[name] = np.where(known, np.searchsorted(TEMPO, far, side="right"), len(TEMPO) + 1)
            elif name == "key":
                out[name] = FITS[self.key[a] + 1, self.key[b] + 1]
            elif name == "singer":
                out[name] = self.same_singer(a, b).astype(int)
            elif name == "lists":  # needs the lists of all songs
                out[name] = np.minimum(self._place(a, b), self._place(b, a))
            else:
                raise KeyError(name)
        return out

    def same_singer(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        out = np.zeros(len(a), bool)
        for i in range(0, len(a), 200_000):
            s = slice(i, i + 200_000)
            out[s] = np.asarray(self.singers[a[s]].multiply(self.singers[b[s]]).sum(axis=1)).ravel() > 0
        return out

    def _place(self, a: np.ndarray, b: np.ndarray) -> np.ndarray:
        if self.place is None:
            raise ValueError("no lists of next songs")
        found = np.asarray(self.place[a, b]).ravel()
        return np.where(found > 0, np.searchsorted(PLACES, found - 1, side="right"), len(PLACES))


def tables(facts: Facts, lists: list[list[int]], prices: Prices, smooth: float, front: float = 0.0, ban: int = BAN) -> Iterable[dict]:
    """step and pull for each list of songs, as order.ts wants them."""
    for i in range(0, len(lists), 300):
        some = [np.array(x) for x in lists[i : i + 300]]
        a = np.concatenate([np.repeat(x, len(x)) for x in some])
        b = np.concatenate([np.tile(x, len(x)) for x in some])
        asked = facts.questions(a, b, {*prices, "singer"})
        price, step = np.zeros(len(a)), np.zeros(len(a))
        for name, one in prices.items():
            found = np.array(one)[asked[name]]
            price += found
            if name in SMOOTH:
                step += found
        end = 0
        for x in some:
            n = len(x)
            part, end = slice(end, end + n * n), end + n * n
            chance = np.exp(-price[part].reshape(n, n))
            np.fill_diagonal(chance, 0)
            chance[:, 0] = 0  # nothing leads back to the first song
            chance /= chance.sum(axis=1, keepdims=True)
            both = chance + chance.T
            early = front * (1 - np.arange(1, n) / n)  # the list comes in today's order, best fit first
            both[0, 1:] += early
            both[1:, 0] += early
            pull = np.rint(UNIT * both).astype(int)
            steps = step[part].reshape(n, n)
            steps = np.rint(UNIT * smooth * (steps + steps.T) / 2).astype(int) + ban * asked["singer"][part].reshape(n, n)
            np.fill_diagonal(steps, 0)
            yield {"step": steps.tolist(), "pull": pull.tolist()}


def arrange(questions: Iterable[dict], timed: bool = False) -> list:
    """The new order of each list, as places in the old one. With `timed`: (milliseconds, order)."""
    text = "\n".join(json.dumps(q, separators=(",", ":")) for q in questions)
    run = subprocess.run(["node", "--disable-warning=ExperimentalWarning", str(RUN), *(["--time"] if timed else [])], input=text, capture_output=True, text=True, check=True)
    return [json.loads(line) for line in run.stdout.splitlines()]


def cost(order: list[int], step: list[list[int]], pull: list[list[int]]) -> int:
    n = len(order)
    return sum(step[order[i]][order[i + 1]] for i in range(n - 1)) + sum((j - i) * pull[order[i]][order[j]] for i in range(n) for j in range(i + 1, n))


@dataclass
class Way:
    """One way to order a list."""

    use: tuple[str, ...]  # the questions whose prices are learned
    smooth: float = 0.0  # weight of the prices between neighbours
    front: float = 0.0  # weight of today's order: the best fit to the first song comes early
    ban: int = BAN
    prices: Prices = field(default_factory=dict)
