import numpy as np
from scipy import sparse

from nextsong.engine import _with_shared_listeners
from nextsong.score import Plays


def test_fans_of_one_singer_play_another_only_if_five_listeners_play_both():
    # One song per singer. Five listeners play singers 0 and 1, but only four of them play singer 2.
    rows = [(who, song) for who in range(5) for song in (0, 1, 0)] + [(who, 2) for who in range(4)]
    who, song = (np.array(x) for x in zip(*sorted(rows), strict=True))
    plays = Plays(who, who, song, np.zeros(len(who), np.int64), np.full(len(who), -1), 3)
    far = sparse.csr_array(np.array([[0, 0.5, 0.5], [0.9, 0, 0.1], [1, 0, 0]], np.float32))
    kept = _with_shared_listeners(far, plays, sparse.csr_array(np.eye(3, dtype=np.float32))).toarray()
    assert (kept > 0).tolist() == [[False, True, False], [True, False, False], [False, False, False]]
