import numpy as np

from nextsong.score import Plays, Settings, _in_little_room, listeners_per_song, normal, pairs, visit_weights
from nextsong.source import file_number
from nextsong.trial import Guesses, best, fill, judge, make_guesses


def plays(rows, songs):
    listener, visit, song = (np.array(x) for x in zip(*rows, strict=True))
    n = len(rows)
    return Plays(listener, visit, song, np.full(n, 2026 * 12), np.full(n, -1), songs)


def test_pair_weights_by_hand():
    # One visit: 0, 1, 2. After 0 comes 1 (1 place) and 2 (2 places).
    w, n = pairs(plays([(0, 0, 0), (0, 0, 1), (0, 0, 2)], 3), Settings(least=1))
    assert np.allclose(w.toarray(), [[0, 1, 0.5], [0.5, 0, 1], [0.25, 0.5, 0]])
    assert n[0, 1] == 1


def test_one_listener_adds_at_most_two_and_visits_do_not_mix():
    rows = [(0, v, s) for v in range(5) for s in (0, 1)] + [(1, 9, 0), (1, 10, 1)]
    w, n = pairs(plays(rows, 2), Settings(least=1))
    assert w[0, 1] == 2.0 and w[1, 0] == 2.0  # five times 1 is capped at 2, five times 0.5 as well
    assert n[0, 1] == 1  # the second listener played them in different visits


def test_three_different_listeners_are_needed():
    two = [(p, p, s) for p in range(2) for s in (0, 1)]
    three = [(p, p, s) for p in range(3) for s in (0, 1)]
    assert pairs(plays(two, 2), Settings(least=3))[0].nnz == 0
    assert pairs(plays(three, 2), Settings(least=3))[0][0, 1] == 3.0


def test_old_plays_can_count_less():
    p = plays([(0, 0, 0), (0, 0, 1), (1, 1, 0), (1, 1, 1)], 2)
    old = Plays(p.listener, p.visit, p.song, np.array([2025 * 12, 2025 * 12, 2026 * 12, 2026 * 12]), p.film, 2)
    assert pairs(old, Settings(least=1, half_life=12))[0][0, 1] == 1.5  # one play a year ago counts half


def test_score_of_a_visit_by_hand():
    s = Settings(least=1)
    p = plays([(0, 0, 0), (0, 0, 1), (0, 0, 2)], 3)
    w, _ = pairs(p, s)
    n = listeners_per_song(p)
    score = (visit_weights([[0, 1]], 3, s) @ normal(w, n, s)).toarray()[0]
    # song 2 after the visit 0, 1: newest song 1 counts 1, older song 0 counts 0.7; every n is 1, so divide by 6
    assert np.isclose(score[2], (1 * 1.0 + 0.7 * 0.5) / 6)


def test_best_leaves_out_the_visit_and_fill_completes():
    s = Settings(least=1)
    p = plays([(0, 0, 0), (0, 0, 1), (0, 0, 2)], 5)
    score = visit_weights([[0]], 5, s) @ normal(pairs(p, s)[0], listeners_per_song(p), s)
    top = best(score, [[0]], 4)
    assert top.tolist() == [[1, 2, -1, -1]]
    assert fill(top, [[0]], lambda r: [0, 2, 4, 3]).tolist() == [[1, 2, 4, 3]]


def test_guesses_skip_songs_already_in_the_visit():
    p = plays([(0, 0, s) for s in (0, 1, 0, 2, 3, 1, 4)], 5)
    g = make_guesses(p, 2026 * 12, 2026 * 12 + 1, least=1)
    assert sorted(g.answer.tolist()) == [1, 2, 3, 4]
    assert g.visits[g.answer.tolist().index(2)] == [0, 1, 0]
    r = judge("x", np.array([[g.answer[0], 9]] + [[9, 9]] * 3), Guesses(g.visits, g.answer, g.listener, g.same_film))
    assert r.hit.tolist() == [True, False, False, False] and r.place[0] == 1.0


def test_file_number_matches_the_public_file():
    known = {420: 0, 272728: 0, 75: 10, 273436: 10, 698: 20, 493: 30, 35: 41, 675: 51, 651: 61, 151: 72, 273975: 72}
    assert {u: file_number(u) for u in known} == known


def test_only_some_pairs_are_counted_in_little_room():
    rng = np.random.default_rng(3)
    n = 4000
    some = Plays(np.arange(n) // 40, np.arange(n) // 10, rng.integers(0, 30, n), np.full(n, 5), np.full(n, -1), 30)
    of = np.arange(30) % 3 == 0
    whole, part = pairs(some, Settings()), pairs(some, Settings(), of)
    either = of[:, None] | of[None, :]
    for a, b in zip(whole, part, strict=True):
        assert np.allclose(np.where(either, a.toarray(), 0), b.toarray())
    pieces = [(np.array([1, 5]), np.array([1.0, 2.0]), np.ones(2)), (np.array([0, 5]), np.array([3.0, 4.0]), np.ones(2))]
    w, count = _in_little_room(iter(pieces), 3, most=1)
    assert w.toarray().tolist() == [[3, 1, 0], [0, 0, 6], [0, 0, 0]] and count[1, 2] == 2
