"""The written log of every look at listeners who play the strangers, looks.jsonl, in git.

Who tries many ideas on the same months finds one that wins by luck. So every idea is written down before its result is
known, and the gate (gates.py) asks for a clearer lead the more ideas there were.

    tune   May to July 2026. Look as often as you like, but every variant counts as an idea.
    check  August to December 2026. One look for each finished idea, and only after it passed on the tuning months.

An idea is one experiment with one group of settings. "tried" says how many variants one line stands for. A repeat of a known
result has 0, because nothing may be changed because of it.
"""

from __future__ import annotations

import hashlib
import json
import time
from dataclasses import dataclass
from pathlib import Path

FILE = Path(__file__).resolve().parent / "looks.jsonl"


class Refused(Exception):
    """This look is not allowed."""


@dataclass(frozen=True)
class Permit:
    """Opens the check months in data.load. Made only by permit(), after the look was written down."""

    experiment: str
    settings: str


def settings_name(settings: dict) -> str:
    return hashlib.sha256(json.dumps(settings, sort_keys=True).encode()).hexdigest()[:10]


def read(file: Path | None = None) -> list[dict]:
    file = file or FILE
    return [json.loads(row) for row in file.read_text(encoding="utf8").split("\n") if row] if file.exists() else []


def write(line: dict, file: Path | None = None) -> None:
    with (file or FILE).open("a", encoding="utf8") as f:
        f.write(json.dumps(line, ensure_ascii=False) + "\n")


def _line(e, months: str, version: str, tried: int, why: str) -> dict:
    when = time.strftime("%Y-%m-%d", time.gmtime())
    return {"when": when, "months": months, "family": e.family, "experiment": e.name, "settings": settings_name(e.settings), "data": version, "tried": tried, "why": why}


def _same(line: dict, e, months: str) -> bool:
    return (line["months"], line["experiment"], line["settings"]) == (months, e.name, settings_name(e.settings))


def tuning(e, version: str, file: Path | None = None) -> None:
    """Writes down a look at the tuning months. The same idea is written once for each data set."""
    before = [x for x in read(file) if _same(x, e, "tune")]
    if any(x["data"] == version for x in before):
        return
    write(_line(e, "tune", version, 0 if e.repeats or before else e.tried, f"repeats {e.repeats}" if e.repeats else e.question), file)


def permit(e, version: str, why: str, passed: bool, again: bool = False, file: Path | None = None) -> Permit:
    """Allows one look at the check months and writes it down first, so that a run that stops half way counts too."""
    if not why.strip():
        raise Refused("say why, in one sentence")
    if "check" not in e.months:
        raise Refused(f"{e.name} does not ask for the check months")
    if not passed:
        raise Refused(f"{e.name} has not passed its gate on the tuning months with these settings and this data")
    before = [x for x in read(file) if x["months"] == "check" and x["experiment"] == e.name]
    if before and not again:
        raise Refused(f"{e.name} had its look on {before[0]['when']}. Only a repeat with the same settings is allowed (--again), and nothing may be changed because of it")
    if again and not any(_same(x, e, "check") for x in before):
        raise Refused("this is no repeat: these settings never had a look")
    write(_line(e, "check", version, 0 if again else e.tried, f"a repeat: {why}" if again else why), file)
    return Permit(e.name, settings_name(e.settings))


def ideas(lines: list[dict], months: str, family: str) -> int:
    """How many ideas the gate has to count. On the check months those of all families, because the listeners are the same."""
    return max(1, sum(x["tried"] for x in lines if x["months"] == months and (months == "check" or x["family"] == family)))
