"""The count of everybody for the really new songs of `newborn`, on made-up answers."""

import numpy as np

from lab.new_people import count
from lab.new_songs import RULE
from lab.seq_exam import SHARES, Turn


def turn(who: list[int], rule: list[int], mine: list[int], share: float) -> Turn:
    """mine: right only with this share, so that a wrong share would be noticed."""
    hits = np.zeros((len(SHARES), len(who)), bool)
    hits[SHARES.index(share)] = mine
    none = np.zeros(len(who), bool)
    return Turn(np.array(who), none, none, {RULE: np.array(rule, bool), "way": hits})


def test_people_with_one_moment_count_only_when_asked_for():
    turns = [turn([1, 1, 1, 2], [1, 0, 0, 0], [0, 0, 0, 1], 0.8), turn([3, 4, 4], [0, 1, 1], [0, 1, 1], 0.6)]
    all_ = count(turns, [0.8, 0.6], "way")
    assert (all_["people"], all_["moments"]) == (4, 7)
    assert all_["lead"] == round(100 * (-1 / 3 + 1) / 4, 2) and all_["low"] < all_["lead"] < all_["high"]
    assert (all_["moments that differ"], all_["of people"], all_["for the vectors"], all_["for the rule"]) == (2, 2, 1, 1)
    three = count(turns, [0.8, 0.6], "way", least=3)
    assert (three["people"], three["moments"], three["lead"], three["for the vectors"], three["for the rule"]) == (1, 3, -33.33, 0, 1)
