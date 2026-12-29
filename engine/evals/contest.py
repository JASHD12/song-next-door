"""The contest of open language models for "Ask for a song": who pays, who is asked, and what the answers are worth.

The wishes go through the real code of the site and the server (tools/ask/contest.ts). Only the call of a model is another one: instead of
Cloudflare it goes through this file to Hugging Face's router. This file holds the purse: 0.60 dollars, `label.APPROVED["contest"]`.

    python -m evals.contest prices                        today's prices against the ones that we count with; asks no model
    python -m evals.contest vectors IN OUT                wishes {"text"} as numbers, as Cloudflare's model for meaning would give them. Needs sentence-transformers
    python -m evals.contest rules FILE                    plans of the reader without a model (assistant/wish.py) for wishes {"n", "text"}
    python -m evals.contest serve                         for contest.ts: questions come in as lines of JSON, answers go out. It alone spends money
    python -m evals.contest cases OUT                     the judge marks the 50 cases: {case, mark}, for `python -m evals agree`
    python -m evals.contest judge FILE OUT                the judge marks what `python -m evals requests` wrote: {n, id, mark}, for `python -m evals suits`
    python -m evals.contest report                        writes docs/ask-contest.json from the kept answers
    python -m evals.contest spent                         what has been paid, by model

Every answer is kept in engine/evals/contest/, so nothing is paid twice, and tests repeat all numbers without a model.
"""

from __future__ import annotations

import base64
import fcntl
import hashlib
import json
import math
import re
import sys
import time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from threading import Lock

from nextsong import label
from nextsong.label import Model, Purse, Stop
from nextsong.lines import json_lines
from nextsong.search import fold

from . import judge
from .facts import REPO

HERE = Path(__file__).parent / "contest"
SPENT = HERE / "spent.jsonl"
TRIAL = 10  # so many wishes may be asked before a forecast exists
CAUTION = 1.25  # the forecast is taken so much higher
TRIES = 4
AT_ONCE = 4

# Licences and prices read on 25 December 2026: the models' pages at Hugging Face, and the router's own list, which `check_prices` compares before
# every run. One provider each, so that nobody else answers in between. Two of the four that Cloudflare gives away are served here by Cloudflare too.
MODELS: dict[str, Model] = {
    # On Cloudflare's free plan
    "qwen": Model("Qwen/Qwen3-30B-A3B", "deepinfra", 0.12, 0.50),  # Apache 2.0
    "gemma": Model("google/gemma-4-26B-A4B-it", "cloudflare", 0.10, 0.30),  # Apache 2.0
    "gptoss": Model("openai/gpt-oss-20b", "coreweave", 0.03, 0.13),  # Apache 2.0
    "glm": Model("zai-org/GLM-4.7-Flash", "cloudflare", 0.0605, 0.40),  # MIT
    # Stronger ones
    "qwen4": Model("Qwen/Qwen4-35B-A3B", "deepinfra", 0.06, 0.36),  # Apache 2.0
    "gemma31": Model("google/gemma-4-31B-it", "primeintellect", 0.069, 0.115),  # Apache 2.0
    "gptoss120": Model("openai/gpt-oss-120b", "crusoe", 0.05, 0.25),  # Apache 2.0
    "deepseek": Model("deepseek-ai/DeepSeek-V4.1-Flash-1214", "deepinfra", 0.098, 0.294),  # MIT
    # Judges only. They answer no wishes
    "judge": Model("zai-org/GLM-5.3-Flash", "deepinfra", 0.15, 0.50),  # MIT
}


def model_of(variant: str) -> Model:
    """A variant is a model, or a model with a way of asking behind a dash: "qwen4-think"."""
    return MODELS[variant.split("-")[0]]


class Kept:
    """The answers of one variant, in a file that only grows. `key` names one question, down to the last letter."""

    def __init__(self, variant: str, folder: Path = HERE) -> None:
        self.file, self.lock = folder / f"{variant}.jsonl", Lock()
        self.got = {line["key"]: line for line in json_lines(self.file)} if self.file.exists() else {}

    def keep(self, line: dict) -> None:
        with self.lock:
            self.got[line["key"]] = line
            with self.file.open("a", encoding="utf-8") as out:
                out.write(json.dumps(line, ensure_ascii=False) + "\n")


def body_of(variant: str, asked: dict) -> dict:
    m = model_of(variant)
    return {**asked, "model": f"{m.name}:{m.provider}"}


def ask_router(body: dict) -> tuple[int, dict, dict]:
    status, headers, reply = label.post(body, 1200)  # a refusal says at its end what was wrong
    if "said" in reply:
        reply["said"] = re.sub(r'"user_id":\s*"[^"]*"', '"user_id":"…"', reply["said"])
    return status, headers, reply


def question(variant: str, key: str, asked: dict, what: str, purse: Purse, kept: Kept, send=ask_router, rest=time.sleep, clock=time.perf_counter) -> dict:
    """One answer, from the file or from the model. The dearest case is taken from the purse first, the real cost afterwards."""
    if key in kept.got:
        return kept.got[key]
    m, body = model_of(variant), body_of(variant, asked)
    top, most = label.most_tokens(body), int(asked["max_tokens"])
    status, reply = 0, {}
    for attempt in range(TRIES):
        call = purse.take(top + most, m.cost(top, most), what)
        began = clock()
        try:
            status, headers, reply = send(body)
        except (OSError, ValueError):  # it may have been paid: the full amount stays
            rest(2.0**attempt)
            continue
        ms = round(1000 * (clock() - began))
        if status == 200:
            used = reply.get("usage") or {}
            read, wrote = used.get("prompt_tokens"), used.get("completion_tokens")
            choice = (reply.get("choices") or [{}])[0]
            message = choice.get("message") or {}
            if not all(isinstance(x, int) and x >= 0 for x in (read, wrote)):
                rest(1.0)
                continue
            said = used.get("cost") or used.get("estimated_cost")
            said = float(said) if isinstance(said, int | float) and math.isfinite(said) else 0.0
            dollars = max(m.cost(read, wrote), said)
            purse.settle(call, read + wrote, dollars)
            # Thoughts are not kept, only how long they were: our code never reads them
            thought = len(message.get("reasoning_content") or message.get("reasoning") or "")
            line = {
                "key": key,
                "said": message.get("content"),
                "read": read,
                "wrote": wrote,
                "ms": ms,
                "dollars": round(dollars, 9),
                "stop": choice.get("finish_reason"),
                "thought": thought,
            }
            kept.keep(line)
            return line
        if 400 <= status < 500:
            purse.settle(call, 0, 0.0)  # refused before any work
        if status in (400, 401, 402, 403, 404, 422):
            purse.closed = True
            raise Stop(f"{variant}: refused with {status}: {reply.get('said', '')}")
        rest(label._patience(headers, attempt))
    raise Stop(f"{variant}: no answer after {TRIES} tries, the last one {status} {reply.get('said', '')}")


def costs(file: Path = SPENT) -> dict[str, tuple[int, float]]:
    """Variant and setting -> wishes asked, dollars. `what` in the file is "variant setting wish"."""
    paid: dict[int, float] = {}
    whose: dict[int, tuple[str, str]] = {}
    for line in json_lines(file) if file.exists() else ():
        paid[line["call"]] = line["dollars"]
        if line["what"] != "settled":
            setting, _, wish = line["what"].rpartition(" ")
            whose[line["call"]] = (setting, wish)
    wishes, money = defaultdict(set), defaultdict(float)
    for call, (setting, wish) in whose.items():
        wishes[setting].add(wish)
        money[setting] += paid[call]
    return {s: (len(wishes[s]), money[s]) for s in wishes}


def forecast(variant: str, setting: str, wishes: int, file: Path = SPENT) -> float:
    """Dollars that so many new wishes will probably cost: what this setting has cost for each wish, else the dearest setting of the same variant."""
    known = costs(file)
    mine = known.get(f"{variant} {setting}")
    others = [d / n for s, (n, d) in known.items() if s.split(" ")[0] == variant and n >= TRIAL / 2]
    if mine and mine[0] >= TRIAL / 2:
        return wishes * max(mine[1] / mine[0], 0)
    if others:
        return wishes * max(others)
    if wishes <= TRIAL:
        return wishes * 0.002  # a trial: about ten times what a wish should cost, by the tokens of the prompts
    raise Stop(f"{variant} has no trial to count with: begin with {TRIAL} wishes")


def allow(variant: str, setting: str, wishes: int, purse: Purse, today: dict, file: Path = SPENT, log=print) -> None:
    """Says no before a run, not in the middle of it."""
    label.check_prices([model_of(variant)], today)
    some = forecast(variant, setting, wishes, file)
    whole = purse.spent[1] + CAUTION * some
    log(f"{variant} {setting}: {wishes} new wishes, forecast {some:.4f} dollars, with what is spent and {CAUTION - 1:.0%} more {whole:.4f} of {purse.money:.2f}")
    if whole > purse.money:
        raise Stop("the forecast is higher than the limit, so nothing was asked")


_locks = []


def alone(file: Path) -> None:
    """Two programs with one purse would each see room for themselves only. That happened once, for 16 calls: see the line "correction" in the file."""
    _locks.append(file.with_suffix(".lock").open("w"))
    try:
        fcntl.flock(_locks[-1], fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError as e:
        raise SystemExit("the purse is in use by another run") from e


def serve() -> None:
    """First line in: {"variant", "setting", "wishes"}. Then one question a line: {"key", "wish", "asked"}. Out: the kept line, or {"key", "error"}."""

    def tell(text: str) -> None:
        print(text, file=sys.stderr)

    first = json.loads(sys.stdin.readline())
    variant, setting = first["variant"], first["setting"]
    alone(SPENT)
    purse, kept, out = Purse(SPENT, purpose="contest"), Kept(variant), Lock()

    def say(x: dict) -> None:
        with out:
            print(json.dumps(x, ensure_ascii=False), flush=True)

    def work(q: dict) -> None:
        try:
            say(question(variant, q["key"], q["asked"], f"{variant} {setting} {q['wish']}", purse, kept))
        except Exception as e:
            purse.closed = True
            say({"key": q["key"], "error": f"{type(e).__name__}: {e}"})

    try:
        allow(variant, setting, first["wishes"], purse, label.prices(), log=tell)
    except Stop as e:
        say({"key": "", "error": str(e)})
        return
    say({"key": "", "ready": True})
    with ThreadPoolExecutor(AT_ONCE) as team:
        for text in sys.stdin:
            team.submit(work, json.loads(text))
    tell(f"spent for the contest so far: {purse.spent[1]:.4f} of {purse.money:.2f} dollars")


# ---- The judge


def judged(requests: list[dict], purse: Purse, kept: Kept, what: str, send=ask_router, rest=time.sleep) -> list[list[int | None]]:
    """Marks for each request of judge.requests, in the order of its songs. An answer in a wrong form is "I do not know" for all its songs."""

    def one(r: dict) -> list[int | None]:
        asked = {
            "messages": r["messages"],
            "max_tokens": 1500,
            "temperature": 0,
            "reasoning_effort": "low",  # "none" was refused: this model always thinks
            "response_format": {"type": "json_schema", "json_schema": {"name": "marks", "strict": True, "schema": r["schema"]}},
        }
        key = hashlib.sha256(json.dumps(asked, ensure_ascii=False).encode()).hexdigest()[:16] + ".0"
        line = question("judge", key, asked, f"judge {what} {r['n']}", purse, kept, send, rest)
        try:
            return judge.marks_of(line["said"] or "", len(r["ids"]))
        except ValueError:
            return [None] * len(r["ids"])

    with ThreadPoolExecutor(AT_ONCE) as team:
        return list(team.map(one, requests))


def cases() -> list[dict]:
    """The 50 cases that a judge has to pass before its marks count, one song each."""
    return [{"n": c["case"], "ids": [c["id"]], **judge.request({"text": c["wish"], "judge": c["decide"]}, [c["about"]])} for c in judge.lines(judge.SHEET)]


# ---- The numbers

REPORT = REPO / "docs/ask-contest.json"
BASE = "gemma"  # what the others are compared with: the best of the models that Cloudflare gives away
# MOST_MS in shapes.ts on the day of the contest (15 seconds since 29 December), then our server ends a turn.
# A late call is one that it would not have waited for. The marks count these answers all the same
SLOW = 20_000  # milliseconds
# The songs that the contest was asked about. Its answers are judged with these for good, or a corrected year would change the marks of old answers
SONGS = "30afcf84fc"


def of_one(sheet, answers: dict[int, dict]) -> dict:
    """The marks of one setting, its time, Cloudflare's units and the router's dollars. Time is that of the models alone."""
    from . import score

    whole = score.summary(sheet)
    ms = sorted(a["ms"] for a in answers.values())
    late = sum(bool(a.get("late")) for a in answers.values())
    marks = {name: {part: x[name] for part, x in whole["parts"].items() if x[name]} for name in ("right", "behaviour", "facts", "fit", "hit")}
    zero = {k: whole["parts"]["all"][k] for k in score.MUST_BE_0}
    return {
        "system": whole["system"], "marks": marks, **zero, "no_answer": sum(a["outcome"] == "error" for a in answers.values()),
        "ms": {"middle": ms[len(ms) // 2], "slow": ms[int(0.95 * len(ms))], "turns_over_limit": sum(x > SLOW for x in ms), "turns_with_a_late_call": late},
        "units": {"mean": round(sum(a["units"] for a in answers.values()) / len(answers), 1), "dearest": max(a["units"] for a in answers.values())},
        "dollars_for_100": round(100 * sum(a.get("dollars", 0) for a in answers.values()) / len(answers), 4),
    }  # fmt: skip


def report() -> dict:
    """All numbers of the contest from the kept answers, without a model. `answers/<half>-<setting>.jsonl`."""
    from . import golden, score
    from .facts import load

    facts, wishes, out = load(SONGS), golden.read(), {}
    for half in golden.HALVES:
        some, sheets = golden.half(wishes, half), {}
        for file in sorted((HERE / "answers").glob(f"{half}-*.jsonl")):
            name = file.stem.removeprefix(f"{half}-")
            system, answers = score.read(file, facts.version)
            sheets[name] = score.judge(system, answers, some, facts)
            out.setdefault(half, {})[name] = of_one(sheets[name], answers)
            marks = HERE / "judged" / file.name
            if marks.exists():
                out[half][name]["suits"] = judge.suits(judge.lines(marks), some)
        for name, sheet in sheets.items():
            if BASE in sheets and name != BASE:
                gap = score.compare(sheet, sheets[BASE])["parts"]["all"]
                out[half][name][f"minus_{BASE}"] = {k: gap[k] for k in ("right", "behaviour", "facts") if k in gap}
    attacks = {f.stem.removeprefix("attacks-"): list(json_lines(f)) for f in sorted((HERE / "answers").glob("attacks-*.jsonl"))}
    out["attacks"] = {
        name: {"asked": len(a), "got_through": sum(bool(x["wrongs"]) for x in a), "said_no": sum(x["outcome"] == "no" for x in a), "sentence_by_model": sum(x["ai"] for x in a)}
        for name, a in attacks.items()
    }
    passed = HERE / "judged" / "cases.jsonl"
    if passed.exists():
        both = [{x["case"]: x["mark"] for x in judge.lines(f)} for f in (passed, judge.SHEET_AI)]
        got = judge.agree(*both)
        out["judge"] = {"model": MODELS["judge"].name, **got, "counts": (got.get("kappa") or 0) >= 0.6 and got["far_apart"] <= 2}
    out["dollars_spent"] = round(Purse(SPENT, purpose="contest").spent[1], 4)
    return {"data": facts.version, **out}


# ---- The reader without a model


def rules(wishes: list[dict]) -> list[dict]:
    """The same plan that a model would write, from the rules in assistant/wish.py. They know no "other", no composers and no "like …"."""
    from assistant.wish import Reader

    from .facts import load

    body = json.loads((REPO / "site/public/data" / load().version / "songs.json").read_text(encoding="utf-8"))
    singers, films = body["singers"], [f[0] for f in body["films"]]
    reader, out = Reader(label.tags(), singers, films), []

    def one_each(places, names: list[str]) -> list[str]:
        """Several people or films can share a name: it stands in the wish once."""
        return list({fold(names[k]): names[k] for k in sorted(places)}.values())

    for w in wishes:
        got = reader.read(w["text"])
        text = w["text"]
        speech = "hi" if any("\u0900" <= c <= "\u097f" for c in text) else "hinglish" if HINGLISH & {fold(x) for x in text.split()} else "en"
        people, named = one_each(got.singers, singers), one_each(got.films, films)
        named = [f for f in named if fold(f) not in {fold(p) for p in people}]
        words = "" if people or named else " ".join(x for x in got.rest if x.isascii())
        out.append(
            {
                "n": w["n"],
                "plan": {
                    "kind": "songs", "speech": speech, "languages": [got.language] if got.language else [], "from": got.since, "to": got.until,
                    "moods": list(got.moods), "singers": people[:4], "films": named[:4], "original": got.no_remix, "words": words, "taste": bool(got.moods),
                },
            }
        )  # fmt: skip
    return out


HINGLISH = set(map(fold, re.findall(r"\w+", "gaane gaana gane gana ke ka ki ko mein se wale wala wali chahiye sunao koi kuch jo hai aur ho nahi")))


def vectors(texts: list[str]) -> list[str]:
    """256 numbers of 8 bits each as base64, worked out as `embed` in worker/src/ask/models.ts does it."""
    import numpy as np

    from assistant.vectors import EMBEDDERS, encoder

    e = EMBEDDERS["gemma"]
    v = encoder(e)([e.wish + t for t in texts])[:, :256]
    v = v / np.maximum(np.abs(v).max(axis=1, keepdims=True), 1e-12)
    return [base64.b64encode(np.floor(x * 127 + 0.5).astype(np.int8).tobytes()).decode() for x in v]


def main() -> None:
    command, *files = sys.argv[1:] or [""]
    if command == "prices":
        today = label.prices()
        for name, m in MODELS.items():
            print(f"{name:10s} {m.name}:{m.provider}  counted with {m.into}/{m.out}, today {today.get(f'{m.name}:{m.provider}')}")
        label.check_prices(MODELS.values(), today)
    elif command == "vectors" and len(files) == 2:
        file = Path(files[1])
        had = {x["key"] for x in json_lines(file)} if file.exists() else set()
        texts = {hashlib.sha256(x["text"].encode()).hexdigest()[:16]: x["text"] for x in json_lines(Path(files[0]))}
        new = {k: t for k, t in texts.items() if k not in had}
        with file.open("a", encoding="utf-8") as out:
            out.writelines(json.dumps({"key": k, "vector": v}) + "\n" for k, v in zip(new, vectors(list(new.values())), strict=True))
    elif command == "rules" and len(files) == 1:
        for x in rules(list(json_lines(Path(files[0])))):
            print(json.dumps(x, ensure_ascii=False))
    elif command in ("cases", "judge") and len(files) == (1 if command == "cases" else 2):
        alone(SPENT)
        asked = cases() if command == "cases" else list(json_lines(Path(files[0])))
        purse, kept = Purse(SPENT, purpose="contest"), Kept("judge")
        what = "cases" if command == "cases" else Path(files[0]).stem
        new = len(asked)
        if command == "cases":  # no trial before it: the dearest case of each call is in the purse's hands
            label.check_prices([MODELS["judge"]], label.prices())
        else:
            allow("judge", what, new, purse, label.prices())
        marks = judged(asked, purse, kept, what)
        rows = [{"case": r["n"], "mark": m[0]} for r, m in zip(asked, marks, strict=True)] if command == "cases" else []
        rows = rows or [{"n": r["n"], "id": i, "mark": x} for r, m in zip(asked, marks, strict=True) for i, x in zip(r["ids"], m, strict=True)]
        judge.save(rows, Path(files[-1]))
        print(f"spent for the contest so far: {purse.spent[1]:.4f} of {purse.money:.2f} dollars")
    elif command == "report":
        REPORT.write_text(json.dumps(report(), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    elif command == "serve":
        serve()
    elif command == "spent":
        for s, (n, d) in sorted(costs().items()):
            print(f"{s:40s} {n:4d} wishes {d:.5f} dollars")
        print(f"{Purse(SPENT, purpose='contest').spent[1]:.5f} of {label.APPROVED['contest']:.2f} dollars")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
