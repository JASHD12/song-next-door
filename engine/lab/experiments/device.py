"""A small taste model that learns on the visitor's own device (plan C, step C5).

device_data.py says how the moments, the likes and the weak "no" are made, device_model.py what is learned.

    own device          about 200 numbers, learned only from the same person's earlier plays (September 2025 to April 2026)
    learned centrally   the same numbers for everybody, learned in one place from the learners. The rival of learning together
    central then own   the device goes on from those numbers with its own plays

The rival is today's engine with today's rule for likes: a liked song counts as a song of the visit (site/src/memory.ts), and so
does every song here. The other half of that rule, songs that are skipped, cannot be tested: the data has no skips.

The gate, written before the first look at the tuning months: after an Indian song "own device" is at least 0.5 points better
than today, and the whole range, corrected for the number of ideas, is above 0. The same where the album changes.
A line of its own says what happens to songs that the person had not played before. The site wants to show new songs, so a gain only
on known songs is not a win for it: worth building only if there too the whole corrected range is above 0.

The settings were chosen without the tuning months: learned from September to January, asked about February to April. About 50
variants were compared there. They are not counted below, because they did not see the months that the gate reads.
"""

from __future__ import annotations

import numpy as np

from .. import device_data, device_model, device_study, limits
from . import Experiment, Outcome, Room

TODAY, OWN, CENTRAL, BOTH = "today", "own device", "learned centrally", "central then own"
PLAIN = " without sound"
MAIN, CHANGE, NEW = "Indian", "Indian: album changes", "Indian: never played before"


def ways(turn: device_study.Turn, plain: device_study.Turn, s: dict) -> dict:
    out = {TODAY: turn.test.today}
    for name, t in (("", turn), (PLAIN, plain)):
        out[OWN + name] = t.right(t.start, s["ridge own"])
        shared = device_model.learn(t.learners, t.start, s["ridge central"], mean=True)
        if not name:
            out[CENTRAL] = t.right(shared)
        out[BOTH + name] = t.right(shared, s["ridge after central"])
    return out


def run(room: Room) -> Outcome:
    s = room.settings
    all_ = device_data.collect(EXPERIMENT.data, s["foreign"], s["most"], s["test"], room.log)
    numbers: dict = {}
    leads = {}
    for foreign in (False, True):
        turns = [device_study.Turn(all_, k, foreign=foreign) for k in range(5)]
        found = [ways(t, device_study.Turn(all_, t.k, ("sound",), foreign=foreign), s) for t in turns]
        sheet = device_study.sheet(turns, found)
        # Written after the first look, only to explain: a third of the people asked have no earlier plays, and nothing changes for them.
        sheet.taught = np.concatenate([np.isin(t.test.listener, list(t.own)) for t in turns])
        plays = [x.moments for t in turns for x in t.own.values()]
        asked = [int(who) in t.own for t in turns for who in np.unique(t.test.listener)]
        side = "international" if foreign else "Indian"
        numbers[f"{side}: learning"] = {
            "columns": len(turns[0].traits.names),
            "learners in a turn at least": min(len(t.learners) for t in turns),
            "learners in a turn at most": max(len(t.learners) for t in turns),
            "moments of the middle person": int(sorted(plays)[len(plays) // 2]),
            "asked people with earlier plays": round(100 * float(np.mean(asked)), 1),
        }
        parts = [p for p in sheet.parts() if p.startswith(side)]
        numbers |= sheet.numbers(TODAY, parts)
        same = [(t.right(t.start) == t.test.today).mean() for t in turns]
        numbers[f"{side}: learning"]["same as today before learning"] = round(100 * float(sum(same)) / 5, 2)
        for part in parts:
            leads |= sheet.leads(part, TODAY)
            leads |= {k: v for k, v in sheet.leads(part, OWN + PLAIN).items() if f": {OWN} over" in k}
        room.log(f"{side} songs are done")
        limits.free()
    return Outcome(numbers, leads)


EXPERIMENT = Experiment(
    name="device",
    family="after an Indian song",
    question="Do picks get better if a small model on the visitor's own device learns from their earlier plays?",
    data="order",
    gate=(f"{MAIN}: {OWN} over {TODAY}", f"{CHANGE}: {OWN} over {TODAY}"),
    least=0.5,
    run=run,
    settings={"foreign": 2000, "most": 50, "test": 60, "ridge own": 20, "ridge central": 10, "ridge after central": 10},
    tried=10,  # five ways, for Indian and for international songs
)
