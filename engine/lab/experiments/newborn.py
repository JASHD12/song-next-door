"""Do vectors made from text, facts and sound give better next songs for a song that nobody has played than today's rule?
What is measured, and how the vectors are learned, stands in new_songs.py.

Real songs choose their share among themselves, and that share was 0: a lead of 0.00 that says nothing. The lines "with the share of
hidden songs" were added after the look at the tuning months, because they show what a visitor would get. They only make the
judgement harder, they are not a new idea.

The gate was written before the first look at the tuning months: the vectors from text and facts, mixed with today's rule,
beat today's rule for hidden songs. Sound is not in them, because in the practice it added nothing that was clear. "real" songs are few;
their lead stands beside it and must not be below 0 if this is ever to be used. Settings were chosen in the practice months
(seq_data.practice_split), not on these.
"""

from __future__ import annotations

from dataclasses import asdict
from functools import partial

import numpy as np

from nextsong.lines import json_lines

from .. import data, limits, seq_data
from ..looks import settings_name
from ..new_songs import INPUTS, RULE, Net, sounds, text_vectors, turn
from ..seq_exam import SHARES, mean, points, together
from . import Experiment, Outcome, Room

ALL = "text facts sound"
CHOSEN = "text and facts"
WAYS = {"text": ("text",), "facts": ("facts",), "text and facts": ("text", "facts"), ALL: INPUTS}


def turn_name(settings: dict, version: str, months: str, k: int) -> str:
    """Under this name a turn is kept in LAB_SEQ. new_people.py reads it there."""
    return settings_name({"newborn": settings, "data": version, "months": months, "turn": k})


def run(room: Room) -> Outcome:
    s = room.settings
    heard = room.load()
    facts = json_lines(data.folder(EXPERIMENT.data) / "songs.jsonl")  # open facts with years, see experiments/order.py
    inputs = {"text": text_vectors(), "sound": sounds(len(facts))}
    ways = {name: tuple(use) for name, use in s["ways"].items()}
    turns = []
    for k, split in enumerate(heard.splits()):
        turns.append(seq_data.once(turn_name(s, heard.version, heard.months, k), partial(turn, heard.plays, facts, split, inputs, ways, Net(**s["net"]), room.log)))
        room.log(f"turn {k + 1} of 5")
        limits.free()
    return outcome(turns, list(ways))


def outcome(turns: list[dict], ways: list[str]) -> Outcome:
    found, leads, before = {}, {}, {}
    for kind in ("hidden", "real"):
        all_, chosen = together([t[kind] for t in turns], ways, "rule")
        one: dict = {"moments": len(all_.listener), "listeners": len(np.unique(all_.listener)), "share of the vectors": chosen}
        if kind == "hidden":
            before = chosen
        else:  # on the site the share could only come from hidden songs
            for way in ways:
                rows = [t[kind].hits[way][SHARES.index(share)] for t, share in zip(turns, before[way], strict=True)]
                all_.hits[f"{way} and rule with the share of hidden songs"] = np.concatenate(rows)
        for name, hit in all_.hits.items():
            one[name] = {}
            for part, keep in (("all", None), ("Indian", ~all_.foreign), ("international", all_.foreign)):
                mine, rule = mean(hit, all_, keep), mean(all_.hits[RULE], all_, keep)
                if len(mine) < 20:
                    continue
                one[name][part] = dict(zip(("right", "low", "high"), points(mine), strict=True))
                if name != RULE:
                    one[name][part] |= dict(zip(("lead", "lead low", "lead high"), points(mine - rule), strict=True))
                    leads[f"{kind}: {name} over {RULE}" + ("" if part == "all" else f": {part} songs")] = mine - rule
        found[kind] = one
    return Outcome(found, leads)


EXPERIMENT = Experiment(
    name="newborn",
    family="a song that nobody had played before",
    question="Do vectors from text, facts and sound, trained by contrast, find better next songs for a song without plays than today's rule?",
    data="order",
    gate=(f"hidden: {CHOSEN} and rule over {RULE}",),
    run=run,
    settings={"ways": {k: list(v) for k, v in WAYS.items()}, "net": asdict(Net()), "shares": list(SHARES)},
    tried=8,  # four sets of inputs, each alone and mixed
)
