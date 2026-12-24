import numpy as np

from nextsong import language as lang
from nextsong.regional import more_songs, their_singers, without_number


def song(title, listeners, apple=False):
    return {"title": title, "singers": ["ajay gogavale"], "listeners": listeners} | ({"apple": 1} if apple else {})


def test_only_thin_languages_and_songs_that_people_play():
    facts = [song("a", 50, True), song("b", 40, True), song("c", 30), song("d", 9), song("e", 6), song("f", 5), song("g", 4)]
    language = np.array([lang.CODES.index(c) for c in ("hi", "hi", "hi", "mr", "en", "mr", "mr")])
    assert without_number(facts, language, full=2) == [3, 5]  # Hindi is full, English is left out, "g" has 4 listeners
    assert without_number(facts, language, full=3) == [2, 3, 5]


def test_thin_languages_get_their_best_known_songs_until_they_are_full():
    language = np.array([lang.CODES.index(c) for c in ("hi", "mr", "hi", "en", "mr", "mr", "cl")])
    assert more_songs([6, 0, 1, 2, 3, 4, 5], {0, 1}, language, full=2) == [2, 4]


def test_singers_with_the_most_missing_songs_come_first():
    facts = [{"singers": ["a", "b"]}, {"singers": ["b"]}, {"singers": ["c"]}, {"singers": ["b", "d"]}, {"singers": ["e"]}]
    tracks = [{"credit": "C", "singer": 30}, {"credit": "B", "singer": 21}, {"credit": "E", "singer": 50}]
    assert their_singers(facts, [0, 1, 2, 3], tracks, {}, {"b": [20, 21, 22], "a": [10]}) == [20, 21, 10, 30]
