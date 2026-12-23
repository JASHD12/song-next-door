"""The simple methods that the engine has to beat, and the other simple methods it is compared with."""

from __future__ import annotations

from collections import defaultdict

import numpy as np
from scipy import linalg, sparse

from .score import Plays, Settings, visit_weights


def popular(recent: np.ndarray) -> np.ndarray:
    return np.argsort(-recent, kind="stable")


def popular_in_language(recent: np.ndarray, language: np.ndarray) -> dict[int, list[int]]:
    order = popular(recent)
    return {int(code): order[language[order] == code][:200].tolist() for code in np.unique(language)}


def by_singer(facts: list[dict], recent: np.ndarray) -> dict[str, list[int]]:
    """singer -> songs, most popular first."""
    out = defaultdict(list)
    for i in popular(recent):
        for s in facts[i]["singers"]:
            out[s].append(int(i))
    return out


class SameSinger:
    """Popular songs by the singers of the newest song. Three ways to order them; the best one is the rival."""

    def __init__(self, facts: list[dict], recent: np.ndarray, how: str) -> None:
        self.facts, self.recent, self.how, self.songs = facts, recent, how, by_singer(facts, recent)
        self.kept: dict[int, list[int]] = {}

    def __call__(self, song: int) -> list[int]:
        if song not in self.kept:
            names = self.facts[song]["singers"]
            if self.how == "first name":
                out = self.songs[names[0]][:80] if names else []
            else:
                shared: dict[int, int] = defaultdict(int)
                for n in names:
                    for s in self.songs[n][:400]:
                        shared[s] += 1
                strength = (lambda s: shared[s]) if self.how == "most shared" else (lambda s: 1)
                out = sorted(shared, key=lambda s: (-strength(s), -self.recent[s], s))[:80]
            self.kept[song] = out
        return self.kept[song]


def _steps(plays: Plays, s: Settings, songs: int, each: float) -> tuple[sparse.csr_array, sparse.csr_array]:
    """One row per step: (fading weights of the songs so far, the next song). Heavy listeners are held back."""
    n = len(plays.song)
    if not n:
        raise ValueError("no plays")
    total = np.bincount(plays.listener)
    calm = np.sqrt(np.minimum(1.0, each / np.maximum(total, 1)))[plays.listener]
    rows, cols, vals = [], [], []
    for k in range(s.memory):
        d = k + 1
        ok = plays.visit[:-d] == plays.visit[d:]
        at = np.flatnonzero(ok) + d
        rows.append(at)
        cols.append(plays.song[at - d])
        vals.append(s.fade**k * calm[at])
    row, col, val = np.concatenate(rows), np.concatenate(cols), np.concatenate(vals)
    use = col < songs
    past = sparse.csr_array((val[use], (row[use], col[use])), shape=(n, songs))
    first = np.flatnonzero(np.r_[False, plays.visit[1:] == plays.visit[:-1]] & (plays.song < songs))
    nxt = sparse.csr_array((calm[first], (first, plays.song[first])), shape=(n, songs))
    return past, nxt


def linear(plays: Plays, s: Settings, songs: int, ridge: float, each: float = 500.0) -> np.ndarray:
    """Closed-form linear model: past songs of the visit -> next song.

    The 'transition' half of SLIST (Choi and others, 2021, https://arxiv.org/abs/2103.16104).
    Solves min |next - past B|^2 + ridge |B|^2 for the first `songs` songs.
    """
    past, nxt = _steps(plays, s, songs, each)
    gram = (past.T @ past).toarray().astype(np.float32)
    gram[np.diag_indices(songs)] += ridge
    right = (past.T @ nxt).toarray().astype(np.float32)
    factor = linalg.cho_factor(gram, lower=True, overwrite_a=True, check_finite=False)
    out = linalg.cho_solve(factor, right, overwrite_b=True, check_finite=False)
    np.fill_diagonal(out, 0)
    return out


def nearest_visits(plays: Plays, visits: list[list[int]], s: Settings, songs: int, near: int = 200, since: int = 0) -> sparse.csr_array:
    """Session nearest neighbours: the visits most like this one vote for their other songs."""
    keep = plays.month >= since
    visit = plays.visit[keep]
    _, row = np.unique(visit, return_inverse=True)
    rows = int(row.max()) + 1
    table = sparse.csr_array((np.ones(len(row), np.float32), (row, plays.song[keep])), shape=(rows, songs))
    table.data[:] = 1.0
    size = np.asarray(table.sum(axis=1)).ravel()
    table_t = table.T.tocsr()
    asked = visit_weights(visits, songs, s)
    out = []
    for i in range(0, len(visits), 500):
        like = sparse.csr_array(asked[i : i + 500] @ table_t)
        like = cut(sparse.csr_array(like @ sparse.diags_array(1.0 / np.sqrt(size + 1.0))), near)
        out.append(like @ table)
    return sparse.csr_array(sparse.vstack(out))


def cut(matrix, k: int) -> sparse.csr_array:
    """Keeps the k best next songs of each song."""
    if isinstance(matrix, np.ndarray):
        n = matrix.shape[0]
        k = min(k, matrix.shape[1] - 1)
        top = np.argpartition(-matrix, k, axis=1)[:, :k]
        val = np.take_along_axis(matrix, top, axis=1)
        out = sparse.csr_array((val.ravel(), top.ravel(), np.arange(0, n * k + 1, k)), shape=matrix.shape)
        out.data[out.data <= 0] = 0
        out.eliminate_zeros()
        return out
    m = sparse.csr_array(matrix)
    keep_i, keep_v, ptr = [], [], [0]
    for r in range(m.shape[0]):
        a, b = m.indptr[r], m.indptr[r + 1]
        i, v = m.indices[a:b], m.data[a:b]
        if len(i) > k:
            part = np.argpartition(-v, k - 1)[:k]
            i, v = i[part], v[part]
        keep_i.append(i)
        keep_v.append(v)
        ptr.append(ptr[-1] + len(i))
    return sparse.csr_array((np.concatenate(keep_v), np.concatenate(keep_i), np.array(ptr)), shape=m.shape)
