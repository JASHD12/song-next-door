import math
from dataclasses import replace

import numpy as np
import pytest

from nextsong.score import Plays
from nextsong.sessions import Slist, Vstan, slist, slist_matrix, slist_scores, vstan
from nextsong.trial import best

NOW = 2026 * 12
OFF = math.inf
PLAIN = Slist(blend=1.0, ridge=1.0, own=OFF, apart=OFF, fade=OFF, age=OFF, each=OFF)
CALM = Vstan(near=10, sample=10, cosine=False, fade=OFF, age=OFF, close=OFF, link=OFF, rare=0.0, each=OFF)
HALF = 1 / math.log(2)  # exp(-1 / HALF) = 0.5, so every place or month halves the weight


def plays(visits, songs, months=None, listeners=None):
    """One listener per visit, all in one month, if nothing else is said."""
    months = months or [NOW] * len(visits)
    listeners = listeners or range(len(visits))
    rows = [(who, v, song, month) for v, (who, visit, month) in enumerate(zip(listeners, visits, months, strict=True)) for song in visit]
    listener, visit, song, month = (np.array(x) for x in zip(*rows, strict=True))
    return Plays(listener, visit, song, month, np.full(len(rows), -1), songs)


def some_plays(seed, songs=9, visits=40):
    """Made-up visits of 1 to 9 plays with many repeated songs, by 6 listeners over 5 months."""
    rng = np.random.default_rng(seed)
    out = []
    for _ in range(visits):
        visit = rng.integers(0, songs, rng.integers(1, 10)).tolist()
        out.append([x for i, x in enumerate(visit) if i == 0 or x != visit[i - 1]])
    return out, [NOW - int(m) for m in rng.integers(0, 5, visits)], sorted(int(x) for x in rng.integers(0, 6, visits))


# ---- SLIST


def test_whole_visits_by_hand():
    # One visit with songs 0 and 1: X'X is all ones, with the ridge [[2, 1], [1, 2]], and its inverse P is [[2, -1], [-1, 2]] / 3.
    p = plays([[0, 1]], 2)
    assert np.allclose(slist_matrix(p, PLAIN, 2), [[1 / 3, 1 / 3], [1 / 3, 1 / 3]])  # 1 - P


def test_the_diagonal_bound():
    p = plays([[0, 1]], 2)
    # Bound 0: -P[i, j] / P[j, j] = (1/3) / (2/3). Bound 0.2: column j of P times 0.8 / P[j, j] = 1.2, taken from 1.
    assert np.allclose(slist_matrix(p, replace(PLAIN, own=0.0), 2), [[0, 0.5], [0.5, 0]])
    assert np.allclose(slist_matrix(p, replace(PLAIN, own=0.2), 2), [[0.2, 0.4], [0.4, 0.2]])
    # The songs say only 1/3 for themselves, so a bound of 0.4 changes nothing.
    assert np.allclose(slist_matrix(p, replace(PLAIN, own=0.4), 2), 1 / 3)


def test_past_to_future_by_hand():
    # Visit 0, 1, 2. Cut before 1: past 0, future 1 and 2. Cut before 2: past 0 and 1, future 2.
    # S'S + ridge = [[3, 1, 0], [1, 2, 0], [0, 0, 1]], S'T = [[0, 1, 2], [0, 0, 1], [0, 0, 0]].
    p = plays([[0, 1, 2]], 3)
    out = slist_matrix(p, replace(PLAIN, blend=0.0), 3)
    assert np.allclose(out, [[0, 0.4, 0.6], [0, -0.2, 0.2], [0, 0, 0]])


def test_songs_further_apart_count_less():
    # Now the older song of the past and the later song of the future count one half.
    # S'S + ridge = [[2.25, 0.5], [0.5, 2]] with determinant 4.25. S'T: 0 -> 1 is 1, 0 -> 2 is 1/2 + 1/2, 1 -> 2 is 1.
    p = plays([[0, 1, 2]], 3)
    out = slist_matrix(p, replace(PLAIN, blend=0.0, apart=HALF), 3)
    assert np.allclose(out * 4.25, [[0, 2, 1.5], [0, -0.5, 1.75], [0, 0, 0]])


def test_old_visits_count_less():
    # 0, 1 two months ago, at one half per month: X'X is all 1/4. The visit 2, 3 of today has 1.
    p = plays([[0, 1], [2, 3]], 4, months=[NOW - 2, NOW])
    out = slist_matrix(p, replace(PLAIN, own=0.0, age=HALF), 4)
    # -P[i, j] / P[j, j] for [[1.25, 0.25], [0.25, 1.25]] is 0.25 / 1.25.
    assert np.isclose(out[0, 1], 0.2) and np.isclose(out[2, 3], 0.5)


def test_heavy_listeners_are_held_back():
    # The first listener has 8 plays and counts as if there were 2, so their four visits weigh 1/4 each, together 1.
    p = plays([[0, 1]] * 4 + [[2, 3]], 4, listeners=[0, 0, 0, 0, 1])
    held = slist_matrix(p, replace(PLAIN, own=0.0, each=2.0), 4)
    assert np.isclose(held[0, 1], 0.5) and np.isclose(held[2, 3], 0.5)
    assert np.isclose(slist_matrix(p, replace(PLAIN, own=0.0), 4)[0, 1], 0.8)  # 4 / (4 + 1)


def test_a_visit_of_one_play_changes_nothing():
    s = replace(PLAIN, blend=0.5)
    assert np.array_equal(slist_matrix(plays([[0, 1], [0]], 2), s, 2), slist_matrix(plays([[0, 1]], 2), s, 2))


def test_songs_beyond_the_known_ones_are_skipped_but_keep_their_place():
    # Song 5 stands between 0 and 1. So 0 -> 1 is two places apart: 1/2 at each of two cuts. S'S for 0 is 1 + 1/4.
    p = plays([[0, 5, 1]], 6)
    out = slist_matrix(p, replace(PLAIN, blend=0.0, apart=HALF), 2)
    assert out.shape == (2, 2)
    assert np.allclose(out, [[0, 1 / 2.25], [0, 0]])


def direct_matrix(visits, months, listeners, s, songs):
    """The formulas of the paper as they stand there, with every matrix written out."""
    x, d, past, future, dd = [], [], [], [], []
    plays_of = {who: sum(len(v) for v, w in zip(visits, listeners, strict=True) if w == who) for who in listeners}
    for visit, month, who in zip(visits, months, listeners, strict=True):
        if len(visit) < 2:
            continue
        weight = math.exp(-(max(months) - month) / s.age) * min(1, s.each / plays_of[who])
        x.append([float(j in visit) for j in range(songs)])
        d.append(weight)
        for t in range(1, len(visit)):
            before, after = visit[:t], visit[t:]
            past.append([math.exp(-before[::-1].index(j) / s.apart) if j in before else 0.0 for j in range(songs)])
            future.append([math.exp(-after.index(j) / s.apart) if j in after else 0.0 for j in range(songs)])
            dd.append(weight)
    x, past, future, d, dd = np.array(x), np.array(past), np.array(future), np.diag(d), np.diag(dd)
    p = np.linalg.inv(s.blend * x.T @ d @ x + (1 - s.blend) * past.T @ dd @ past + s.ridge * np.eye(songs))
    out = np.eye(songs) - s.ridge * p - (1 - s.blend) * p @ past.T @ dd @ (past - future)  # SLIST (14)
    for j in range(songs):
        if out[j, j] > s.own:
            out[:, j] -= p[:, j] * (out[j, j] - s.own) / p[j, j]  # SLIST (20)
    return out


FULL = Slist(blend=0.4, ridge=2.0, own=0.05, apart=1.5, fade=1.0, age=3.0, each=20.0)


@pytest.mark.parametrize("change", [{}, {"own": OFF}, {"own": 0.0}, {"apart": OFF}, {"age": OFF}, {"each": OFF}, {"blend": 1.0}, {"blend": 0.0}, {"apart": 0.25}])
def test_matrix_against_the_formulas(change):
    s = replace(FULL, **change)
    for seed in range(3):
        visits, months, listeners = some_plays(seed)
        out = slist_matrix(plays(visits, 9, months, listeners), s, 6)
        assert out.dtype == np.float32
        assert np.allclose(out, direct_matrix(visits, months, listeners, s, 6), atol=2e-5)


def test_scores_of_a_visit_by_hand():
    matrix = np.array([[0.5, 0, 0.1, 0.3], [0, 0.5, 0.2, -0.4], [0, 0, 0, 0], [0, 0, 0, 0]], np.float32)
    s = replace(PLAIN, fade=HALF)
    # Song 1 is the newest and counts 1. Song 0 counts 1/2: it came twice, and its newest place is one back.
    out = slist_scores(matrix, [[0, 2, 0, 1], [0, 1], [0]], s).toarray()
    assert np.allclose(out[1], [0, 0, 0.5 * 0.1 + 0.2, 0])  # song 3 has 0.15 - 0.4, below 0. Songs 0 and 1 are in the visit
    assert np.allclose(out[0], 0)  # song 2 is in the visit as well
    assert np.allclose(out[2], [0, 0, 0.1, 0.3])
    assert np.allclose(slist_scores(matrix, [[0, 1]], PLAIN).toarray(), [[0, 0, 0.3, 0]])  # without fading both count 1
    assert slist_scores(matrix, [[0]], s, keep=1).toarray().tolist() == [[0, 0, 0, np.float32(0.3)]]


def test_slist_with_unknown_songs():
    p = plays([[0, 1, 2], [0, 1, 7]], 8)
    out = slist(p, [[0], [7], [0, 7], [], [99]], Slist(ridge=1.0), 3)
    assert out.shape == (5, 3)
    assert out.toarray()[0, 1] > 0
    assert out.toarray()[[1, 3, 4]].sum() == 0  # nothing is known about these songs
    assert np.allclose(out.toarray()[2], out.toarray()[0] * math.exp(-1))  # song 7 is skipped, but song 0 is one place back
    assert best(out, [[0], [7], [0, 7], [], [99]], 2).tolist() == [[1, 2], [-1, -1], [1, 2], [-1, -1], [-1, -1]]


# ---- V-STAN


def test_near_visits_vote_for_their_other_songs():
    p = plays([[0, 1], [0, 1, 2], [3, 4]], 5)
    # Without any weight, a visit votes with the number of songs that it shares.
    assert vstan(p, [[0], [0, 1]], CALM).toarray().tolist() == [[0, 2, 1, 0, 0], [0, 0, 2, 0, 0]]


def test_longer_visits_count_less():
    p = plays([[0, 1], [0, 2, 3]], 4)
    out = vstan(p, [[0]], replace(CALM, cosine=True)).toarray()[0]
    assert np.allclose(out, [0, 1 / math.sqrt(2), 1 / math.sqrt(3), 1 / math.sqrt(3)])


def test_older_visits_count_less():
    p = plays([[0, 1], [0, 2]], 3, months=[NOW, NOW - 3])
    assert np.allclose(vstan(p, [[0]], replace(CALM, age=HALF)).toarray(), [[0, 1, 1 / 8]])
    assert np.allclose(vstan(p, [[0]], CALM).toarray(), [[0, 1, 1]])


def test_older_songs_of_the_asked_visit_count_less():
    p = plays([[0, 3], [1, 4]], 5)
    # Song 1 is the newest. Song 0 is two places back, because the unknown song 77 keeps its place.
    assert np.allclose(vstan(p, [[0, 77, 1]], replace(CALM, fade=HALF)).toarray(), [[0, 0, 0, 1 / 4, 1]])
    # The same through the place of the shared song.
    assert np.allclose(vstan(p, [[0, 77, 1]], replace(CALM, link=HALF)).toarray(), [[0, 0, 0, 1 / 4, 1]])


def test_songs_close_to_the_shared_song_count_more():
    # The near visit shares 0 and 1. 1 is the newer one in the asked visit, so distances count from place 4.
    p = plays([[0, 2, 3, 1, 4]], 5)
    assert np.allclose(vstan(p, [[0, 1]], replace(CALM, close=HALF)).toarray(), [[0, 0, 2 * 1 / 4, 2 * 1 / 2, 2 * 1 / 2]])


def test_rare_songs_count_more():
    p = plays([[0, 1], [0, 2], [1, 3], [1, 3]], 4)
    # 4 visits. Song 1 is in three of them, song 2 in one.
    out = vstan(p, [[0]], replace(CALM, rare=2.0)).toarray()[0]
    assert np.allclose(out, [0, 1 + 2 * math.log(4 / 3), 1 + 2 * math.log(4), 0])


def test_heavy_listeners_have_a_smaller_vote():
    p = plays([[0, 1], [3, 4], [0, 2]], 5, listeners=[0, 0, 1])
    assert np.allclose(vstan(p, [[0]], replace(CALM, each=2.0)).toarray(), [[0, 0.5, 1, 0, 0]])


def test_only_the_nearest_of_the_newest_visits_vote():
    p = plays([[0, 1, 2], [0, 1, 3], [0, 4], [0, 1, 5]], 6, months=[NOW - 3, NOW - 2, NOW - 1, NOW])
    # Three visits share two songs, one shares one.
    assert np.flatnonzero(vstan(p, [[0, 1]], replace(CALM, near=2)).toarray()[0]).tolist() == [3, 5]  # of equal ones the newer
    assert np.flatnonzero(vstan(p, [[0, 1]], replace(CALM, near=3)).toarray()[0]).tolist() == [2, 3, 5]
    assert np.flatnonzero(vstan(p, [[0, 1]], replace(CALM, sample=2)).toarray()[0]).tolist() == [4, 5]


def test_vstan_with_unknown_songs():
    p = plays([[0, 1], [2]], 5)
    visits = [[4], [99], [], [2], [0]]
    out = vstan(p, visits, Vstan())
    assert out.shape == (5, 5)
    assert out.toarray()[:4].sum() == 0  # never played, not in the data, empty, and only alone in a visit
    assert best(out, visits, 1).tolist() == [[-1], [-1], [-1], [-1], [1]]
    assert vstan(p, [[99]], Vstan()).nnz == 0


def direct_votes(visits, months, listeners, asked, s, songs):
    """V-STAN (9), one visit and one song at a time."""
    plays_of = {who: sum(len(v) for v, w in zip(visits, listeners, strict=True) if w == who) for who in listeners}
    learned = [(v, m, w) for v, m, w in zip(visits, months, listeners, strict=True) if len(set(v)) > 1]
    last = {song: place for place, song in enumerate(asked)}
    weight = {song: math.exp((place - len(asked) + 1) / s.fade) for song, place in last.items()}
    out = np.zeros(songs)
    for visit, month, who in learned:
        shared = set(visit) & set(asked)
        if not shared:
            continue
        like = sum(weight[x] for x in shared)
        if s.cosine:
            like /= math.sqrt(len(set(visit))) * math.sqrt(sum(w * w for w in weight.values()))
        newest = max(shared, key=last.get)
        where = {song: place for place, song in enumerate(visit)}
        vote = like * math.exp(-(max(months) - month) / s.age) * min(1, s.each / plays_of[who])
        vote *= math.exp((last[newest] - len(asked) + 1) / s.link)
        for song in set(visit) - set(asked):
            rare = math.log(len(learned) / sum(song in v for v, _, _ in learned))
            out[song] += vote * math.exp(-abs(where[song] - where[newest]) / s.close) * (1 + s.rare * rare)
    return out


ALL = Vstan(near=99, sample=99, cosine=True, fade=3.0, age=4.0, close=2.0, link=1.5, rare=0.7, each=20.0)


@pytest.mark.parametrize("change", [{}, {"cosine": False}, {"fade": OFF}, {"age": OFF}, {"close": OFF}, {"link": OFF}, {"rare": 0.0}, {"each": OFF}])
def test_votes_against_the_formulas(change):
    s = replace(ALL, **change)
    for seed in range(3):
        visits, months, listeners = some_plays(seed, songs=20)
        asked = [[3], [1, 2, 1, 7], [4, 5, 6, 0, 11], [19, 3, 19, 8, 3]]
        out = vstan(plays(visits, 20, months, listeners), asked, s).toarray()
        for row, visit in zip(out, asked, strict=True):
            assert np.allclose(row, direct_votes(visits, months, listeners, visit, s, 20), atol=1e-5)
