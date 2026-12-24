"""One learned judgement of all signals: which song follows a song that has plays of its own.

engine.py adds plays and clues with fixed parts. Here a choice model as in learned.py weighs everything we know about a pair of
songs a, b: how often they are played together and directly after each other, by how many listeners, what the engine and the
second models of sessions.py say, and the facts of the songs.

No pair may help to judge itself: all signals come from one half of the listeners, the right answers from the other half, and
then the halves swap.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
from scipy import sparse

from .learned import Learn, Weights, World, _shares, fit
from .rivals import cut
from .score import Plays, Settings, pairs

DIRECT = Settings(window=1, back=0.0)
SIGNALS = (
    *("chance", "together", "directly after", "listeners", "never together"),
    *("same film", "same main singer", "shared singers", "shared composers", "same language", "language goes with it"),
    *("years apart (3)", "years apart (10)", "year not known", "how well known", "played more lately", "lately, after a new song", "new after new"),
    *("film, few plays", "main singer, few plays"),
)
LOW = 1e-5


@dataclass(frozen=True)
class Judging:
    songs: int = 6000  # songs to learn from, spread evenly from the best to the least known
    most: int = 250  # candidates of each signal
    enough: float = 20.0
    ridge: float = 1.0
    ahead: float = 0.5  # weight of "b came before a" in the right answers
    window: int = 5


def _at(matrix: sparse.csr_array, a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.asarray(matrix[a, b]).ravel()


class Signals:
    """All signals from some listeners. chance: the engine's own chance(b | a). others: name -> what a second model says."""

    def __init__(self, world: World, plays: Plays, chance: sparse.csr_array, others: dict[str, sparse.csr_array], how: Judging) -> None:
        self.world, self.how, at = world, how, world.at
        self.chance, self.others = cut(chance, how.most), others
        self.together = _shares(world.follows, 40.0)
        direct, count = pairs(plays, DIRECT)
        self.direct = _shares(sparse.csr_array(direct)[at][:, at].tocsr(), 20.0)
        self.count = sparse.csr_array(count)[at][:, at].tocsr().astype(np.float32)
        self.count = sparse.csr_array(self.count + self.count.T)
        self.names = (*SIGNALS, *others)

    def ask(self, songs: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """(which song, candidate, signals), the pairs of one song together. songs: rows of the site."""
        w = self.world
        some = sum((sparse.csr_array(m[songs] > 0).astype(np.float32) for m in self.others.values()), sparse.csr_array(self.chance[songs] > 0).astype(np.float32))
        some = sparse.csr_array(some)
        some.sort_indices()
        k, b = np.repeat(np.arange(len(songs)), np.diff(some.indptr)), some.indices.astype(np.int64)
        keep = songs[k] != b
        k, b = k[keep], b[keep]
        a = songs[k]
        sa, sb = w.at[a], w.at[b]
        ya, yb = w.year[sa], w.year[sb]
        known, apart = (ya > 0) & (yb > 0), np.abs(ya - yb)
        la, lb = w.language[sa], w.language[sb]
        film, main = (w.film[sa] == w.film[sb]) & (w.film[sa] >= 0), (w.main[sa] == w.main[sb]) & (w.main[sa] >= 0)
        few = 40.0 / (40.0 + w.evidence[a])
        together = _at(self.together, a, b)
        columns = {
            "chance": np.log(LOW + _at(self.chance, a, b)),
            "together": np.log(LOW + together),
            "directly after": np.log(LOW * 10 + _at(self.direct, a, b)),
            "listeners": np.log1p(_at(self.count, a, b)),
            "never together": together == 0,
            "same film": film,
            "same main singer": main,
            "shared singers": np.minimum(_at(w.both_singers, a, b), 3),
            "shared composers": np.minimum(_at(w.both_music, a, b), 1),
            "same language": la == lb,
            "language goes with it": np.where(la == lb, 0, w.talk[la, lb]),
            "years apart (3)": np.where(known, np.exp(-apart / 3.0), 0),
            "years apart (10)": np.where(known, np.exp(-apart / 10.0), 0),
            "year not known": (ya > 0) & (yb == 0),
            "how well known": np.log(w.pop[b]),
            "played more lately": w.lately[b],
            "lately, after a new song": np.where(ya >= w.new, w.lately[b], 0),
            "new after new": (ya >= w.new) & (yb >= w.new),
            "film, few plays": film * few,
            "main singer, few plays": main * few,
        } | {name: np.log(LOW + _at(m, a, b)) for name, m in self.others.items()}
        x = np.empty((len(k), len(self.names)), np.float32)
        for j, name in enumerate(self.names):
            x[:, j] = columns[name]
        return k, b, x


Make = Callable[[Plays], Signals]


def lessons(plays: Plays, make: Make, how: Judging) -> tuple[tuple[str, ...], tuple[np.ndarray, ...]]:
    """(names of the signals, (signals, right answers, song, worth))."""
    half = np.random.default_rng(3).random(int(plays.listener.max()) + 1) < 0.5
    parts, names, songs = [], (), 0
    for mine in (half, ~half):
        s = make(plays.where(mine[plays.listener]))
        names, at = s.names, s.world.at
        truth = sparse.csr_array(pairs(plays.where(~mine[plays.listener]), Settings(window=how.window, back=how.ahead))[0])[at][:, at].tocsr()
        said = np.asarray(truth.sum(axis=1)).ravel()
        fit_for = np.flatnonzero(said >= 1)
        chosen = fit_for[np.unique(np.linspace(0, len(fit_for) - 1, min(how.songs, len(fit_for))).astype(np.int64))]
        k, b, x = s.ask(chosen)
        right = _at(truth, chosen[k], b)
        total = np.bincount(k, weights=right, minlength=len(chosen))[k]
        use = total > 0
        parts.append((x[use], right[use] / total[use], songs + k[use], np.minimum(total[use], how.enough) / how.enough))
        songs += len(chosen)
    return names, tuple(np.concatenate(p) for p in zip(*parts, strict=True))


def learn(names: tuple[str, ...], some: tuple[np.ndarray, ...], how: Judging, use: tuple[str, ...] | None = None) -> tuple[tuple[str, ...], np.ndarray]:
    use = use or names
    x, right, song, worth = some
    return use, fit(x[:, [names.index(n) for n in use]], right, song, worth, how.ridge)


def judged(s: Signals, model: tuple[tuple[str, ...], np.ndarray], keep: int = 300) -> sparse.csr_array:
    """The learned chance(b | a) among the songs of the site."""
    use, value = model
    n, parts = s.world.n, []
    for start in range(0, n, 1000):
        songs = np.arange(start, min(start + 1000, n))
        k, b, x = s.ask(songs)
        p = Weights((), value).soft(k, x[:, [s.names.index(u) for u in use]])
        parts.append(cut(sparse.csr_array((p.astype(np.float32), (k, b)), shape=(len(songs), n)), keep))
    return sparse.csr_array(sparse.vstack(parts))


def world_of(facts: list[dict], plays: Plays, at: np.ndarray, language: np.ndarray, until: int) -> World:
    w = World(facts, plays, at, language, until, Learn())
    w.both_singers, w.both_music = (sparse.csr_array(w.mine @ m) for m in (w.singers, w.music))
    return w
