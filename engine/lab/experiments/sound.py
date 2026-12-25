"""Can sound facts of AcousticBrainz be used for our songs? The tests are in sound.py and order_sound.py, the rules in sound.RULES.

It has no gate on listeners, because it does not choose songs. The shipped lists of next songs are used here only to ask if a
value means something to listeners. Nothing is learned from them, and no value goes from here into a test on listeners.
"""

from __future__ import annotations

from nextsong.lines import json_lines

from .. import data, order_sound, sound
from ..sound_fetch import SOUND
from . import Experiment, Outcome, Room

FILES = {"counts.jsonl": "e5950ea0b3", "low.jsonl": "ffa3c07c73", "high.jsonl": "f8c711ac9a"}


def run(room: Room) -> Outcome:
    for file, wanted in room.settings["files"].items():
        if data.checksum(SOUND / file)[:10] != wanted:
            raise data.Wrong(f"{SOUND / file} is not the file of this experiment")
    numbers = sound.study(room.log)
    heard = room.load()
    facts = json_lines(data.folder(EXPERIMENT.data) / "songs.jsonl")
    return Outcome(numbers | {"next song": order_sound.study(heard.plays, facts, room.log)}, {})


EXPERIMENT = Experiment(
    name="sound",
    family="what sound facts say",
    question="How many of our songs have sound facts, and which of them can be trusted?",
    data="order",
    gate=(),
    run=run,
    settings={"rules": sound.RULES, "files": FILES, "months": order_sound.MONTHS},
)
