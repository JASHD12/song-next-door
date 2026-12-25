"""Moments with scores and places, on made-up data."""

import numpy as np
from small import made_up

from lab import moments, world_pages
from nextsong import evaluate
from nextsong.trial import make_guesses


def test_places_in_the_whole_list():
    row, value = np.array([4, 1, 3]), np.array([0.2, 0.5, 0.3])
    place = lambda target, world=-1: moments._places(row, value, [9], target, 10, world)  # noqa: E731
    rank, need, size = place(3)
    assert rank == 2 and moments.LENGTHS[need[0]] == 2
    assert moments.CHANCES[need[1]] <= 0.3 < moments.CHANCES[need[1] - 1]
    assert need[2] == 50  # one song has half of the points, and the list must reach beyond it
    start = len(moments.LENGTHS)
    assert size[start + need[1]] == 2 and size[start + len(moments.CHANCES) + need[2]] == 2
    # Songs without a score come behind, by popularity: 0, 2, 5
    assert [place(t)[0] for t in (0, 2, 5)] == [4, 5, 6]
    assert place(5)[1][1:] == [len(moments.CHANCES), len(moments.MASSES)]
    assert [place(t, 5)[0] for t in (5, 8, 0)] == [4, 7, 9]  # after a foreign song the foreign ones come first
    assert place(-1)[0] == 0
    assert moments._places(row, value, [1], 3, 10, -1)[0] == 1  # a song of the visit does not come again


def test_the_moments_are_the_ones_of_the_page(lab):
    m = moments.collect("world", 300, 40, log=lambda _: None)
    assert m.foreign.any() and (~m.foreign).any() and m.there.any()
    assert set(np.unique(m.month)) <= set(range(evaluate.TUNE, evaluate.TEST))  # never a check month
    right = m.hit >= 0
    assert (m.there[right]).all() and (m.rank[right] > 0).all() and (m.said >= 0).all() and (np.diff(m.said, axis=1) <= 1e-9).all()
    k = m.rank > 0
    assert (k == m.there).all()
    # The list of "same length" holds the song exactly when the length reaches its place.
    held = moments.LENGTHS[np.minimum(m.need[k, 0], len(moments.LENGTHS) - 1)]
    assert (held >= m.rank[k]).all()


def test_the_table_of_scores_is_the_one_behind_the_shipped_lists():
    plays, facts = made_up()
    moments.any_number(facts)
    ours, some = world_pages.indian(plays, facts)
    split = evaluate.tuning_splits(150, 2)[0]
    lesson = evaluate.Lesson(ours, some, moments.choose.known(), split, moments.Settings())
    site = moments.Site(lesson.engine(), some, lesson.language, lesson.count, 300)
    shop, row = site.shop(moments.Clues()), np.full(len(some), -1)
    row[site.at] = np.arange(len(site.at))
    table = moments.score_table(site.engine, site.at, row, len(site.at), site.at).toarray()
    for r, found in shop.next.items():
        assert all(abs(table[r, b] * moments.UNIT - points) <= 1 for b, points, _ in found)


def test_the_month_travels_inside_the_song():
    plays, facts = made_up()
    ours, _ = world_pages.indian(plays, facts)
    g = make_guesses(ours, evaluate.TUNE, evaluate.TEST)
    dated = moments.replace(ours, song=ours.song + ours.month * ours.songs)
    h = make_guesses(dated, evaluate.TUNE, evaluate.TEST)
    assert (h.answer % ours.songs == g.answer).all() and (h.listener == g.listener).all()


def test_learners_only_count_what_they_heard_before(lab):
    plays, facts = made_up()
    split = evaluate.tuning_splits(150, 2)[0]
    now = moments.at_the_time(facts, plays, split)
    some = plays.where(split.learners[plays.listener] & (plays.month < split.until))
    assert now[3]["listeners"] == len(np.unique(some.listener[some.song == 3])) and facts[3]["listeners"] == 9
