"""Made-up listening data in the form of the real one."""

import numpy as np
from made_up import world

from nextsong import evaluate
from nextsong.score import Plays


def made_up():
    """The songs of every third singer are foreign. Half of the visits come again in August, a check month."""
    plays, facts, _ = world(songs=150, visits=40, new_songs=1)
    names = sorted({f["singers"][0] for f in facts})
    for i, f in enumerate(facts):
        f |= {"foreign": names.index(f["singers"][0]) % 3 == 0, "listeners": 9, "title": f"song {i}"}
        del f["apple"], f["year"], f["sure_language"]
    again = plays.visit % 40 >= 20
    turn = np.lexsort((np.r_[plays.visit, plays.visit[again] + 10**6], np.r_[plays.listener, plays.listener[again]]))
    both = [np.r_[a, b[again]][turn] for a, b in ((getattr(plays, k), getattr(plays, k) + (k == "visit") * 10**6) for k in ("listener", "visit", "song"))]
    month = np.r_[plays.month, np.full(again.sum(), evaluate.TEST)][turn]
    return Plays(*both, month, np.full(len(month), -1), len(facts)), facts
