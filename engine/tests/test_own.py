import numpy as np
from made_up import world

from nextsong import evaluate, own, ruler
from nextsong.match import sure_languages
from nextsong.own import Everybody, Taste, era
from nextsong.rank import Song


def songs():
    return [Song(1, "a", -1, (0,), 2020, "hi"), Song(2, "b", -1, (0, 1), 2021, "hi"), Song(3, "c", -1, (1,), 1991, "ta"), Song(4, "d", -1, (), 0, "")]


def test_the_boost_by_hand():
    all_ = Everybody(songs(), np.array([4.0, 2.0, 1.0, 1.0]))
    assert all_.share[0] == {0: 0.75, 1: 0.125, -1: 0.125} and era(2020) == era(2024) != era(2019) and era(0) == 0
    # Two likes, both by singer 1, and two likes of an average listener: singer 1 gets (2 + 2 * 0.125) / 4 instead of 0.125.
    by_singer = all_.boost([2, 2], Taste(singer=1, talk=0, years=0, mix=2))
    assert np.allclose(by_singer, [0.5, 0.5, 4.5, 0.5])
    assert np.allclose(all_.boost([], Taste()), 1) and np.allclose(all_.boost([2], Taste(0, 0, 0)), 1)


def test_only_plays_before_the_test_months_count_as_taste():
    plays, facts, _ = world()
    room = ruler.Room(plays, facts, evaluate.tuning_splits(150)[0], 250, sure_languages(facts))
    liked = own.earlier(room, plays, 12)
    assert liked and max(len(x) for x in liked.values()) == 12 and all(room.split.strangers[w] for w in liked)
    who = next(iter(liked))
    before = plays.song[(plays.listener == who) & (plays.month < evaluate.TUNE)]
    assert set(liked[who]) <= set(room.row[before].tolist())
    assert liked[who][-1] == [r for r in room.row[before].tolist() if r >= 0][-1]
    paper = own.answer(room, plays, {"none": Taste(0, 0, 0), "strong": Taste(1, 1, 1)})
    assert (paper.sheets["none"].ids == paper.sheets["today"].ids).all() and (paper.sheets["strong"].ids != paper.sheets["today"].ids).any()
