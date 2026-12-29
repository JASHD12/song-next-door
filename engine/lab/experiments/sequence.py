"""Does a small Transformer, alone or mixed with today's engine, guess the next song better? What is measured stands in seq_exam.py.

The gate was written before the first look at the tuning months: LISTS and engine, the only form that the site could take over
without anything new, beats the engine over all moments. The other forms are there to understand the result.

Settings were chosen in the practice (seq_data.py, seq_practice.py), never on the tuning months. Training is kept in LAB_SEQ,
so that a run that was stopped goes on, and a repeat needs minutes instead of hours.
"""

from __future__ import annotations

from collections.abc import Callable
from functools import partial

import numpy as np

from .. import limits, seq_data
from ..looks import settings_name
from ..seq_exam import CONTROL, ENGINE, LISTS, MODEL, SHARES, Turn, exam, mean, table, together
from . import Experiment, Outcome, Room
from .world import site_songs

PAGE = {"songs": 12_000, "foreign": 2_000, "least": 10}
SHAPE = {"size": 128, "blocks": 2, "heads": 2, "dropout": 0.2, "wide": 2.0, "longest": 32}
TRAINING = {"epochs": 6, "rate": 3e-3, "batch": 8192, "wrong": 1024, "even": 0.5, "each": 2000, "warm": 1.0}
SEEDS = (1,)


def answers(made: seq_data.Made, shape: dict, how: dict, seeds, log) -> dict[str, dict]:
    """What the models of one turn say. More than one seed: each alone, and "model" is the average of all."""
    from ..seq_run import said

    out = {str(seed): said(made, shape, how | {"seed": seed}, log) for seed in seeds}
    first = out[str(seeds[0])]
    return {MODEL: first} | {f"{MODEL} seed {s}": x for s, x in out.items() if s != str(seeds[0])}


def tested(made: seq_data.Made, answers: Callable[[], dict], slow: bool = True) -> Turn:
    return exam(made, answers(), slow)


def run(room: Room) -> Outcome:
    s = room.settings
    body = site_songs(s["site"])
    turns = []
    for k in range(1, 6):
        made = seq_data.make("world", str(k), body, s["page"], room.permit, room.log)
        asked = partial(answers, made, s["shape"], s["training"], s["seeds"], room.log)
        turns.append(seq_data.once(settings_name({"exam": s, "turn": made.folder.name}), partial(tested, made, asked)))
        room.log(f"turn {k} of 5: {len(made.moments.target):,} moments")
        del made, asked
        limits.free()
    names = [CONTROL] + [n for m in [MODEL, *(f"{MODEL} seed {x}" for x in s["seeds"][1:])] for n in (m, f"{m} lists")]
    all_, chosen = together(turns, names)
    found = table(all_) | {"share of the model": chosen, "moments": len(all_.listener), "listeners": len(np.unique(all_.listener))}
    leads = {}
    for name in all_.hits:
        if name not in (ENGINE, CONTROL):  # item-kNN lists alone are "item-kNN"
            leads[f"{name} over {ENGINE}"] = mean(all_.hits[name], all_) - mean(all_.hits[ENGINE], all_)
            if name == f"{LISTS} and engine":
                leads[f"{name} over {CONTROL} and engine"] = mean(all_.hits[name], all_) - mean(all_.hits[f"{CONTROL} and engine"], all_)
            for part, keep in (("Indian", ~all_.foreign), ("international", all_.foreign)):
                leads[f"{name} over {ENGINE}: after an {part} song"] = mean(all_.hits[name], all_, keep) - mean(all_.hits[ENGINE], all_, keep)
    return Outcome(found, leads)


EXPERIMENT = Experiment(
    name="sequence",
    # Every other try to beat the engine with a better model is counted here too, so the range is made for all of them.
    family="after an Indian song",
    question="Does a small Transformer that reads visits guess the next song better than today's engine, alone or mixed with it?",
    data="world",
    gate=(f"{LISTS} and engine over {ENGINE}",),
    run=run,
    settings={"page": PAGE, "site": "17e7869f99", "shape": SHAPE, "training": TRAINING, "seeds": list(SEEDS), "shares": list(SHARES)},
    tried=5,  # the model and its lists, each alone and mixed, and the control mixed: it could have won too
)
