"""Which songs are played around which. Everything here is plain counting, so every number can be checked by hand."""

from __future__ import annotations

import itertools
import os
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

import numpy as np
from scipy import sparse


@dataclass(frozen=True)
class Plays:
    """All plays, sorted by listener and time. The same song twice in a row is already one play."""

    listener: np.ndarray  # int, 0..
    visit: np.ndarray  # int, a new number after every gap of more than 30 minutes
    song: np.ndarray  # int, 0..songs-1
    month: np.ndarray  # year * 12 + month - 1, of the start of the visit
    film: np.ndarray  # int, the album the play came from
    songs: int

    def where(self, keep: np.ndarray) -> Plays:
        return Plays(self.listener[keep], self.visit[keep], self.song[keep], self.month[keep], self.film[keep], self.songs)


@dataclass(frozen=True)
class Settings:
    window: int = 5  # songs up to this many places apart make a pair
    back: float = 0.5  # weight of "b came before a" against "b came after a"
    cap: float = 2.0  # the most one listener can add to one pair
    least: int = 1  # different listeners a pair needs
    damp: float = 5.0  # added to the listener counts, so rare songs do not win by luck
    power: float = 0.5  # how strongly popular songs are held back
    fade: float = 0.7  # weight of each older song of the visit
    memory: int = 5  # songs of the visit that count
    half_life: float = 0.0  # months after which a play counts half; 0 = old and new plays count the same


def _pairs_of_some(plays: Plays, s: Settings, a: int, b: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Rows a to b, which hold whole listeners: (pair key, weight, different listeners)."""
    size, keys, weights = plays.songs, [], []
    visit, song = plays.visit[a:b], plays.song[a:b]
    who = (plays.listener[a:b] - plays.listener[a]) * size * size
    age = (plays.month.max() - plays.month[a:b]) / s.half_life if s.half_life else np.zeros(b - a)
    fresh = (0.5**age).astype(np.float32)
    for d in range(1, s.window + 1):
        ok = (visit[:-d] == visit[d:]) & (song[:-d] != song[d:])
        x, y, w, f = song[:-d][ok], song[d:][ok], who[:-d][ok], fresh[:-d][ok] / d
        keys += [w + x * size + y, w + y * size + x]
        weights += [f, f * np.float32(s.back)]
    key, weight = np.concatenate(keys), np.concatenate(weights)
    if not len(key):
        return key, weight, weight
    order = np.argsort(key)
    key, weight = key[order], weight[order]
    first = np.flatnonzero(np.r_[True, key[1:] != key[:-1]])
    one = np.minimum(np.add.reduceat(weight, first), s.cap)
    pair, back = np.unique(key[first] % (size * size), return_inverse=True)
    return pair, np.bincount(back, weights=one).astype(np.float32), np.bincount(back).astype(np.float32)


def pairs(plays: Plays, s: Settings) -> tuple[sparse.csr_array, sparse.csr_array]:
    """(weight w[a, b], number of different listeners behind it)."""
    # Whole listeners, about 300,000 plays at a time, on all processor cores.
    starts = np.flatnonzero(np.r_[True, plays.listener[1:] != plays.listener[:-1]])
    cuts = starts[np.r_[True, np.diff(starts // 300_000) > 0]].tolist() + [len(plays.song)]
    with ThreadPoolExecutor(os.cpu_count()) as team:
        found = list(team.map(lambda ab: _pairs_of_some(plays, s, *ab), itertools.pairwise(cuts)))
    pair, weight, count = (np.concatenate(x) for x in zip(*found, strict=True))
    size = plays.songs
    where, shape = (pair // size, pair % size), (size, size)
    w = sparse.coo_array((weight, where), shape=shape).tocsr()
    n = sparse.coo_array((count, where), shape=shape).tocsr()
    w.sum_duplicates()
    n.sum_duplicates()
    if s.least > 1:
        w.data[n.data < s.least] = 0
        w.eliminate_zeros()
    return w, n


def listeners_per_song(plays: Plays, since: int | None = None) -> np.ndarray:
    keep = np.ones(len(plays.song), bool) if since is None else plays.month >= since
    both = np.unique(plays.listener[keep].astype(np.int64) * plays.songs + plays.song[keep])
    return np.bincount(both % plays.songs, minlength=plays.songs).astype(np.float32)


def normal(w: sparse.csr_array, n: np.ndarray, s: Settings) -> sparse.csr_array:
    """w(a,b) / ((n_a + damp)^power * (n_b + damp)^power)."""
    scale = (n + s.damp) ** -s.power
    return sparse.csr_array(sparse.diags_array(scale) @ w @ sparse.diags_array(scale))


def visit_weights(visits: list[list[int]], songs: int, s: Settings) -> sparse.csr_array:
    """One row per visit: its last songs, newest first, weighted 1, fade, fade^2 ..."""
    row, col, val = [], [], []
    for i, visit in enumerate(visits):
        for k, song in enumerate(reversed(visit[-s.memory :])):
            row.append(i)
            col.append(song)
            val.append(s.fade**k)
    return sparse.csr_array((np.array(val, np.float32), (row, col)), shape=(len(visits), songs))
