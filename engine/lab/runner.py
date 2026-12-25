"""Runs an experiment: data, look, run, gate numbers, result file, MLflow. The same steps for every experiment."""

from __future__ import annotations

import hashlib
import json
import platform
import resource
import tempfile
import time
from functools import partial
from importlib.metadata import version
from pathlib import Path

from . import data, gates, limits, looks, track
from .experiments import Experiment, Room

ENGINE = Path(__file__).resolve().parent.parent
NEAR = 0.2  # as in nextsong/report.py: processors round differently


def code() -> str:
    """The engine's code and hand-made lists as one short name. A result says with which engine it was measured."""
    sums = {f.name: data.checksum(f) for f in sorted((ENGINE / "nextsong").iterdir()) if f.suffix in (".py", ".tsv", ".json")}
    return hashlib.sha256(json.dumps(sums).encode()).hexdigest()[:10]


def value(numbers: dict, path: str) -> float:
    for part in path.split("/"):
        numbers = numbers[part]
    return numbers


def _known(e: Experiment, numbers: dict) -> list[dict]:
    out = []
    for k in e.known:
        now = value(numbers, k.path)
        off = round(now - k.value, 2) + 0.0
        out.append({"number": k.path, "document": k.value, "here": now, "difference": off, "fits": abs(off) <= k.near + 1e-9, "quote": k.quote})
    return out


def _memory() -> float:
    """The most memory of one process, in GB. Those that the run started count too, but not added up."""
    return max(limits.highest(), round(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss / 1e6, 2))


def measure(e: Experiment, permit: looks.Permit | None, log=print) -> dict:
    """The result as it is stored. It holds no time and no place, so the same run gives the same file again."""
    version_ = data.check(e.data)
    found = e.run(Room(e.settings, log, partial(data.load, e.data, permit), permit))
    missing = [g for g in e.gate if g not in found.leads]
    if missing:
        raise ValueError(f"the gate asks for leads that the run did not return: {missing}")
    return {
        "experiment": e.name,
        "family": e.family,
        "months": "check" if permit else "tune",
        "question": e.question,
        "data": {"name": e.data, "version": version_},
        "engine": code(),
        "settings": e.settings,
        "tools": {"python": platform.python_version()} | {k: version(k) for k in ("numpy", "scipy", "pyarrow")},
        "gate": list(e.gate),
        **({"least": e.least} if e.least else {}),
        "leads": {name: gates.ranges(values) for name, values in found.leads.items()},
        "numbers": found.numbers,
        "known": _known(e, found.numbers),
    }


def _permit(e: Experiment, why: str, again: bool) -> looks.Permit:
    version_, before = data.check(e.data), gates.read(e.name, "tune")
    fits = before is not None and before["settings"] == e.settings and before["data"]["version"] == version_
    return looks.permit(e, version_, why, bool(fits and gates.judge(before, looks.read())["passed"]), again)


def run(e: Experiment, months: str = "tune", why: str = "", again: bool = False, save: bool = True, log=print) -> dict:
    """save: replaces the stored result. Without it the stored one stays, and the caller compares."""
    if months == "check":
        permit = _permit(e, why, again)
    else:
        permit = None
        looks.tuning(e, data.check(e.data))
    start = time.time()
    with track.tracked(e.family, e.name, e.settings, {"months": months, "data": data.check(e.data), "engine": code()}) as run_:
        result = measure(e, permit, log)
        run_.metrics(result["numbers"] | {"gate": {k: {"lead": v["lead"], "low": v["ranges"]["1"][0], "high": v["ranges"]["1"][1]} for k, v in result["leads"].items()}})
        run_.metrics({"seconds": round(time.time() - start), "memory GB": _memory()})
        with tempfile.TemporaryDirectory() as folder:
            file = gates.file_of(e.name, months, Path(folder))
            file.write_text(text(result), encoding="utf8")
            run_.file(file)
    if save:
        gates.RESULTS.mkdir(exist_ok=True)
        gates.file_of(e.name, months).write_text(text(result), encoding="utf8")
    log(f"{time.time() - start:.0f} seconds, at most {_memory()} GB")
    return result


def text(result: dict) -> str:
    return json.dumps(result, ensure_ascii=False, indent=1) + "\n"


def differences(old: dict, new: dict, near: float = NEAR) -> list[str]:
    """What a repeat found otherwise: counts must be equal, percentages may move a little."""
    out = [f"{k}: {old[k]} -> {new[k]}" for k in ("data", "settings", "gate") if old[k] != new[k]]
    out += [f"least: {old.get('least', 0)} -> {new.get('least', 0)}"] if old.get("least", 0) != new.get("least", 0) else []
    a, b = (track.flat({"numbers": r["numbers"], "leads": r["leads"]}) for r in (old, new))
    for k in sorted(a.keys() | b.keys()):
        x, y = a.get(k), b.get(k)
        if x is None or y is None or abs(x - y) > (0 if isinstance(x, int) else near + 1e-9):
            out.append(f"{k}: {x} -> {y}")
    return out
