"""Sound facts (lab/sound_fetch.py, lab/sound.py) on made-up answers. The real service is never asked."""

from __future__ import annotations

import numpy as np
import pytest

from lab import order_sound, sound, sound_fetch
from nextsong.rank import PLAYED, Shop, Song

ONE, TWO = "24b35acd-8c69-40e1-a1c9-4eee69027c4b", "2992cecd-0b50-44b5-8090-3f14c004f0da"


def test_only_real_numbers_reach_the_address():
    facts = [{"mbids": [ONE, "x;features=all"]}, {}, {"mbids": [ONE, TWO]}]
    assert sound_fetch.numbers(facts) == [ONE, TWO]
    assert sound_fetch.groups([1, 2, 3], 2) == [[1, 2], [3]]


def test_few_numbers_are_kept_of_an_answer():
    body = {"rhythm": {"bpm": 90.5, "bpm_histogram": [1, 2]}, "tonal": {"key_key": "A", "key_scale": "minor"}, "metadata": {"tags": {"title": ["x"]}}}
    assert sound_fetch.slim(body) == {"bpm": 90.5, "key_key": "A", "key_scale": "minor"}
    assert sound_fetch.slim({}) == {}
    assert sound_fetch.classes({"highlevel": {"mood_sad": {"all": {"sad": 0.7, "not_sad": 0.3}}, "timbre": {"all": {"dark": 1}}}}) == {"mood_sad": 0.7}


def test_a_recording_has_the_middle_value_of_its_files():
    files = [{"id": ONE, "n": n, "bpm": b, "key_key": k, "key_scale": "minor"} for n, (b, k) in enumerate(((80, "A"), (81, "A"), (160, "C#")))]
    assert sound.by_recording([*files, {"id": TWO, "n": 0}], ("tempo",)) == {ONE: {"tempo": 81, "key": 21}}
    assert sound.key_of({"key_key": "Bb", "key_scale": "major"}) == sound.key_of({"key_key": "A#", "key_scale": "major"}) == 10


def test_coverage_counts_each_song_once():
    songs = [{"language": "Hindi", "mbids": [ONE, TWO]}, {"language": "Hindi", "mbids": []}, {"foreign": True, "language": "English", "mbids": [TWO]}]
    assert {k: list(v.values()) for k, v in sound.coverage(songs, {ONE, TWO}).items()} == {"All": [3, 2, 2], "Hindi": [2, 1, 1], "International": [1, 1, 1]}


def test_two_recordings_of_one_song():
    luck = np.random.default_rng(1)
    songs, values = [], {}
    for i, tempo in enumerate(luck.uniform(60, 180, 60).tolist()):
        songs.append({"mbids": [f"{i}a", f"{i}b"]})
        values |= {f"{i}a": {"tempo": tempo, "key": 3}, f"{i}b": {"tempo": tempo * (2 if i % 2 else 1), "key": 3}}
    found = sound.same_song(songs, values, ("tempo",))
    assert found["tempo"]["same"]["value"] == 50 and found["tempo"]["same_or_double"]["value"] == 100
    assert found["tempo"]["same_or_double_by_luck"]["value"] < 40
    assert found["key"]["same"]["value"] == 100


def test_agreement_with_moods():
    rows = np.array([[1, 0], [2, 0], [3, 1], [4, 1]], float)
    assert sound.higher(rows) == 1
    assert sound.higher(rows * [-1, 1]) == 0
    assert sound.higher(np.array([[1, 0], [1, 1]], float)) == 0.5


def test_a_value_that_listeners_follow_passes_and_a_dealt_one_does_not():
    luck = np.random.default_rng(3)
    n = 300
    value = luck.random(n)
    shop = Shop([Song(i, str(i), -1, (i,), 2010, "hi") for i in range(n)], {})
    for i in range(n):
        shop.next[i] = [(int(j), 1, PLAYED) for j in np.argsort(np.abs(value - value[i]))[1:16]]
    real = dict(enumerate(value.tolist()))
    assert all(v["low"] > 1.5 for v in sound.together(shop, real).values())
    luck_ = sound.by_luck(shop, real)
    assert luck_["passed"] <= luck_["of"] / 4


def test_the_rules_decide():
    fine, bad = {"alike": {"low": 0.6}}, {"alike": {"low": 0.4}}
    good = {"much": {"low": 1.1}, "little": {"low": 1.2}}
    values = dict.fromkeys(sound.VALUES, fine) | {"replay_gain": bad, "tempo": {"same": {"value": 70}, "same_or_double": {"value": 85}}, "key": {"same": {"value": 71}}}
    moods = {"mood_sad": {"same_song": fine, "together": good, "ours": {"agrees": {"low": 0.61}}}, "gender": {"same_song": bad, "together": good}}
    together = dict.fromkeys(sound.VALUES, good) | {"danceability": {"much": {"low": 1.1}, "little": {"low": 0.9}}}
    said = sound.verdicts({"same_song": values, "together": together, "moods": moods})
    assert said["onset_rate"] == said["key"] == said["guess of mood_sad"] == "passes"
    assert (said["tempo"], said["replay_gain"], said["danceability"]) == ("same_tempo", "same_value", "together")
    assert said["guess of gender"] == "same_value, nothing to compare with"


def test_only_choices_between_known_songs_count():
    turn, a, b, yes, who = order_sound.known_choices([(8, [1, 2, 3, 4]), (9, [5, 1, 2, 3])], {1, 2, 3, 4})
    # Of listener 8 both choices. Of listener 9 the first song is unknown, and from 1 on 2 or 3 could come.
    assert who.tolist() == [8] * 5 + [9] * 2
    assert turn.tolist() == [0, 0, 0, 1, 1, 2, 2]
    assert b[yes].tolist() == [2, 3, 2]
    assert a.tolist() == [1, 1, 1, 2, 2, 1, 1]


def test_a_price_and_its_range():
    luck = np.random.default_rng(1)
    turn, x = np.repeat(np.arange(600), 2), np.tile([1.0, 0.0], 600)[:, None]
    yes = np.tile([False, True], 600)
    swap = luck.random(600) < 0.25
    yes[::2], yes[1::2] = swap, ~swap
    [[price, low, high]] = order_sound.prices(x, turn, yes, turn // 20, 50)
    assert low < price < high
    assert price == pytest.approx(np.log(3), abs=0.3)
