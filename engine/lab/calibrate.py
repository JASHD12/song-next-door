"""How sure is a guess? Reliability, and sets that hold the right song in a promised share of the cases.

Every listener counts the same, however much they play, as everywhere in this project. So the promise is about one moment of a
new listener, and the listeners are what is drawn, not the moments (conformal prediction for groups: Dunn, Wasserman and Ramdas,
"Distribution-free prediction sets for two-layer hierarchical models", https://arxiv.org/abs/1809.07441).
"""

from __future__ import annotations

import numpy as np
from scipy.optimize import isotonic_regression


def shares(listener: np.ndarray) -> np.ndarray:
    """A weight for each moment, so that every listener has 1 in all."""
    _, back, count = np.unique(listener, return_inverse=True, return_counts=True)
    return 1.0 / count[back]


def conformal(need: np.ndarray, listener: np.ndarray, promise: float) -> float:
    """The smallest setting that holds the right song in `promise` of the moments of a new listener, or infinity.

    need: the smallest setting whose set holds the right song, one number for each moment. The new listener counts as one more
    whose moments all fail: this is what makes the promise hold for any engine, as long as new listeners are like the old ones.
    """
    weight = shares(listener)
    order = np.argsort(need, kind="stable")
    total = np.cumsum(weight[order])
    wanted = promise * (weight.sum() + 1)
    at = int(np.searchsorted(total, wanted - 1e-9))
    return float(need[order[at]]) if at < len(order) else float("inf")


class Rising:
    """signal -> share of right guesses, learned so that a higher signal never gets a lower share."""

    def __init__(self, signal: np.ndarray, right: np.ndarray, listener: np.ndarray) -> None:
        at, back = np.unique(signal, return_inverse=True)
        weight = shares(listener)
        total = np.bincount(back, weights=weight)
        self.at = at
        self.share = isotonic_regression(np.bincount(back, weights=weight * right) / total, weights=total).x

    def __call__(self, signal: np.ndarray) -> np.ndarray:
        return np.interp(signal, self.at, self.share)

    def first(self, share: float) -> float:
        """The lowest signal that says at least this share, or infinity."""
        good = np.flatnonzero(self.share >= share)
        return float(self.at[good[0]]) if len(good) else float("inf")


def reliability(said: np.ndarray, right: np.ndarray, listener: np.ndarray, parts: int = 10) -> list[dict]:
    """Moments in groups of equal size by what was said, and what came true in each."""
    weight, out = shares(listener), []
    for some in np.array_split(np.argsort(said, kind="stable"), parts):
        w = weight[some]
        out.append({"moments": len(some), "said": float((w * said[some]).sum() / w.sum()), "right": float((w * right[some]).sum() / w.sum())})
    return out


def error(curve: list[dict]) -> float:
    """The average distance between said and right, over the groups of a reliability curve."""
    return float(np.average([abs(c["said"] - c["right"]) for c in curve], weights=[c["moments"] for c in curve]))


def ranks_right(signal: np.ndarray, right: np.ndarray) -> float:
    """How often a right guess has a higher signal than a wrong one. 0.5 is chance, 1 is perfect. (The area under the ROC curve.)"""
    _, back, count = np.unique(signal, return_inverse=True, return_counts=True)
    rank = np.cumsum(count) - (count - 1) / 2
    yes = int(right.sum())
    no = len(right) - yes
    return float((rank[back][right].sum() - yes * (yes + 1) / 2) / (yes * no)) if yes and no else float("nan")
