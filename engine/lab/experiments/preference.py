"""Does the sequence model get better when it learns, in a second training, that the song really played next is better than some
songs that today's engine ranks high after the same one? The losses stand in seq_model.Liked: Softmax-DPO, and BPR as the older rival.

Rival is the same second training with the normal loss, so more training alone cannot win. Same first model, same visits, same
number of rounds. "By chance" draws the worse songs from all songs, as in the paper.

The gate was written before the first look at the tuning months: the lists of the s-dpo model, mixed with the engine, beat both
those of the normal loss and the engine alone.

Settings come from the practice (docs/lab-sequence-practice.json). There every second training against hard songs made the model alone
much worse, and beta 3 was the least bad.

The family counts the tries at this question. Leads over the engine are one more try to beat the engine: whoever wants to use
them reads them with the count of the family "after an Indian song", where the experiment `sequence` stands (docs/RESULTS.md).
"""

from __future__ import annotations

from functools import partial

import numpy as np

from .. import limits, seq_data
from ..looks import settings_name
from ..seq_exam import ENGINE, SHARES, mean, table, together
from . import Experiment, Outcome, Room
from .sequence import PAGE, SHAPE, TRAINING, tested
from .world import site_songs

NORMAL, DPO, CHANCE, BPR = "normal", "s-dpo", "s-dpo by chance", "bpr"
THEN = {
    NORMAL: {"loss": "normal", "beta": 1.0, "against": 8, "among": 30, "rounds": 2, "rate": 3e-4},
    DPO: {"loss": "s-dpo", "beta": 3.0, "against": 8, "among": 30, "rounds": 2, "rate": 3e-4},
    CHANCE: {"loss": "s-dpo", "beta": 1.0, "against": 8, "among": 0, "rounds": 2, "rate": 3e-4},
    BPR: {"loss": "bpr", "beta": 1.0, "against": 8, "among": 30, "rounds": 2, "rate": 3e-4},
}


def answers(made: seq_data.Made, s: dict, log) -> dict[str, dict]:
    from ..seq_run import said

    return {name: said(made, s["shape"], s["training"] | {"seed": s["seed"]}, log, then) for name, then in s["then"].items()}


def run(room: Room) -> Outcome:
    s = room.settings
    body = site_songs(s["site"])
    turns = []
    for k in range(1, 6):
        made = seq_data.make("world", str(k), body, s["page"], room.permit, room.log)
        asked = partial(answers, made, s, room.log)
        turns.append(seq_data.once(settings_name({"exam": s, "turn": made.folder.name}), partial(tested, made, asked, False)))
        room.log(f"turn {k} of 5: {len(made.moments.target):,} moments")
        del made, asked
        limits.free()
    return outcome(turns, list(s["then"]))


def outcome(turns: list, names: list[str]) -> Outcome:
    all_, chosen = together(turns, [n for m in names for n in (m, f"{m} lists")])
    found = table(all_) | {"share of the model": chosen, "moments": len(all_.listener), "listeners": len(np.unique(all_.listener))}
    leads = {}
    for name in names:
        for way in (name, f"{name} and engine", f"{name} lists", f"{name} lists and engine"):
            mine = mean(all_.hits[way], all_)
            leads[f"{way} over {ENGINE}"] = mine - mean(all_.hits[ENGINE], all_)
            if name != NORMAL:
                leads[f"{way} over {way.replace(name, NORMAL)}"] = mine - mean(all_.hits[way.replace(name, NORMAL)], all_)
    return Outcome(found, leads)


EXPERIMENT = Experiment(
    name="preference",
    family="hard songs of the engine as the worse choice",
    question="Does a second training against songs that today's engine ranks high (Softmax-DPO, BPR) help the sequence model more than the normal loss?",
    data="world",
    gate=(f"{DPO} lists and engine over {NORMAL} lists and engine", f"{DPO} lists and engine over {ENGINE}"),
    run=run,
    settings={"page": PAGE, "site": "17e7869f99", "shape": SHAPE, "training": TRAINING, "seed": 1, "then": THEN, "shares": list(SHARES)},
    tried=12,  # three ways to learn, each: the model and its lists, alone and mixed
)
