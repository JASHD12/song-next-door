"""The order of a playlist (lab/order.py, lab/order.ts) and what it learns from. The search itself runs in node."""

from __future__ import annotations

import itertools
import shutil

import numpy as np
import pytest
from scipy import sparse

from lab import order, order_exam, order_learn
from lab.order_data import only, rows_of
from nextsong.score import Plays

node = pytest.mark.skipif(shutil.which("node") is None, reason="node is not here, the search is written for the browser")


def facts(**more) -> order.Facts:
    """Six songs. 0, 1, 2 are Hindi, 3 and 4 Tamil, of 5 we know nothing. 0 and 1 have the same singer."""
    singers = sparse.csr_array(np.array([[1, 0, 0], [1, 1, 0], [0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 0, 0]]))
    base = {
        "language": np.array([0, 0, 0, 2, 2, -1]),
        "year": np.array([1990, 1991, 2015, 2015, 1992, 0]),
        "singers": singers,
        "film": np.array([7, 7, -1, -1, 3, -1]),
        "tempo": np.array([60.0, 120.0, 100.0, 103.0, 85.0, 0]),
        "key": np.array([0, 7, 21, 6, 1, -1]),
    }
    return order.Facts(**(base | more))


def random_tables(n: int, luck: np.random.Generator) -> dict:
    def table(most: int) -> np.ndarray:
        t = np.triu(luck.integers(0, most, (n, n)), 1)
        return t + t.T

    return {"step": table(300).tolist(), "pull": table(40).tolist()}


def test_keys_fit():
    c, g, d, a_minor, e_minor, f_sharp = 0, 7, 2, 12 + 9, 12 + 4, 6
    assert [order.keys_fit(c, x) for x in (c, g, a_minor, d, f_sharp, e_minor, -1)] == [0, 0, 0, 1, 1, 1, 2]
    assert (order.FITS == order.FITS.T).all()


def test_double_and_half_tempo_are_the_same():
    assert order.tempo_apart(np.array([60.0, 60, 100, 70]), np.array([120.0, 15, 110, 139])) == pytest.approx([0, 0, 10, 0.719], abs=0.01)


def test_questions_have_one_answer_for_each_step():
    a, b = np.array([0, 0, 0, 2, 0]), np.array([1, 2, 5, 3, 4])
    asked = facts().questions(a, b, ("years", "language", "film", "singer", "tempo", "key"))
    assert {k: v.tolist() for k, v in asked.items()} == {
        "years": [0, 4, 5, 0, 1],
        "language": [0, 0, 2, 1, 1],
        "film": [1, 0, 0, 0, 0],
        "singer": [1, 0, 0, 0, 0],
        "tempo": [0, 3, 4, 0, 3],
        "key": [0, 0, 2, 1, 1],
    }
    place = sparse.csr_array((np.array([3, 90]), (np.array([1, 0]), np.array([0, 2]))), shape=(6, 6))
    assert facts(place=place).questions(a, b, ("lists",))["lists"].tolist() == [1, 5, 6, 6, 6]


@node
def test_the_search_is_nearly_as_good_as_trying_every_order():
    luck = np.random.default_rng(1)
    asked = [random_tables(7, luck) for _ in range(40)]
    best = 0
    for q, found in zip(asked, order.arrange(asked), strict=True):
        assert sorted(found) == list(range(7)) and found[0] == 0
        mine = order.cost(found, **q)
        exact = min(order.cost([0, *rest], **q) for rest in itertools.permutations(range(1, 7)))
        assert exact <= mine <= 1.06 * exact
        best += mine == exact
    assert best >= 32


@node
def test_no_single_move_makes_it_cheaper():
    """The search counts only what changes. This counts everything anew."""
    q = random_tables(14, np.random.default_rng(3))
    [found] = order.arrange([q])
    mine = order.cost(found, **q)
    for i in range(1, 14):
        rest = found[:i] + found[i + 1 :]
        assert all(order.cost([*rest[:k], found[i], *rest[k:]], **q) >= mine for k in range(1, 14))
        assert all(order.cost(found[:i] + found[i:j][::-1] + found[j:], **q) >= mine for j in range(i + 2, 15))


@node
def test_a_singer_comes_twice_in_a_row_only_if_there_is_no_other_way():
    singers = sparse.csr_array(np.eye(3, dtype=int)[[0, 0, 0, 1, 1, 2]])
    f = facts(singers=singers)
    prices = {"years": (0.0, 0.1, 0.2, 0.3, 0.4, 0.2), "film": (0.0, -2.0)}
    [found] = order.arrange(order.tables(f, [[0, 1, 2, 3, 4, 5]], prices, smooth=0.5, front=0.3))
    assert not f.same_singer(np.array(found[:-1]), np.array(found[1:])).any()
    [found] = order.arrange(order.tables(f, [[0, 1, 2, 3]], prices, smooth=0.5))
    assert f.same_singer(np.array(found[:-1]), np.array(found[1:])).sum() == 1


@node
def test_short_and_too_long_lists():
    none = {"step": [], "pull": []}
    two = {"step": [[0, 1], [1, 0]], "pull": [[0, 1], [1, 0]]}
    assert order.arrange([none, two]) == [[], [0, 1]]
    with pytest.raises(Exception, match="exit status"):
        order.arrange([random_tables(31, np.random.default_rng(1))])


def test_learning_finds_what_the_choices_were_made_with():
    luck, wish = np.random.default_rng(5), np.array([1.0, -0.5])
    x = luck.integers(0, 2, (4000 * 5, 2)).astype(float)
    turn = np.repeat(np.arange(4000), 5)
    chance = np.exp(x @ wish).reshape(4000, 5)
    chance /= chance.sum(axis=1, keepdims=True)
    yes = np.zeros(len(x), bool)
    yes[np.arange(4000) * 5 + (luck.random((4000, 1)) > chance.cumsum(axis=1)).sum(axis=1)] = True
    assert order_learn.fit(x, turn, yes) == pytest.approx(wish, abs=0.12)


def test_choices_leave_out_what_was_played_before():
    turn, a, b, yes = order_learn.choices([(9, [4, 5, 6, 7])])
    assert list(zip(turn.tolist(), a.tolist(), b.tolist(), yes.tolist(), strict=True)) == [(0, 4, 5, True), (0, 4, 6, False), (0, 4, 7, False), (1, 5, 6, True), (1, 5, 7, False)]


def test_visits_keep_to_their_months_and_count_a_song_once():
    song = np.array([1, 2, 1, 3, 4, 5, 6])
    plays = Plays(np.zeros(7, int), np.array([0, 0, 0, 0, 1, 1, 1]), song, np.array([5, 5, 5, 5, 6, 6, 6]), np.full(7, -1), 9)
    assert order_learn.visits(plays, 5, 6, 3, 30, 10) == [(0, [1, 2, 3])]
    assert order_learn.visits(plays, 5, 7, 3, 2, 10) == []


def test_far_apart_is_measured_against_chance():
    luck = np.random.default_rng(2)
    songs, pairs = list(range(12)), [(0, 4), (4, 7), (7, 9)]
    by_chance = [order_exam.apart([0, *luck.permutation(songs[1:]).tolist()], pairs, 12)[0] for _ in range(4000)]
    assert np.mean(by_chance) == pytest.approx(100, abs=2)
    assert order_exam.apart(songs, [(0, 1), (1, 2)], 12) == (pytest.approx(20.0), 100.0)


def test_only_a_way_that_is_better_everywhere_passes():
    def result(low: float) -> dict:
        ways = {"new": {"closer than today": [1, low, 2], "closer than chance": [5, 4, 6]}}
        return {"visit": {"ways": {"new": {"closer than today": [1, 0.5, 2], "closer than chance": [5, 4, 6]}}}, "mix": {"ways": ways}}

    assert order_exam.passes(result(0.1), "new")
    assert not order_exam.passes(result(-0.1), "new")


def test_songs_are_found_by_number_or_by_title_and_singer():
    ours = [{"row": 0, "title": "Kesariya", "singers": ["Arijit Singh"], "mbids": ["m1"]}, {"row": 1, "title": "Sahiba", "singers": ["Aditya Rikhari"]}]
    clean = [
        {"title": "Something else", "singers": ["x"], "mbids": ["m1"]},
        {"title": "sahiba", "singers": ["aditya rikhari"], "mbids": ["m9"]},
        {"title": "Sahiba", "singers": ["somebody else"], "mbids": []},
    ]
    row = rows_of(ours, clean)
    assert row.tolist() == [0, 1, -1]
    plays = Plays(np.zeros(5, int), np.array([0, 0, 0, 0, 1]), np.array([0, 2, 0, 1, 1]), np.zeros(5, int), np.zeros(5, int), 3)
    assert only(plays, row, 2).song.tolist() == [0, 1, 1]  # the unknown song between two plays of the same one is gone
