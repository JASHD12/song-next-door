"""The gates. They read stored result files (results/) and the log of looks, never the data, so anybody can check them.

A lead passes if its whole range is above 0 and, if the experiment names a "least", if it is at least that large.
The range is a 95% range for one idea. For n ideas it is wider: 1 - 0.05 / n
(Bonferroni), so that the chance of being fooled once in all of them stays at 5%. n is counted from looks.jsonl.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import looks

RESULTS = Path(__file__).resolve().parent / "results"
IDEAS = (1, 2, 5, 10, 20, 50, 100)  # a result file has a range for each of these numbers of ideas
ROUNDS = 100_000


def ranges(values: np.ndarray, rounds: int = ROUNDS, seed: int = 1) -> dict:
    """values: one difference for each listener. Listeners are drawn again and again, as in trial.spread, but often enough
    for ranges of 99.95%."""
    if len(values) < 20:
        raise ValueError("fewer than 20 listeners say nothing")
    rng, draws = np.random.default_rng(seed), []
    for start in range(0, rounds, 1000):
        draws.append(values[rng.integers(0, len(values), (min(1000, rounds - start), len(values)), dtype=np.int32)].mean(axis=1))
    all_ = np.concatenate(draws)
    low, high = (np.quantile(all_, side) for side in ([0.025 / n for n in IDEAS], [1 - 0.025 / n for n in IDEAS]))
    points = {str(n): [round(100 * float(a), 3), round(100 * float(b), 3)] for n, a, b in zip(IDEAS, low, high, strict=True)}
    return {"listeners": len(values), "lead": round(100 * float(values.mean()), 3), "ranges": points}


def range_for(lead: dict, ideas: int) -> list[float]:
    """The stored range for this many ideas, or for the next larger number."""
    for n in IDEAS:
        if n >= ideas:
            return lead["ranges"][str(n)]
    raise looks.Refused(f"{ideas} ideas were tried on these months. That is too many for them: take months that nobody has seen")


def judge(result: dict, lines: list[dict]) -> dict:
    """{"passed", "ideas", "leads": {name: [lead, low, high]}, "why"}"""
    ideas = looks.ideas(lines, result["months"], result["family"])
    said = {name: [result["leads"][name]["lead"], *range_for(result["leads"][name], ideas)] for name in result["gate"]}
    weak = [name for name, (_, low, _) in said.items() if not low > 0]
    small = [name for name, (lead, _, _) in said.items() if "least" in result and lead < result["least"]]
    why = (["no clear lead: " + ", ".join(weak)] if weak else []) + ([f"smaller than {result['least']}: " + ", ".join(small)] if small else [])
    return {"passed": bool(said) and not weak and not small, "ideas": ideas, "leads": said, "why": "; ".join(why) if said else "it has no gate"}


def file_of(name: str, months: str, folder: Path | None = None) -> Path:
    return (folder or RESULTS) / f"{name}-{months}.json"


def read(name: str, months: str, folder: Path | None = None) -> dict | None:
    file = file_of(name, months, folder)
    return json.loads(file.read_text(encoding="utf8")) if file.exists() else None


def every(folder: Path | None = None) -> list[dict]:
    return [json.loads(f.read_text(encoding="utf8")) for f in sorted((folder or RESULTS).glob("*.json"))]


def faults(results: list[dict], lines: list[dict], versions: set[str]) -> list[str]:
    """What must not happen: a result without a written look, from unknown data, or from the check months before the tuning months."""
    out = []
    for r in results:
        name = f"{r['experiment']}-{r['months']}"
        if not any(
            (x["experiment"], x["months"], x["settings"], x["data"]) == (r["experiment"], r["months"], looks.settings_name(r["settings"]), r["data"]["version"]) for x in lines
        ):
            out.append(f"{name}: no look like this is written in looks.jsonl")
        if r["data"]["version"] not in versions:
            out.append(f"{name}: data.json does not know the data {r['data']['version']}")
        if r["months"] == "check" and not any(o["experiment"] == r["experiment"] and o["months"] == "tune" and o["settings"] == r["settings"] for o in results):
            out.append(f"{name}: there is no result of the tuning months with the same settings")
    return out
