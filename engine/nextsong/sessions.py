"""Two published models that guess the next song from the whole visit: SLIST and V-STAN.

SLIST learns one number for every pair of songs, all of them at once (Choi and others, 2021,
https://arxiv.org/abs/2103.16104). Numbers of equations below that start with "SLIST" are from that paper.

V-STAN looks for the visits most like this one and lets them vote (Ludewig and others, https://arxiv.org/abs/1910.12781,
built on STAN by Garg and others, 2019). Ludewig describes it in words only. The formulas are printed in
https://arxiv.org/abs/2102.03265, and "V-STAN (3)" to "(9)" are the numbers of the equations there.

In both, a weight is exp(-distance / slowness): a large slowness forgets slowly, and math.inf switches the weight off.
Places in a visit count from 1. A song that we do not know keeps its place, so the others are not moved closer together.
"""

from __future__ import annotations

import math
from collections.abc import Iterator
from dataclasses import dataclass
from typing import NamedTuple

import numpy as np
from scipy import linalg, sparse

from .rivals import cut
from .score import Plays


@dataclass(frozen=True)
class Slist:
    """`blend`, `ridge`, `apart` and `fade` are the paper's best for NowPlaying, its only music data (table 5). The others are a guess."""

    blend: float = 0.8  # alpha: 1 = only whole visits (SLIS), 0 = only past -> future (SLIT)
    ridge: float = 10.0  # lambda: holds all numbers back, those of rare songs most. Must be above 0
    own: float = math.inf  # xi: the most that a song may say for itself. 0 = nothing, inf = no bound
    apart: float = 1.0  # delta_pos, in places: how slowly a pair loses weight when its songs are further apart
    fade: float = 1.0  # delta_inf, in places: how slowly the older songs of the asked visit lose weight
    age: float = 24.0  # delta_time, in months: how slowly old visits lose weight. The paper has 128 days, for data of 90 days
    each: float = 500.0  # not in the paper: a listener with more plays than this counts as if they had this many


@dataclass(frozen=True)
class Vstan:
    """Taken from the authors' best for music, https://rn5l.github.io/session-rec/umuai/: `near` and the three weights by place from
    NowPlaying, `sample` and `cosine` from AotM, `rare` from 30Music. `age` and `each` are a guess."""

    near: int = 200  # k: how many visits vote
    sample: int = 5000  # m: they are chosen among this many of the newest visits that share a song
    cosine: bool = True  # False = plain product: long visits are not held back
    fade: float = 10.0  # lambda_spw (lambda 1), in places: how slowly the older songs of the asked visit lose weight
    age: float = 24.0  # lambda_snh (lambda 2), in months: how slowly old visits lose weight. The authors have 40 to 100 days, for data of 90 days
    close: float = 2.0  # lambda_inh (lambda 3), in places: how slowly songs lose weight that are further from the shared song
    link: float = 1.3  # lambda_ipw (lambda 4), in places: how slowly a visit loses weight whose newest shared song is older
    rare: float = 1.0  # lambda_idf: how strongly rare songs are preferred. 0 = not at all
    each: float = 500.0  # not in the paper: a listener with more plays than this counts as if they had this many


class Spots(NamedTuple):
    """All plays with their place in the visit, one entry per play."""

    visit: np.ndarray
    song: np.ndarray
    place: np.ndarray  # 1, 2, 3 ...
    long: np.ndarray  # number of plays in the visit
    before: np.ndarray  # where the same song stood the last time in this visit, 0 = this is the first time
    after: np.ndarray  # where it stands the next time, long + 1 = never again
    weight: np.ndarray  # of the visit: old visits and heavy listeners count less

    def where(self, keep: np.ndarray) -> Spots:
        return Spots(*(x[keep] for x in self))


def _spots(plays: Plays, age: float, each: float) -> Spots:
    """The weight is SLIST (9), the same as V-STAN (4), times the share of a heavy listener as in rivals._steps."""
    if not len(plays.song):
        raise ValueError("no plays")
    visit, song = plays.visit.astype(np.int64), plays.song.astype(np.int64)
    first = np.flatnonzero(np.r_[True, visit[1:] != visit[:-1]])
    count = np.diff(np.r_[first, len(visit)])
    long = np.repeat(count, count)
    place = np.arange(len(visit)) - np.repeat(first, count) + 1
    key = visit * plays.songs + song
    order = np.argsort(key, kind="stable")
    same = np.flatnonzero(key[order[1:]] == key[order[:-1]])
    before, after = np.zeros_like(place), long + 1
    before[order[same + 1]] = place[order[same]]
    after[order[same]] = place[order[same + 1]]
    share = np.minimum(1.0, each / np.maximum(np.bincount(plays.listener), 1))
    weight = share[plays.listener] * np.exp((plays.month - plays.month.max()) / age)
    return Spots(visit, song, place, long, before, after, weight)


def _asked(visits: list[list[int]], songs: int) -> sparse.csr_array:
    """One row per visit: how far back each known song stands, 1 = the newest. A repeated song counts once, where it is newest."""
    row, col, back = [], [], []
    for i, visit in enumerate(visits):
        last = {song: place for place, song in enumerate(visit) if 0 <= song < songs}
        row += [i] * len(last)
        col += last
        back += [len(visit) - place for place in last.values()]
    where = (np.array(row, np.int64), np.array(col, np.int64))
    return sparse.csr_array((np.array(back, np.int64), where), shape=(len(visits), songs))


def _faded(asked: sparse.csr_array, fade: float) -> sparse.csr_array:
    """The weight of each song of the asked visits, 1 for the newest place: SLIST (15), V-STAN (3)."""
    value = np.exp((1 - asked.data) / fade).astype(np.float32)
    out = sparse.csr_array((value, asked.indices.copy(), asked.indptr.copy()), shape=asked.shape)
    out.eliminate_zeros()
    return out


# ---- SLIST


def _pairs(spots: Spots, reach: float) -> Iterator[tuple[np.ndarray, np.ndarray]]:
    """Every play with itself, then with the plays after it in the same visit, up to `reach` places away."""
    a, k = np.arange(len(spots.visit)), 0
    while len(a):
        yield a, a + k
        k += 1
        a = a[a + k < len(spots.visit)]
        a = a[(spots.visit[a] == spots.visit[a + k]) & (spots.place[a + k] - spots.place[a] <= reach)]


def _add(matrix: np.ndarray, i: np.ndarray, j: np.ndarray, value: np.ndarray) -> None:
    """matrix[i, j] += value, also for pairs that come more than once. The matrix lies in memory column by column."""
    np.add.at(matrix.T.reshape(-1), j * len(matrix) + i, value.astype(np.float32))


def _add_low(matrix: np.ndarray, i: np.ndarray, j: np.ndarray, value: np.ndarray) -> None:
    """The same for a symmetric matrix, of which only the lower half is kept."""
    _add(matrix, np.maximum(i, j), np.minimum(i, j), value)


def _whole(left: np.ndarray, right: np.ndarray, spots: Spots, share: float) -> None:
    """Adds share * X'DX to both sides. X has one row per visit, with a 1 for each of its songs."""
    once = spots.where(spots.before == 0)
    for a, b in _pairs(once, math.inf):
        i, j, w = once.song[a], once.song[b], share * once.weight[a]
        _add_low(left, i, j, w)
        _add(right, i, j, w)
        other = i != j
        _add(right, j[other], i[other], w[other])


def _powers(terms: np.ndarray, slow: float) -> np.ndarray:
    """1 + q + q^2 + ... with this many terms, for q = exp(-2 / slow)."""
    return terms if math.isinf(slow) else np.expm1(-2 * terms / slow) / math.expm1(-2 / slow)


def _split(left: np.ndarray, right: np.ndarray, spots: Spots, share: float, apart: float) -> None:
    """Adds share * S'DS to the left and share * S'DT to the right side.

    A visit is cut before its 2nd, 3rd, ... play. Each cut t makes one row: S has the songs before the cut with
    exp(-(t - 1 - place) / apart), T the songs from the cut on with exp(-(place - t) / apart). So the last song before the
    cut and the first one after it count 1, and a pair counts exp(-(gap - 1) / apart), which is SLIST (12). A song that
    comes twice on one side counts once, where it is nearest to the cut.

    S and T would be huge. But one pair of plays, a before b, gives the same product at every cut, up to a power of
    exp(-2 / apart). So the sum over the cuts is known, and it is enough to count the cuts:
    in S'S those after b, until one of the two songs is played again or the visit ends;
    in S'T those between a and b, after the last time that a's song and b's song were played before b.
    """
    # Further away than 20 * apart a pair counts less than exp(-20) = 0.000000002, which float32 cannot see.
    for a, b in _pairs(spots, 20 * apart + 1):
        i, j, w = spots.song[a], spots.song[b], share * spots.weight[a]
        gap = spots.place[b] - spots.place[a]
        end = np.minimum(np.minimum(spots.after[a], spots.after[b]), spots.long[a])
        cuts = np.maximum(end - spots.place[b], 0)
        _add_low(left, i, j, w * np.exp(-gap / apart) * _powers(cuts, apart))
        cuts = np.minimum(spots.after[a], spots.place[b]) - np.maximum(spots.before[b], spots.place[a])
        _add(right, i, j, w * np.exp((1 - gap) / apart) * np.maximum(cuts, 0))


def _bound(out: np.ndarray, factor: np.ndarray, own: float) -> None:
    """Makes no song say more than `own` for itself, and corrects its column for that: B - P diag(mu), SLIST (19) to (21)."""
    inverse, _ = linalg.lapack.spotri(factor, lower=1, overwrite_c=1)  # P, only its lower half
    free = out.diagonal().copy()
    much = np.maximum(free - own, 0) / inverse.diagonal()
    for j in np.flatnonzero(much):
        out[:j, j] -= much[j] * inverse[j, :j]
        out[j:, j] -= much[j] * inverse[j:, j]
    np.fill_diagonal(out, np.minimum(free, own))


def slist_matrix(plays: Plays, s: Slist, songs: int) -> np.ndarray:
    """What each of the first `songs` songs (row) says for each of them as the next one (column).

    Solves SLIST (13), min  blend |X - X B|^2 + (1 - blend) |T - S B|^2 + ridge |B|^2, in closed form (29):
    (blend X'DX + (1 - blend) S'DS + ridge) B = blend X'DX + (1 - blend) S'DT, with D the weight of each visit.
    With blend = 1 this is SLIS (8), with blend = 0 SLIT (11). The paper bounds the diagonal only for SLIS; the same
    step is right for every blend, because each column is a problem of its own.
    Needs two matrices of songs x songs, 1.2 GB for 12,000 songs.
    """
    spots = _spots(plays, s.age, s.each)
    spots = spots.where((spots.song < songs) & (spots.long > 1))  # a visit of one play tells nothing, as in the paper
    left, right = (np.zeros((songs, songs), np.float32, order="F") for _ in range(2))
    if s.blend > 0:
        _whole(left, right, spots, s.blend)
    if s.blend < 1:
        _split(left, right, spots, 1 - s.blend, s.apart)
    del spots
    left[np.diag_indices(songs)] += s.ridge
    factor, low = linalg.cho_factor(left, lower=True, overwrite_a=True, check_finite=False)
    out = linalg.cho_solve((factor, low), right, overwrite_b=True, check_finite=False)
    if s.own < math.inf:
        _bound(out, factor, s.own)
    del left, factor, right
    return np.ascontiguousarray(out)  # row by row, which slist_scores needs


def slist_scores(matrix: np.ndarray, visits: list[list[int]], s: Slist, keep: int = 300) -> sparse.csr_array:
    """One row per visit: its `keep` best songs with a score above 0, without the songs of the visit itself."""
    asked, out = _asked(visits, len(matrix)), []
    weight = _faded(asked, s.fade)
    for i in range(0, len(visits), 1000):
        score = weight[i : i + 1000] @ matrix
        own = sparse.coo_array(asked[i : i + 1000])
        score[own.coords] = 0
        out.append(cut(score, keep))
    return sparse.csr_array(sparse.vstack(out))


def slist(plays: Plays, visits: list[list[int]], s: Slist, songs: int, keep: int = 300) -> sparse.csr_array:
    """Learns from the plays and scores the next song of each visit. Knows only the first `songs` songs."""
    return slist_scores(slist_matrix(plays, s, songs), visits, s, keep)


# ---- V-STAN


class Shelf(NamedTuple):
    """The visits that V-STAN learned, numbered from the newest to the oldest. Each has two songs or more."""

    song: np.ndarray  # the songs of visit v are song[start[v] : start[v] + size[v]], each once
    place: np.ndarray  # where the song stood in the visit, the last time if it came twice
    start: np.ndarray
    size: np.ndarray
    weight: np.ndarray  # per visit: age and heavy listeners, V-STAN (4)
    with_song: sparse.csr_array  # song -> its newest visits, with their part of V-STAN (2)
    rarity: np.ndarray  # per song, V-STAN (8)


def _newest_first(visit: np.ndarray, month: np.ndarray) -> np.ndarray:
    """Per entry the new number of its visit. Visits of one month come in a random order, not listener by listener."""
    _, first, back = np.unique(visit, return_index=True, return_inverse=True)
    order = np.lexsort((np.random.default_rng(5).random(len(first)), -month[first].astype(np.int64)))
    number = np.empty(len(first), np.int64)
    number[order] = np.arange(len(first))
    return number[back]


def _shelf(plays: Plays, s: Vstan) -> Shelf:
    spots = _spots(plays, s.age, s.each)
    keep = np.flatnonzero(spots.after > spots.long)
    _, back, count = np.unique(spots.visit[keep], return_inverse=True, return_counts=True)
    keep = keep[count[back] > 1]
    row = _newest_first(spots.visit[keep], plays.month[keep])
    order = np.argsort(row, kind="stable")
    row, keep = row[order], keep[order]
    song, place = spots.song[keep], spots.place[keep]
    size = np.bincount(row)
    start = np.cumsum(size) - size
    heard = np.bincount(song, minlength=plays.songs)
    # Only the newest visits of each song can be among the newest visits that share any song.
    by_song = np.argsort(song, kind="stable")
    rank = np.arange(len(song)) - np.repeat(np.cumsum(heard) - heard, heard)
    by_song = by_song[rank < s.sample]
    part = 1 / np.sqrt(size[row[by_song]]) if s.cosine else np.ones(len(by_song))
    ends = np.r_[0, np.cumsum(np.minimum(heard, s.sample))]
    with_song = sparse.csr_array((part.astype(np.float32), row[by_song], ends), shape=(plays.songs, len(size)))
    rarity = 1 + s.rare * np.log(max(len(size), 1) / np.maximum(heard, 1))
    return Shelf(song, place, start, size, spots.weight[keep][start], with_song, rarity)


def _nearest(like: sparse.csr_array, s: Vstan) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """(row, visit, likeness) of the visits that may vote. Among equally near ones the newer one is taken."""
    rows, visits, values = [], [], []
    for r in range(like.shape[0]):
        a, b = like.indptr[r], like.indptr[r + 1]
        v, value = like.indices[a:b], like.data[a:b]
        if len(v) > s.sample:
            new = np.argpartition(v, s.sample - 1)[: s.sample]
            v, value = v[new], value[new]
        top = np.lexsort((v, -value))[: s.near]
        rows.append(np.full(len(top), r))
        visits.append(v[top])
        values.append(value[top])
    return np.concatenate(rows), np.concatenate(visits), np.concatenate(values)


def _back_of(asked: sparse.csr_array, row: np.ndarray, song: np.ndarray) -> np.ndarray:
    """asked[row, song], 0 where the song is not in the visit. Looks only at the few songs that these visits have."""
    own = sparse.coo_array(asked)
    names, column = np.unique(own.coords[1], return_inverse=True)
    number = np.full(asked.shape[1], len(names))
    number[names] = np.arange(len(names))
    table = np.zeros((asked.shape[0], len(names) + 1), np.int64)
    table[own.coords[0], column] = own.data
    return table[row, number[song]]


def _votes(shelf: Shelf, asked: sparse.csr_array, s: Vstan) -> sparse.csr_array:
    """V-STAN (9): likeness * age * closeness to the shared song * place of the shared song * rarity, added up over the near visits."""
    weight = _faded(asked, s.fade)
    row, visit, value = _nearest(sparse.csr_array(weight @ shelf.with_song), s)
    if s.cosine:
        value = value / np.sqrt(np.asarray(weight.multiply(weight).sum(axis=1)).ravel())[row]
    # One entry for each song of each near visit.
    size = shelf.size[visit]
    first = np.cumsum(size) - size
    pair = np.repeat(np.arange(len(visit)), size)
    at = np.arange(len(pair)) - first[pair] + shelf.start[visit][pair]
    song, place = shelf.song[at], shelf.place[at]
    back = _back_of(asked, row[pair], song)
    # The shared song is the newest song of the asked visit that the near visit has too.
    newest = np.minimum.reduceat(np.where(back > 0, back, np.iinfo(np.int64).max), first) if len(first) else first
    shared = np.flatnonzero(back == newest[pair])
    middle = np.zeros(len(visit), np.int64)
    middle[pair[shared]] = place[shared]
    value = value * shelf.weight[visit] * np.exp((1 - newest) / s.link)  # V-STAN (4) and (7)
    new = np.flatnonzero(back == 0)
    pair, song, place = pair[new], song[new], place[new]
    vote = value[pair] * np.exp(-np.abs(place - middle[pair]) / s.close) * shelf.rarity[song]  # V-STAN (5) and (8)
    out = sparse.coo_array((vote.astype(np.float32), (row[pair], song)), shape=asked.shape).tocsr()
    out.eliminate_zeros()
    return out


def vstan(plays: Plays, visits: list[list[int]], s: Vstan, keep: int = 300) -> sparse.csr_array:
    """One row per visit: its `keep` best songs, without the songs of the visit itself. Knows all songs of the plays."""
    shelf, asked = _shelf(plays, s), _asked(visits, plays.songs)
    return sparse.csr_array(sparse.vstack([cut(_votes(shelf, asked[i : i + 100], s), keep) for i in range(0, len(visits), 100)]))
