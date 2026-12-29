"""The learned version against today's engine on the same page: the arms `new` and `today`. A check after a step, and a reason to go back."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import PARTS
from .gate import ranges


@dataclass(frozen=True)
class Duel:
    new: float  # likes in 100 ratings
    today: float
    lead: float
    low: float
    high: float
    votes: int


def duel(rows: list[tuple], step: int) -> Duel | None:
    """rows: the sums of the database. Both cards stand on the same page in places drawn by lot, so nothing has to be corrected. None: too few votes."""
    likes, votes = np.zeros((2, PARTS)), np.zeros((2, PARTS))
    for part, _, _, _, arm, _, of, up, n in rows:
        if of == step and arm in ("new", "today") and 0 <= part < PARTS:
            likes[int(arm == "today"), part] += up
            votes[int(arm == "today"), part] += n
    if not votes.sum(1).all():
        return None
    share = likes.sum(1) / votes.sum(1)
    # Each side against its own share, so that a group with more votes for one side does not count as a difference
    apart = [likes[k] - share[k] * votes[k] for k in (0, 1)]
    both = (votes > 0).any(0)
    pull = apart[0] / votes[0].sum() - apart[1] / votes[1].sum()
    lead, low, high = ranges(pull[both], np.full(both.sum(), 1 / both.sum()), 0.95)
    if (low, high) == (-1.0, 1.0):
        return None
    lead += float(share[0] - share[1])
    return Duel(*(100 * float(x) for x in (share[0], share[1], lead, low + share[0] - share[1], high + share[0] - share[1])), int(votes.sum()))
