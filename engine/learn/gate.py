"""May a new version come in? Every vote is judged by a version that was learned without it. docs/ML-PLAN.md, 9.6.

The groups of page loads stand in a line, and each eighth is judged by what the eighths BEFORE it have taught. Not by all others: then two votes would
each judge what the other has taught, the same luck would count twice, and with pretend visitors 6% false alarms came out where 2.5% were promised."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np

from . import CARDS, PARTS, POOL
from .fit import Pools, Votes, even, held, learn, shown, usual

FOLDS = 8
LEAST = 40  # groups with votes. With fewer there is no verdict
WIDE = 0.99  # the range that has to be above 0, at every look. With 95% at the first one, six looks together had 6.3% false alarms
FAR = {0.95: 2.03, 0.99: 2.71}  # Student's t for 40 groups or more


@dataclass(frozen=True)
class Verdict:
    lead: float  # likes in 100 ratings on the two cards, new order against the one in use
    low: float
    high: float
    level: float  # how wide the range is
    votes: int  # drawn cards that could judge

    @property
    def passed(self) -> bool:
        return self.low > 0


def lead(v: Votes, new: np.ndarray, old: np.ndarray, plain: np.ndarray) -> np.ndarray:
    """What each row of drawn votes adds to the lead. Each song had one chance in six, and a card of the two is one half."""
    return (shown(new) - shown(old))[v.start, v.rank] * POOL / CARDS * (v.likes - v.votes * plain[v.card])


def ranges(top: np.ndarray, below: np.ndarray, wide: float) -> tuple[float, float, float]:
    """(lead, low, high) of sum(top) / sum(below), from how much the groups of page loads differ. The votes of one visitor resemble each other, and they
    are all in one group. Drawing the groups again a few thousand times gave ranges that were too narrow with few votes: 4.7% false alarms, not 2.5%."""
    top, below = top[below > 0], below[below > 0]
    if len(top) < LEAST:
        return 0.0, -1.0, 1.0
    middle = top.sum() / below.sum()
    apart = top - middle * below
    far = FAR[wide] * np.sqrt(len(top) / (len(top) - 1) * (apart**2).sum()) / below.sum()
    return float(middle), float(middle - far), float(middle + far)


def prove(v: Votes, pools: Pools, new: np.ndarray, old: np.ndarray) -> Verdict:
    """The same for an order that did not come from these votes: an engine made in another way, against the one in use."""
    v = v.only(~held(v, pools)[v.start])
    v = even(v.only(v.draw), pools)
    top, below = (np.bincount(v.part, x, PARTS) for x in (lead(v, new, old, usual(v)), v.votes))
    return Verdict(*(100 * x for x in ranges(top, below, WIDE)), WIDE, int(below.sum()))


def judge(v: Votes, pools: Pools, now: np.ndarray, against: np.ndarray | None = None) -> Verdict:
    """against: the order to beat, the one in use if none is named."""
    old = now if against is None else against
    still = held(v, pools)  # looks at how many votes there are, never at what they say
    v = even(v.only(~still[v.start]), pools)
    top, below = np.zeros(PARTS), np.zeros(PARTS)
    for fold in range(1, FOLDS):
        before, kept = v.only(v.part * FOLDS // PARTS < fold), v.only((v.part * FOLDS // PARTS == fold) & v.draw)
        order = learn(before, pools, now, still)
        top += np.bincount(kept.part, lead(kept, order, old, usual(before)), PARTS)
        below += np.bincount(kept.part, kept.votes, PARTS)
    points = [100 * x for x in ranges(top, below, WIDE)]
    return Verdict(*points, WIDE, int(below.sum()))
