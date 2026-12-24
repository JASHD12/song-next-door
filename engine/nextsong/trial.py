"""The test: guess the song a person really played next. Strangers are people the method never learned from."""

from __future__ import annotations

import itertools
from dataclasses import dataclass

import numpy as np
from scipy import sparse

from .score import Plays


@dataclass(frozen=True)
class Guesses:
    visits: list[list[int]]  # the songs before the hidden one, oldest first
    answer: np.ndarray
    listener: np.ndarray
    same_film: np.ndarray  # was the hidden song from the same album as the one before it


def groups(listeners: int, seed: int = 2026) -> np.ndarray:
    """1 = one listener in five: strangers for the final test, never used for anything else. 0 = everyone else."""
    return (np.random.default_rng(seed).random(listeners) < 0.20).astype(np.int64)


def make_guesses(plays: Plays, start: int, end: int, most: int = 60, least: int = 5, seed: int = 7, fits: np.ndarray | None = None) -> Guesses:
    """Every moment where a song followed another in one visit, if that song had not come up in the visit before.
    fits: for each play, if it may be the hidden one."""
    rng = np.random.default_rng(seed)
    cut = np.flatnonzero(np.r_[True, plays.visit[1:] != plays.visit[:-1], True])
    found: dict[int, list[tuple[int, int]]] = {}
    for a, b in itertools.pairwise(cut):
        if b - a < 2 or not start <= plays.month[a] < end:
            continue
        seen = {int(plays.song[a])}
        for i in range(a + 1, b):
            song = int(plays.song[i])
            if song not in seen:
                seen.add(song)
                if fits is not None and not fits[i]:
                    continue
                found.setdefault(int(plays.listener[a]), []).append((a, i))
    visits, answer, listener, same = [], [], [], []
    for who, moments in found.items():
        if len(moments) < least:
            continue
        chosen = moments if len(moments) <= most else [moments[j] for j in rng.choice(len(moments), most, replace=False)]
        for a, i in chosen:
            visits.append([int(x) for x in plays.song[a:i]])
            answer.append(int(plays.song[i]))
            listener.append(who)
            same.append(bool(plays.film[i] == plays.film[i - 1] and plays.film[i] >= 0))
    return Guesses(visits, np.array(answer), np.array(listener), np.array(same, bool))


def best(scores: sparse.csr_array, visits: list[list[int]], k: int) -> np.ndarray:
    """The k best songs per row that did not come up in the visit. -1 where there are fewer."""
    out = np.full((len(visits), k), -1, np.int64)
    ptr, idx, val = scores.indptr, scores.indices, scores.data
    for r, visit in enumerate(visits):
        cols, v = idx[ptr[r] : ptr[r + 1]], val[ptr[r] : ptr[r + 1]]
        keep = ~np.isin(cols, visit)
        cols, v = cols[keep], v[keep]
        if len(cols) > k:
            part = np.argpartition(-v, k - 1)[:k]
            cols, v = cols[part], v[part]
        top = cols[np.lexsort((cols, -v))]
        out[r, : len(top)] = top
    return out


def fill(lists: np.ndarray, visits: list[list[int]], spare) -> np.ndarray:
    """Fills the empty places of each row from spare(row), an ordered list of songs."""
    k = lists.shape[1]
    for r in np.flatnonzero((lists < 0).any(axis=1)):
        have = [x for x in lists[r] if x >= 0]
        taken = set(have) | set(visits[r])
        for song in spare(r):
            if len(have) >= k:
                break
            if song not in taken:
                have.append(song)
                taken.add(song)
        lists[r, : len(have)] = have
    return lists


@dataclass(frozen=True)
class Result:
    name: str
    hit: np.ndarray  # per guess: was the hidden song among the ten
    place: np.ndarray  # per guess: 1/position, or 0


def judge(name: str, lists: np.ndarray, g: Guesses) -> Result:
    right = lists == g.answer[:, None]
    hit = right.any(axis=1)
    return Result(name, hit, np.where(hit, 1.0 / (right.argmax(axis=1) + 1), 0.0))


def per_listener(value: np.ndarray, g: Guesses, keep: np.ndarray | None = None, least: int = 3) -> tuple[np.ndarray, np.ndarray]:
    """Average for each listener, so that heavy listeners do not count more."""
    keep = np.ones(len(value), bool) if keep is None else keep
    who, back = np.unique(g.listener[keep], return_inverse=True)
    total = np.bincount(back, minlength=len(who))
    mean = np.bincount(back, weights=value[keep], minlength=len(who)) / np.maximum(total, 1)
    enough = total >= least
    return who[enough], mean[enough]


def spread(values: np.ndarray, rounds: int = 2000, seed: int = 1) -> tuple[float, float, float]:
    """(average, low, high): the 95% range when listeners are drawn again and again."""
    rng = np.random.default_rng(seed)
    draws = values[rng.integers(0, len(values), (rounds, len(values)))].mean(axis=1)
    return float(values.mean()), float(np.quantile(draws, 0.025)), float(np.quantile(draws, 0.975))


def compare(a: Result, b: Result, g: Guesses, keep: np.ndarray | None = None) -> tuple[float, float, float]:
    """How much better a is than b, per listener, with its 95% range."""
    return spread(per_listener(a.hit.astype(float) - b.hit.astype(float), g, keep)[1])


def line(r: Result, g: Guesses) -> str:
    all_, low, high = spread(per_listener(r.hit.astype(float), g)[1])
    change = per_listener(r.hit.astype(float), g, ~g.same_film)[1].mean()
    place = per_listener(r.place, g)[1].mean()
    return f"{r.name:34s} {all_:6.1%} ({low:.1%} to {high:.1%}) | album changes {change:6.1%} | average 1/place {place:.3f}"
