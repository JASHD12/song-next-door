"""Is the order of order.py better than today's for real listeners? What is measured stands in order_exam.py.

The gate was written before the first run: in both questions, against today's order and against chance, the whole range is
above 0. "tried" counts every variant that was looked at while the prices, the lists and the weights were chosen by hand.
"""

from __future__ import annotations

import json

from nextsong.lines import json_lines

from .. import data, limits
from ..order import BAN, PLACES, TEMPO, YEARS, Way
from ..order_exam import EACH, LEARN, PLAIN, VISITS, leads, summary, together, turn
from . import Experiment, Outcome, Room

LISTS = (*PLAIN, "lists")
# name: (what it knows, weight of the smooth steps, weight of today's order, may a singer come twice in a row)
WAYS = {
    "facts": (PLAIN, 0, 0.3, False),
    "facts and smooth": (PLAIN, 0.5, 0.5, False),
    "lists": (LISTS, 0, 0.3, False),
    "lists and smooth": (LISTS, 0.5, 0.5, False),
    # Only to understand the result. The first one hardly changes today's order: it moves only songs whose singer would come
    # twice in a row. The other two break the owner's rule about that.
    "today with singers apart": (PLAIN, 0, 100, False),
    "facts with singers free": (PLAIN, 0, 0.3, True),
    "lists with singers free": (LISTS, 0, 0.3, True),
}
CHOSEN = "lists"  # the best one in the question "visit"


def run(room: Room) -> Outcome:
    heard = room.load()
    # data.load gives only what the engine reads. The years and languages of this data set are open facts, see order_data.py.
    facts = json_lines(data.folder(EXPERIMENT.data) / "songs.jsonl")
    ways = {name: Way(tuple(use), smooth, front, ban=0 if free else BAN) for name, (use, smooth, front, free) in room.settings["ways"].items()}
    turns, prices = [], {}
    for k, split in enumerate(heard.splits()):
        sheets, learned = turn(heard.plays, facts, split, None, ways, room.log)
        turns.append(sheets)
        prices[f"turn {k + 1}"] = {name: json.loads(json.dumps(p)) for name, p in learned.items()}
        limits.free()
    sheets = together(turns)
    found = {}
    for kind, sheet in sheets.items():
        for way in ways:
            for name, against in (("chance", None), ("today", "today")):
                found[f"{kind}: {way} over {name}"] = leads(sheet, way, against) / 100
    return Outcome(summary(sheets, list(ways)) | {"prices": prices}, found)


EXPERIMENT = Experiment(
    name="order",
    family="order of a playlist",
    question="Do songs that listeners play one after the other stand closer together in a learned order than in today's?",
    data="order",
    gate=tuple(f"{kind}: {CHOSEN} over {name}" for kind in ("visit", "mix") for name in ("today", "chance")),
    run=run,
    settings={
        "ways": {k: [list(v[0]), *v[1:]] for k, v in WAYS.items()},
        "years": list(YEARS),
        "tempo": list(TEMPO),
        "places": list(PLACES),
        "months": LEARN,
        "visits": VISITS,
        "each": EACH,
    },
    tried=31,
)
