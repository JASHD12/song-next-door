from types import SimpleNamespace

import numpy as np
import pytest

from nextsong import chart
from nextsong.rank import Shop, Song, factor


def test_columns_and_table_say_the_same():
    """The page multiplies whole numbers. That must be exp(weights . facts), up to rounding."""
    songs = [Song(1, "a", -1, (), 2026, "hi"), Song(2, "b", -1, (), 2016, "ta"), Song(3, "c", -1, (), 0, "hi"), Song(4, "d", -1, (), 1900, "ta")]
    weights = np.array([0.8, 0.3, 1.1, 0.9])
    clues = chart.table(weights)
    for year in (2026, 0):
        song = Song(9, "new", -1, (), year, "hi")
        x = chart.columns(Shop(songs, {}), song, [0, 1, 2, 3])
        assert [factor(song, s, clues) for s in songs] == pytest.approx(np.exp(x @ weights).tolist(), rel=5e-3)


def test_it_learns_what_people_did():
    rng = np.random.default_rng(2)
    songs, size = 3000, 12
    song = np.repeat(np.arange(songs), size)
    apart = rng.integers(0, 40, len(song))
    facts = np.stack([rng.integers(0, 2, len(song)), np.exp(-apart / 3), np.exp(-apart / 10), np.zeros(len(song))], axis=1)
    start = rng.normal(size=len(song))
    up = np.exp(facts[:, 0] * 0.7 + facts[:, 2] + start)
    right = up / np.repeat(np.add.reduceat(up, np.arange(0, len(song), size)), size)
    one = chart.Lesson(song, facts, start, right, np.ones(len(song)))
    assert chart.learn([one, one], ridge=1e-6) == pytest.approx([0.7, 0, 1, 0], abs=0.01)


def test_nothing_from_apple_may_teach():
    with pytest.raises(ValueError, match="Apple"):
        chart.lesson(SimpleNamespace(facts=[{"sure_language": "hi"}]), None)


def test_the_shipped_table_is_whole():
    clues = chart.load()
    assert all(isinstance(x, int) and x > 0 for x in (clues.language, clues.no_year, *clues.years))
