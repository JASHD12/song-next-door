"""How thin is the ground under the really new songs of `newborn`? Counts everybody, also people with one or two moments.

    python -m lab.new_people

The experiment leaves out people with fewer than three moments, and for really new songs these are most of them. This count was
made after the result, so it explains and decides nothing. It reads the turns that `lab run newborn` left in LAB_SEQ and the
stored result file, never the listening data, so it is no look.
"""

from __future__ import annotations

import sys

import numpy as np

from nextsong.trial import per_listener, spread

from . import gates, seq_data
from .experiments.newborn import CHOSEN, turn_name
from .new_songs import RULE
from .seq_exam import SHARES, Turn


def count(turns: list[Turn], shares: list[float], way: str, least: int = 1) -> dict:
    """turns: the really new songs of each turn. shares: how much the vectors count there, chosen on hidden songs.
    least: people with fewer moments are left out."""
    listener = np.concatenate([t.listener for t in turns])
    mine = np.concatenate([t.hits[way][SHARES.index(s)] for t, s in zip(turns, shares, strict=True)])
    rule = np.concatenate([t.hits[RULE] for t in turns])
    _, back, size = np.unique(listener, return_inverse=True, return_counts=True)
    keep = size[back] >= least
    listener, mine, rule = listener[keep], mine[keep], rule[keep]
    people = seq_data.Moments(None, None, listener, None, None)  # per_listener reads only who it was
    lead, low, high = (round(100 * x, 2) + 0.0 for x in spread(per_listener(mine.astype(float) - rule, people, least=least)[1]))
    return {
        "people": len(np.unique(listener)), "moments": len(listener), "lead": lead, "low": low, "high": high,
        "moments that differ": int((mine != rule).sum()), "of people": len(np.unique(listener[mine != rule])),
        "for the vectors": int((mine & ~rule).sum()), "for the rule": int((rule & ~mine).sum()),
    }  # fmt: skip


def main() -> int:
    result = gates.read("newborn", "tune")
    names = [turn_name(result["settings"], result["data"]["version"], "tune", k) for k in range(5)]
    if missing := [n for n in names if not (seq_data.home() / f"{n}.pkl").exists()]:
        print(f"STOP: {len(missing)} of 5 turns are not in {seq_data.home()}. LAB_SEQ must name the folder of `lab run newborn`", file=sys.stderr)
        return 2
    turns = [seq_data.once(n, dict)["real"] for n in names]
    shares = result["numbers"]["hidden"]["share of the vectors"][CHOSEN]
    for least in (3, 1):
        print(f"{CHOSEN} and rule over {RULE}, people with {least} or more moments")
        for name, value in count(turns, shares, CHOSEN, least).items():
            print(f"  {name:20s} {value}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
