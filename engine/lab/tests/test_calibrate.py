"""Reliability and conformal sets, on numbers whose truth is known."""

import numpy as np
import pytest

from lab import calibrate


def test_every_listener_counts_the_same():
    listener = np.array([1, 1, 1, 1, 7])
    assert calibrate.shares(listener).tolist() == [0.25, 0.25, 0.25, 0.25, 1]


def test_a_promise_holds_for_people_who_were_not_asked():
    rng, kept = np.random.default_rng(0), []
    for _ in range(300):
        # Listeners differ: some are easy to guess, some hard. Each has a different number of moments.
        easy = rng.random(80)
        who = np.repeat(np.arange(80), rng.integers(1, 30, 80))
        need = rng.random(len(who)) ** (1 + 2 * easy[who])
        teach = who < 40
        at = calibrate.conformal(need[teach], who[teach], 0.8)
        kept.append(np.average(need[~teach] <= at, weights=calibrate.shares(who[~teach])))
    assert 0.8 <= np.mean(kept) < 0.84


def test_too_few_people_can_promise_nothing():
    assert calibrate.conformal(np.array([1, 2, 3]), np.array([0, 1, 2]), 0.8) == np.inf
    assert calibrate.conformal(np.arange(1, 10), np.arange(9), 0.8) == 8


def test_rising_never_goes_down_and_finds_the_first_signal():
    signal = np.arange(1, 7) / 10
    curve = calibrate.Rising(signal, np.array([0, 1, 0, 0, 1, 1]), np.arange(6))
    assert (np.diff(curve(signal)) >= 0).all() and curve(signal)[-1] == 1
    assert curve.first(0.9) == pytest.approx(0.5) and curve.first(1.1) == np.inf


def test_reliability_of_honest_and_of_boasting_numbers():
    rng = np.random.default_rng(1)
    said = rng.random(20_000)
    right, who = rng.random(20_000) < said, np.arange(20_000)
    honest = calibrate.reliability(said, right, who)
    assert len(honest) == 10 and calibrate.error(honest) < 0.02
    assert calibrate.error(calibrate.reliability(np.sqrt(said), right, who)) > 0.1


def test_right_guesses_with_the_higher_signal():
    right = np.array([False, False, True, True])
    assert calibrate.ranks_right(np.array([1, 2, 3, 4]), right) == 1
    assert calibrate.ranks_right(np.array([5, 5, 5, 5]), right) == 0.5
    assert calibrate.ranks_right(np.array([4, 3, 2, 1]), right) == 0
