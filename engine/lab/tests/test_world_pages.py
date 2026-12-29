"""The lab's way to make the pages, against the engine's own."""

import threading
from concurrent.futures.process import BrokenProcessPool

import numpy as np
from small import made_up

from lab import world_pages
from nextsong import evaluate, world_gate


def numbered():
    plays, facts = made_up()
    for i, f in enumerate(facts):
        if not f["foreign"]:
            f["apple"] = 7000 + i
    return plays, facts


def test_both_ways_give_the_same_picks():
    plays, facts = numbered()
    ours, our_facts = world_pages.indian(plays, facts)
    for split in evaluate.tuning_splits(150, 2):
        theirs = world_gate.Turn(world_gate.Data(ours, our_facts, plays, facts), split, 300, 40)
        before = world_pages.page_before(ours, our_facts, split, 300)
        mine = world_pages.Turn(plays, facts, split, before, 300, 40)
        assert mine.now.songs == theirs.now.songs and mine.now.next == theirs.now.next and mine.before.next == theirs.before.next
        a, b = mine.exam(True), theirs.exam(True)
        assert len(a.listener) > 100 and a.rows == b.rows and a.foreign_picks == b.foreign_picks
        assert all(np.array_equal(getattr(a, k), getattr(b, k)) for k in ("listener", "same_film", "known", "to_foreign"))


def test_indian_plays_alone():
    plays, facts = numbered()
    ours, some = world_pages.indian(plays, facts)
    assert [f["title"] for f in some] == [f["title"] for f in facts if not f["foreign"]]
    names = [facts[s]["title"] for s in plays.song if not facts[s]["foreign"]]
    assert len(ours.song) <= len(names) and {some[s]["title"] for s in ours.song} == set(names)
    assert not ((ours.song[1:] == ours.song[:-1]) & (ours.visit[1:] == ours.visit[:-1])).any()


def test_without_the_rule_indian_songs_of_the_visit_bring_picks_too():
    plays, facts = numbered()
    ours, our_facts = world_pages.indian(plays, facts)
    split = evaluate.tuning_splits(150, 2)[0]
    turn = world_pages.Turn(plays, facts, split, world_pages.page_before(ours, our_facts, split, 300), 300, 40)
    foreign = turn.n
    alone, mixed = turn.without_rule([[foreign], [0, 1, foreign]])
    assert alone == [p.row for p in world_gate.picks(turn.now, [foreign])]
    assert mixed != alone and any(r < turn.n for r in mixed)


def test_a_worker_that_is_stopped_ends_the_run(lab, monkeypatch):
    """limits.guard ends the worker hard. A multiprocessing.Pool would wait for its answer for ever."""
    monkeypatch.setenv("LAB_MOST_GB", "0.001")
    said = []

    def ask():
        try:
            world_pages.all_before("world", str(lab / "site/public/data/small/songs.json"), 300)
        except BrokenProcessPool as e:
            said.append(e)

    waits = threading.Thread(target=ask, daemon=True)
    waits.start()
    waits.join(30)
    assert not waits.is_alive() and said
