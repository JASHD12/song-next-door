"""Which songs are played around which. Everything here is plain counting, so every number can be checked by hand."""

from __future__ import annotations

import itertools
import os
from collections.abc import Iterable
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
        if keep.all():
            return self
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


def _pairs_of_some(plays: Plays, s: Settings, of: np.ndarray | None, a: int, b: int) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Rows a to b, which hold whole listeners: (pair key, weight, different listeners)."""
    size, keys, weights = plays.songs, [], []
    visit, song = plays.visit[a:b], plays.song[a:b]
    who = (plays.listener[a:b] - plays.listener[a]) * size * size
    age = (plays.month.max() - plays.month[a:b]) / s.half_life if s.half_life else np.zeros(b - a)
    fresh = (0.5**age).astype(np.float32)
    for d in range(1, s.window + 1):
        ok = (visit[:-d] == visit[d:]) & (song[:-d] != song[d:])
        if of is not None:
            ok &= of[song[:-d]] | of[song[d:]]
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


def _sum(found: list[tuple[np.ndarray, np.ndarray, np.ndarray]]) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Adds up the same pairs of several pieces."""
    pair, back = np.unique(np.concatenate([f[0] for f in found]), return_inverse=True)
    weight, count = (np.bincount(back, weights=np.concatenate([f[k] for f in found]), minlength=len(pair)).astype(np.float32) for k in (1, 2))
    return pair, weight, count


def pairs(plays: Plays, s: Settings, of: np.ndarray | None = None) -> tuple[sparse.csr_array, sparse.csr_array]:
    """(weight w[a, b], number of different listeners behind it). of: yes or no per song, then only pairs with such a song."""
    # Whole listeners, about 300,000 plays at a time, on all processor cores.
    starts = np.flatnonzero(np.r_[True, plays.listener[1:] != plays.listener[:-1]])
    cuts = starts[np.r_[True, np.diff(starts // 300_000) > 0]].tolist() + [len(plays.song)]
    if of is not None:
        with ThreadPoolExecutor(2) as team:
            return _in_little_room(team.map(lambda ab: _pairs_of_some(plays, s, of, *ab), itertools.pairwise(cuts)), plays.songs)
    with ThreadPoolExecutor(os.cpu_count()) as team:
        found = list(team.map(lambda ab: _pairs_of_some(plays, s, None, *ab), itertools.pairwise(cuts)))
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


def _in_little_room(found: Iterable[tuple[np.ndarray, np.ndarray, np.ndarray]], size: int, most: int = 4_000_000) -> tuple[sparse.csr_array, sparse.csr_array]:
    """The same two tables for a hundred million pairs: 40 ranges of pairs, each added up as soon as it holds `most` new ones."""
    edges, shelves, new = None, [], []
    for piece in found:
        if edges is None:
            edges = np.unique(np.quantile(piece[0], np.linspace(0, 1, 41)[1:-1]).astype(np.int64)) if len(piece[0]) else np.empty(0, np.int64)
            shelves, new = [[] for _ in range(len(edges) + 1)], [0] * (len(edges) + 1)
        cut = [0, *np.searchsorted(piece[0], edges).tolist(), len(piece[0])]
        for k, (a, b) in enumerate(itertools.pairwise(cut)):
            shelves[k].append(tuple(x[a:b].copy() for x in piece))
            new[k] += b - a
            if new[k] > most:
                shelves[k], new[k] = [_sum(shelves[k])], 0
    parts = []
    for k in range(len(shelves)):  # each part is sorted, and so are the parts
        parts.append(_sum(shelves[k]))
        shelves[k] = []
    pair = np.concatenate([p[0] for p in parts])
    weight, count = (np.concatenate([p[k] for p in parts]) for k in (1, 2))
    del parts
    start = np.searchsorted(pair, np.arange(size + 1, dtype=np.int64) * size)
    to = (pair % size).astype(np.int32)
    start = start.astype(np.int32)
    return sparse.csr_array((weight, to, start), shape=(size, size)), sparse.csr_array((count, to.copy(), start.copy()), shape=(size, size))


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
