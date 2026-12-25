"""The pupil in the same test as the big models: its forms go through the real code of the site (tools/ask/contest.ts), then `evals.score` marks them.

    python -m pupil test runs/<run>                          the tuning half
    python -m pupil test runs/<run> --half check --why "…"   the 74 wishes of the check half that code can mark. Once for each run; it is written down
    python -m pupil test --rules                             the same way with the rules' forms: must give what the contest gave

The gate was fixed on 25 December 2026, before any training. It is GATE below, and README.md says it in words.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

from evals import contest, golden, score
from evals.facts import REPO, load

from .job.train import form

ANSWERS = contest.HERE / "answers"
# All on the check half, in points of a hundred, on the marked wishes. "low": the lower end of the 95% range of the difference
GATE = {
    "learned": {"over_base": 10, "over_base_low": 0, "over_rules_low": 0},
    "demo": {"right": 70, "right_each_speech": 55, "no_form_share": 0.02},  # and "learned", and nothing that must be 0
    "site": {"over_gemma_low": -5, "right_each_speech": 80},  # and "demo"
}


def plans(run: Path, who: str, wanted: set[int]) -> tuple[list[dict], int]:
    """Its forms, and how many answers were none. Such a wish counts as failed: an empty list is no form for `cleanPlan`."""
    said = [json.loads(x) for x in (run / f"{who}-exam.jsonl").read_text(encoding="utf-8").splitlines()]
    out = [{"n": x["n"], "plan": got if (got := form(x["said"])) is not None else []} for x in said if x["n"] in wanted]
    if {x["n"] for x in out} != wanted:
        raise SystemExit("answers are missing: they belong to another exam")
    return out, sum(x["plan"] == [] for x in out)


def through_the_site(name: str, wishes: list[dict], forms: list[dict], keep: Path | None = None) -> tuple[str, dict[int, dict]]:
    """The answers that visitors would get with these forms, without a model that chooses or speaks."""
    with tempfile.TemporaryDirectory() as t:
        asked, given, out = (Path(t) / f for f in ("wishes.jsonl", "plans.jsonl", "out.jsonl"))
        asked.write_text("".join(json.dumps({"n": w["n"], "text": w["text"]}, ensure_ascii=False) + "\n" for w in wishes), encoding="utf-8")
        given.write_text("".join(json.dumps(p, ensure_ascii=False) + "\n" for p in forms), encoding="utf-8")
        done = subprocess.run(["npm", "run", "-s", "ask-contest", "--", "--plans", given, "--wishes", asked, "--out", out], cwd=REPO, capture_output=True, text=True)
        if done.returncode or not out.exists():
            raise SystemExit(f"tools/ask/contest.ts failed: {(done.stdout + done.stderr)[-400:]}")
        head, *rest = out.read_text(encoding="utf-8").splitlines()
        body = "\n".join([json.dumps({**json.loads(head), "system": name}), *rest]) + "\n"
        out.write_text(body, encoding="utf-8")
        if keep:
            keep.write_text(body, encoding="utf-8")
        return score.read(out, load().version)


def right(sheet: score.Sheet, part: str = "all") -> float:
    mean = score.summary(sheet)["parts"][part]["right"]["mean"]
    return float(mean)


def gate(pupil: score.Sheet, base: score.Sheet, rules: score.Sheet, gemma: score.Sheet, no_form: float) -> dict:
    """What the numbers allow. Each step needs the one before it."""
    over = {name: score.compare(pupil, other)["parts"]["all"]["right"] for name, other in (("base", base), ("rules", rules), ("gemma", gemma))}
    speech = min(right(pupil, part) for part in golden.LANGS)
    g = GATE
    learned = over["base"]["lead"] >= g["learned"]["over_base"] and over["base"]["low"] > g["learned"]["over_base_low"] and over["rules"]["low"] > g["learned"]["over_rules_low"]
    demo = learned and right(pupil) >= g["demo"]["right"] and speech >= g["demo"]["right_each_speech"] and no_form <= g["demo"]["no_form_share"] and score.summary(pupil)["sound"]
    site = demo and over["gemma"]["low"] > g["site"]["over_gemma_low"] and speech >= g["site"]["right_each_speech"]
    return {"right": right(pupil), "worst_speech": speech, "no_form": no_form, "over": over, "learned": bool(learned), "demo": bool(demo), "site": bool(site)}


def rules_again() -> bool:
    """Does this way give the contest's own answers for the rules? Tuning half only, no model."""
    facts, wishes = load(), golden.half(golden.read(), "tuning")
    _, now = through_the_site("rules", wishes, contest.rules(wishes))
    _, then = score.read(ANSWERS / "tuning-rules.jsonl", facts.version)
    new, old = (score.judge("rules", a, wishes, facts) for a in (now, then))
    print(f"rules on the tuning half: {right(new):.1f} here, {right(old):.1f} in the contest")
    return [[s["id"] for s in now[n]["songs"]] for n in sorted(now)] == [[s["id"] for s in then[n]["songs"]] for n in sorted(then)]


def test(run: Path, half: str, why: str) -> dict:
    facts, wishes = load(), golden.half(golden.read(), half)
    if half == "check":
        print(f"Look number {golden.look('pupil', run.name, why)} at the check half.")
    numbers, sheets, missing = {w["n"] for w in wishes}, {}, {}
    for who in ("pupil", "base"):
        forms, missing[who] = plans(run, who, numbers)
        name, answers = through_the_site(f"{who} {run.name}", wishes, forms, run / f"{half}-{who}.jsonl")
        sheets[who] = score.judge(name, answers, wishes, facts)
    for who in ("rules", "gemma"):
        name, answers = score.read(ANSWERS / f"{half}-{who}.jsonl", facts.version)
        sheets[who] = score.judge(name, answers, wishes, facts)
    for sheet in sheets.values():
        score.show(score.summary(sheet))
    found = gate(sheets["pupil"], sheets["base"], sheets["rules"], sheets["gemma"], missing["pupil"] / len(wishes))
    body = {"run": run.name, "half": half, "no_form": missing, "gate": found, "systems": {k: score.summary(s) for k, s in sheets.items()}}
    (run / f"{half}.json").write_text(json.dumps(body, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps(found, indent=1))
    return found
