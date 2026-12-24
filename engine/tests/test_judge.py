import numpy as np
from made_up import world as made_up

from nextsong import evaluate, judge, ruler
from nextsong.judge import Judging, Signals, judged, world_of
from nextsong.learned import open_facts, open_language
from nextsong.match import sure_languages
from nextsong.sessions import Slist
from nextsong.ways import judge_way, second, spread_out

HOW = Judging(songs=300, most=50)


def small_room(listeners=150):
    plays, facts, rows = made_up(listeners=listeners)
    split = evaluate.tuning_splits(listeners, folds=2)[0]
    return ruler.Room(plays, facts, split, 200, sure_languages(facts)), rows


def test_signals_of_a_pair_by_hand():
    room, rows = small_room()
    at, lesson = room.site.at, room.lesson
    facts = open_facts(room.facts, rows)
    world = world_of(facts, lesson.plays, at, lesson.language, room.split.until)
    follows = world.follows
    s = Signals(world, lesson.plays, follows, {}, HOW)
    asked = np.array([3, 0])
    k, b, x = s.ask(asked)
    assert set(k.tolist()) == {0, 1} and (np.diff(k) >= 0).all()
    assert not (asked[k] == b).any()  # a song never follows itself
    col = {name: x[:, j] for j, name in enumerate(s.names)}
    for i in range(0, len(k), 7):
        one, two = facts[at[asked[k[i]]]], facts[at[b[i]]]
        w = follows[asked[k[i]]].toarray().ravel()
        assert np.isclose(col["together"][i], np.log(1e-5 + w[b[i]] / (w.sum() + 40)), atol=1e-4)
        assert col["same main singer"][i] == (one["singers"] == two["singers"])
        assert col["year not known"][i] == (one["year"] > 0 and two["year"] == 0)


def test_each_answer_adds_up_to_1_and_comes_from_the_other_half():
    room, rows = small_room()
    lesson, seen = room.lesson, []

    def make(plays):
        seen.append(set(np.unique(plays.listener).tolist()))
        world = world_of(open_facts(room.facts, rows), plays, room.site.at, lesson.language, room.split.until)
        return Signals(world, plays, world.follows, {}, HOW)

    names, (x, right, song, worth) = judge.lessons(lesson.plays, make, HOW)
    assert not seen[0] & seen[1] and seen[0] | seen[1] == set(np.unique(lesson.plays.listener).tolist())
    assert np.allclose(np.bincount(song, weights=right)[np.unique(song)], 1)
    assert len(names) == x.shape[1] and worth.max() <= 1


def test_the_way_finds_what_people_play_next():
    room, rows = small_room(listeners=600)
    papers = ruler.answer(room, [ruler.Way("today"), judge_way("judge", rows, HOW, {"slist": Slist(age=1000.0)})])
    assert "slist" in room.judges["judge"][0]
    known = papers["known"]
    assert len(known.listener) > 200
    # Five of about 250 songs by luck: 2%. Everybody plays three singers with about ten songs each.
    assert known.sheets["judge"].hit.mean() > 0.10
    assert known.sheets["judge"].hit.mean() > known.sheets["today"].hit.mean() - 0.03


def test_the_learned_chances_add_up():
    room, _ = small_room()
    lesson = room.lesson
    world = world_of(room.facts, lesson.plays, room.site.at, lesson.language, room.split.until)
    signals = Signals(world, lesson.plays, world.follows, {}, HOW)
    chance = judged(signals, (("together", "same film"), np.array([1.0, 0.5])))
    total = np.asarray(chance.sum(axis=1)).ravel()
    assert np.allclose(total[total > 0], 1, atol=1e-5)


def test_second_models_speak_about_the_songs_of_the_site():
    room, _ = small_room()
    at, plays = room.site.at, room.lesson.plays
    said = second(plays, at, Slist(age=1000.0))
    wide = spread_out(said, at, plays.songs)
    assert wide.shape == (plays.songs, plays.songs)
    assert np.isclose(wide[at[2], at[said[2].tocoo().coords[-1][0]]], said[2].data[0])


def test_the_learning_sees_nothing_from_apple():
    room, rows = small_room()
    facts = open_facts(room.facts, rows)
    assert not any("apple" in f or "sure_language" in f for f in facts)
    open_language(facts, room.lesson.near, {})
