"""Today's engine against its simplest rivals, after an international song. Not new: it proves that the lab measures like the engine's own test.

docs/RESULTS.md, "International songs", has these numbers for the tuning months, first without and then with the rule that
only foreign songs of the visit count after a foreign one. Its main table is about the check months. They had their look, so they stay
closed here.
"""

from __future__ import annotations

import pickle
import subprocess
from collections.abc import Callable

import numpy as np

from nextsong import world_gate
from nextsong.trial import per_listener, spread

from .. import data, limits, track, world_pages
from . import Experiment, Known, Outcome, Room

ENGINE, OLD, POPULAR, ARTIST = "engine", "engine before the rule", "most played", "same artist"
NAMES = {world_gate.NOW: ENGINE, OLD: OLD, world_gate.POPULAR: POPULAR, world_gate.ARTIST: ARTIST}


def points(values: np.ndarray) -> list[float]:
    return [round(100 * x, 2) + 0.0 for x in spread(values)]


def numbers(exam: world_gate.Exam) -> tuple[dict, Callable[[str, str], np.ndarray]]:
    """The numbers as docs/RESULTS.md gives them, and the lead of one way over another for each listener."""

    def of(name: str, keep: np.ndarray | None = None) -> np.ndarray:
        return per_listener(exam.hits[next(k for k, v in NAMES.items() if v == name)].astype(float), exam, keep)[1]

    out: dict = {"moments": len(exam.listener), "listeners": len(of(ENGINE))}
    change = ~exam.same_film
    for name in NAMES.values():
        right, low, high = points(of(name))
        out[name] = {"right": right, "low": low, "high": high, "album changes": round(100 * float(of(name, change).mean()), 2)}
    for a, b in ((ENGINE, POPULAR), (ENGINE, ARTIST), (OLD, POPULAR), (OLD, ARTIST), (ENGINE, OLD)):
        lead, low, high = points(of(a) - of(b))
        out[f"{a} over {b}"] = {"lead": lead, "low": low, "high": high}
    return out, lambda a, b: of(a) - of(b)


def site_songs(version: str) -> str:
    """The song list of a version of the site. The repo keeps only the last two, git has the others."""
    path = f"site/public/data/{version}/songs.json"
    if (data.HOME / path).exists():
        return str(data.HOME / path)

    def git(*words: str) -> bytes:
        return subprocess.run(["git", "-C", str(data.HOME), *words], capture_output=True, check=True).stdout

    last = git("log", "--all", "--diff-filter=ACMRT", "--format=%H", "-1", "--", path).decode().strip()
    if not last:
        raise data.Wrong(f"neither the repo nor its history has {path}")
    kept = track.folder() / f"songs-{version}.json"
    kept.parent.mkdir(parents=True, exist_ok=True)
    kept.write_bytes(git("show", f"{last}:{path}"))
    return str(kept)


def run(room: Room) -> Outcome:
    s = room.settings
    body = site_songs(s["site"])
    pages = world_pages.all_before("world", body, s["songs"])
    room.log("the five pages without foreign songs are made")
    heard = room.load()
    world_pages.number(heard.facts, body)
    exams = []
    for k, split in enumerate(heard.splits()):
        before = pickle.loads(pages[k])  # made by our own process a minute ago
        pages[k] = b""
        turn = world_pages.Turn(heard.plays, heard.facts, split, before, s["songs"], s["foreign"])
        exam = turn.exam(True)
        _, target, _, visits = turn.moments(True)
        exam.hits[OLD] = np.array([t in found for t, found in zip(target.tolist(), turn.without_rule(visits), strict=True)], bool)
        exam.foreign_picks[OLD] = 0.0  # not measured
        exams.append(exam)
        room.log(f"turn {k + 1} of 5: {len(exam.listener):,} moments")
        del turn, before
        limits.free()
    found, lead = numbers(world_gate.together(exams))
    return Outcome(found, {f"{ENGINE} over {x}": lead(ENGINE, x) for x in (POPULAR, ARTIST, OLD)})


_BEFORE = "On the tuning months the picks after a foreign song had 14.78% with a lead of 2.88 (2.03 to 3.75), before the rule."
_RULE = "After a foreign song only foreign ones count; that made +0.10 (−0.03 to +0.22) on the tuning months."
EXPERIMENT = Experiment(
    name="world",
    family="after an international song",
    question="Does today's engine beat popular songs and songs by the same artist after an international song?",
    data="world",
    gate=(f"{ENGINE} over {POPULAR}", f"{ENGINE} over {ARTIST}"),
    run=run,
    # site: the version before the international songs came in, because their places were what the test decided
    settings={"songs": world_pages.SONGS, "foreign": world_pages.FOREIGN, "site": "17e7869f99"},
    repeats='docs/RESULTS.md, "International songs"',
    known=(
        Known(f"{OLD}/right", 14.78, _BEFORE),
        Known(f"{OLD} over {ARTIST}/lead", 2.88, _BEFORE),
        Known(f"{OLD} over {ARTIST}/low", 2.03, _BEFORE),
        Known(f"{OLD} over {ARTIST}/high", 3.75, _BEFORE),
        Known(f"{ENGINE} over {OLD}/lead", 0.10, _RULE),
        Known(f"{ENGINE} over {OLD}/low", -0.03, _RULE),
        Known(f"{ENGINE} over {OLD}/high", 0.22, _RULE),
    ),
)
