import numpy as np
from made_up import world

from nextsong import evaluate, world_gate
from nextsong.rank import base_title
from nextsong.score import Plays
from nextsong.world_gate import ARTIST, BEFORE, NOW, POPULAR, Data, Turn


def data():
    """The songs of every third singer are foreign, and some listeners play both kinds in one visit."""
    plays, facts, _ = world(songs=150, visits=40, new_songs=1)
    names = sorted({f["singers"][0] for f in facts})
    for f in facts:
        f["foreign"] = names.index(f["singers"][0]) % 3 == 0
        f["listeners"] = 9
    ours = [i for i, f in enumerate(facts) if not f["foreign"]]
    at = np.full(len(facts), -1)
    at[ours] = np.arange(len(ours))
    keep = at[plays.song] >= 0
    mine = plays.where(keep)
    alone = Plays(mine.listener, mine.visit, at[mine.song], mine.month, mine.film, len(ours))
    return Data(alone, [facts[i] for i in ours], plays, facts)


def test_songs_get_their_number_by_title_and_singer():
    body = {"singers": ["Ed Sheeran", "Asha Bhosle"], "songs": [[7, "Perfect", -1, [0]], [8, "Dum Maro Dum", -1, [1]]]}
    facts = [{"title": "Dum Maro Dum (Remastered)", "singers": ["asha bhosle"], "listeners": 9}, {"title": "Perfect", "singers": ["nobody"], "listeners": 9}]
    assert world_gate.number(facts, body) == 1 and facts[0]["apple"] == 8 and "apple" not in facts[1]


def test_both_questions_are_asked_of_strangers():
    d = data()
    turns = [Turn(d, s, 300, 40) for s in evaluate.tuning_splits(150, 2)]
    a = world_gate.together([t.exam(False) for t in turns])
    b = world_gate.together([t.exam(True) for t in turns])
    assert len(a.listener) > 100 and len(b.listener) > 100
    assert a.foreign_picks == {NOW: 0.0, BEFORE: 0.0} and b.foreign_picks[POPULAR] == 1.0
    out = world_gate.show(b, [POPULAR, ARTIST], log=lambda _: None)
    assert out["all"][POPULAR][1] > 0  # people stay with their singers, so a lead over popular songs is sure
    for t in turns:  # the lists of Indian songs are the same as before, and no title is on the site twice as another song
        assert all(t.now.next[r] == t.before.next[r] for r in range(t.n))
        assert base_title(t.now.songs[0].title) == base_title(t.before.songs[0].title)
