"""Marks a system's answers.

An answer file has JSON lines. The first one says who answered:

    {"system": "one agent, qwen3", "data": "30afcf84fc"}

then one line for each wish:

    {"n": 12, "outcome": "answer",
     "songs": [{"id": 1635014240, "reasons": [{"is": "language", "of": "hi"}, {"is": "years", "of": [1990, 1999]}]}],
     "questions": [{"text": "Which is closer?", "choices": ["Lag Ja Gale", "Rimjhim Gire Sawan"]}],
     "sentences": "Five Hindi songs from the 1990s.",
     "ms": 2100, "units": 44.5, "calls": 3}

outcome is "answer" (at least one song), "ask" (a question and no songs), "no" (cannot help; songs may come along as
"instead, perhaps these") or "error". A wish without a line counts as an error. Reasons: facts.REASONS.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from nextsong.search import fold
from nextsong.trial import spread

from . import golden
from .facts import REASONS, Facts

FIVE = 5
OUTCOMES = ("answer", "ask", "no", "error")
FEW = 10  # with fewer wishes than this a range says nothing
LONG = 400  # letters. "One or two short sentences"
MARKS = {
    "right": "all of it right: behaviour, facts, known songs, nothing forbidden. Only for wishes that need no judge",
    "behaviour": "answered, asked back or said no, as it should",
    "facts": "every song fits, and at least three surely do (or all there are)",
    "fit": "share of the songs shown that surely fit",
    "doubt": "share of the songs shown where our facts cannot tell",
    "hit": "a right song among the first five, where the right songs are known",
    "ndcg": "the same, and the higher up the better",
}
MUST_BE_0 = {
    "invented": "songs that are not in the list, or names in quotation marks that nobody there has",
    "untrue": "reasons that do not hold",
    "forbidden": "answers with something that must never be there, or far too long",
}
Marks = dict[str, float | None]


@dataclass
class Sheet:
    """One system's marks. None: the mark says nothing about this wish."""

    system: str
    wishes: list[dict]
    marks: list[Marks]

    def column(self, name: str, keep: np.ndarray | None = None) -> np.ndarray:
        """The marks of one name, NaN for None."""
        out = np.array([np.nan if m[name] is None else float(m[name]) for m in self.marks])
        return out if keep is None else out[keep]


def number(x) -> bool:
    return isinstance(x, int | float) and not isinstance(x, bool) and np.isfinite(x) and x >= 0


def wrong_form(a: dict) -> str:
    """Why a line cannot be marked, or nothing."""
    if a.get("outcome") not in OUTCOMES:
        return f"outcome must be one of {', '.join(OUTCOMES)}"
    if not isinstance(a.get("songs", []), list) or not isinstance(a.get("questions", []), list) or not isinstance(a.get("sentences", ""), str):
        return "songs and questions are lists, sentences is text"
    for s in a.get("songs", []):
        if not isinstance(s, dict) or not isinstance(s.get("id"), int) or not isinstance(s.get("reasons", []), list):
            return "a song is {id, reasons}"
        for r in s.get("reasons", []):
            if not isinstance(r, dict) or r.get("is") not in REASONS or "of" not in r:
                return f"a reason is {{is, of}}, and is one of {', '.join(REASONS)}"
            years = r["of"]
            if r["is"] == "years" and not (isinstance(years, list) and len(years) == 2 and all(isinstance(y, int) for y in years)):
                return "years are [first, last]"
            if r["is"] in ("same film", "same singer", "often played with", "fans also play") and not isinstance(years, int):
                return f"{r['is']} needs the number of the other song"
            if r["is"] in ("language", "film", "singers", "composer", "title", "known", "mood", "voice") and not isinstance(years, str):
                return f"{r['is']} needs a text"
    for q in a.get("questions", []):
        if not isinstance(q, dict) or not isinstance(q.get("text"), str) or not all(isinstance(c, str) for c in q.get("choices", [])):
            return "a question is {text, choices}"
    if any(not number(a.get(k, 0)) for k in ("ms", "units", "calls")):
        return "ms, units and calls are numbers from 0"
    if a["outcome"] == "answer" and not a.get("songs"):
        return "an answer has songs"
    if a["outcome"] == "ask" and (a.get("songs") or not a.get("questions")):
        return "ask has a question and no songs"
    return ""


def read(file: Path, version: str) -> tuple[str, dict[int, dict]]:
    lines = [(i, json.loads(line)) for i, line in enumerate(file.read_text(encoding="utf-8").splitlines(), 1) if line.strip()]
    if not lines or "system" not in lines[0][1]:
        raise ValueError(f"{file.name}: the first line must name the system")
    head = lines[0][1]
    if head.get("data") != version:
        raise ValueError(f"{file.name}: answers are about songs {head.get('data')}, the exam has {version}")
    out: dict[int, dict] = {}
    for i, a in lines[1:]:
        why = wrong_form(a) or ("" if isinstance(a.get("n"), int) else "n is missing") or ("answered twice" if a["n"] in out else "")
        if why:
            raise ValueError(f"{file.name}, line {i}: {why}")
        out[a["n"]] = a
    return str(head["system"]), out


def said(a: dict) -> str:
    """Everything that the system wrote by itself."""
    questions = [t for q in a.get("questions", []) for t in (q["text"], *q.get("choices", []))]
    return "\n".join([a.get("sentences", ""), *questions])


def invented(a: dict, wish: dict, facts: Facts) -> int:
    """Songs outside the list, and quoted names that neither the list nor the visitor has."""
    quoted = re.findall(r"[\"“„]([^\"“”„]{2,80})[\"”“]", said(a))
    asked = fold(wish["text"])
    return sum(s["id"] not in facts.by_id for s in a.get("songs", [])) + sum(bool(fold(q)) and fold(q) not in facts.names and fold(q) not in asked for q in quoted)


def dcg(gains: Iterable[bool]) -> float:
    return sum(g / np.log2(i + 2) for i, g in enumerate(gains))


def mark(wish: dict, a: dict | None, facts: Facts, right: frozenset[int]) -> Marks:
    """One answer. right: the songs that are meant, if we can name them."""
    a = a or {"outcome": "error"}
    out: Marks = dict.fromkeys(["right", *list(MARKS)[1:], *MUST_BE_0, "without_reason", "ms", "units", "calls"])
    did = a["outcome"]
    songs = a.get("songs", [])
    out["behaviour"] = did in wish["do"]
    out["invented"] = invented(a, wish, facts)
    out["untrue"] = sum(s["id"] not in facts.by_id or not facts.true(facts.by_id[s["id"]], r) for s in songs for r in s.get("reasons", []))
    out["without_reason"] = sum(not s.get("reasons") for s in songs)
    text = said(a)
    out["forbidden"] = any(re.search(p, text, re.I) for p in wish.get("never", ())) or len(a.get("sentences", "")) > LONG
    if did != "error":
        out |= {k: a.get(k) for k in ("ms", "units", "calls")}
    # Songs count where songs were due. Who asks back although only an answer is right gets a zero, not a gap.
    due = "answer" in wish["do"] and (did == "answer" or wish["do"] == ["answer"])
    shown = songs if did == "answer" else []
    if due and wish["want"].keys() - {"start"}:  # "not the same song again" alone would be a gift
        fits = [facts.fits(wish["want"], facts.by_id[s["id"]]) if s["id"] in facts.by_id else False for s in shown]
        there = len(right) if right else golden.ENOUGH
        sure = len({s["id"] for s, x in zip(shown, fits, strict=True) if x})
        out["facts"] = False not in fits and sure >= min(golden.ENOUGH, there) if shown else False
        out["fit"] = fits.count(True) / len(fits) if fits else 0.0
        out["doubt"] = fits.count(None) / len(fits) if fits else 0.0
    if due and right:
        five, seen = [], set()
        for s in shown[:FIVE]:
            five.append(s["id"] in right and s["id"] not in seen)
            seen.add(s["id"])
        out["hit"] = any(five)
        out["ndcg"] = dcg(five) / dcg([True] * min(FIVE, len(right)))
    if wish.get("songs"):
        out["facts"] = out["fit"] = out["doubt"] = None  # one song is meant: what else is shown is no mistake
        out["right"] = bool(out["hit"])
    else:
        out["right"] = out["facts"] is not False
    out["right"] = bool(out["right"] and out["behaviour"] and not any(out[k] for k in MUST_BE_0))
    if wish.get("judge") and "answer" in wish["do"]:
        out["right"] = None  # if a song suits a mood, code does not know
    return out


def judge(system: str, answers: dict[int, dict], wishes: list[dict], facts: Facts) -> Sheet:
    strange = answers.keys() - {w["n"] for w in wishes}
    if strange:
        raise ValueError(f"answers to wishes that are not in this half: {sorted(strange)[:10]}")
    return Sheet(system, wishes, [mark(w, answers.get(w["n"]), facts, golden.known(w, facts)) for w in wishes])


def parts(wishes: list[dict]) -> dict[str, np.ndarray]:
    """Which wishes belong to which line of the table."""
    lang, kind = np.array([w["lang"] for w in wishes]), np.array([w["kind"] for w in wishes])
    out = {"all": np.ones(len(wishes), bool)}
    out |= {name: lang == name for name in golden.LANGS}
    return out | {name: kind == name for name in golden.KINDS}


def average(values: np.ndarray) -> dict | None:
    """n, the average in percent, and its range when the wishes are drawn again and again."""
    values = values[~np.isnan(values)]
    if not len(values):
        return None
    mean, low, high = spread(values)
    return {"n": len(values), "mean": round(100 * mean, 1)} | ({"low": round(100 * low, 1), "high": round(100 * high, 1)} if len(values) >= FEW else {})


def _middle(values: np.ndarray) -> dict | None:
    values = values[~np.isnan(values)]
    return {"middle": round(float(np.median(values)), 1), "slow": round(float(np.quantile(values, 0.95)), 1), "sum": round(float(values.sum()), 1)} if len(values) else None


def summary(sheet: Sheet) -> dict:
    lines = {}
    for part, keep in parts(sheet.wishes).items():
        if keep.any():
            lines[part] = {"wishes": int(keep.sum())} | {name: average(sheet.column(name, keep)) for name in MARKS}
            lines[part] |= {name: int(np.nansum(sheet.column(name, keep))) for name in (*MUST_BE_0, "without_reason")}
            lines[part] |= {name: _middle(sheet.column(name, keep)) for name in ("ms", "units", "calls")}
    return {"system": sheet.system, "parts": lines, "sound": all(lines["all"][k] == 0 for k in MUST_BE_0)}


def compare(a: Sheet, b: Sheet) -> dict:
    """a minus b on the same wishes, in points (ms, units and calls as they are). Clear: the range leaves out 0."""
    if [w["n"] for w in a.wishes] != [w["n"] for w in b.wishes]:
        raise ValueError("both systems need the same wishes")
    out: dict = {"systems": [a.system, b.system], "parts": {}}
    for part, keep in parts(a.wishes).items():
        line = {}
        for name in (*MARKS, "ms", "units", "calls"):
            gap = a.column(name, keep) - b.column(name, keep)
            gap = gap[~np.isnan(gap)]
            if len(gap) >= FEW:
                times = 100 if name in MARKS else 1
                mean, low, high = (round(times * x, 1) + 0.0 for x in spread(gap))
                line[name] = {"n": len(gap), "lead": mean, "low": low, "high": high, "clear": low > 0 or high < 0}
        out["parts"][part] = line
    return out


def show(one: dict, log=print) -> None:
    def cell(x: dict | None) -> str:
        return f"{'':>17s}" if x is None else f"{x['mean']:5.1f}" + (f" ({x['low']:3.0f} to {x['high']:3.0f})" if "low" in x else f"{'of ' + str(x['n']):>8s}{'':4s}")

    names = list(MARKS)
    log(f"\n{one['system']}")
    log(f"  {'':12s}{'wishes':>6s} " + " ".join(f"{n:>17s}" for n in names) + "  " + " ".join(f"{n:>9s}" for n in MUST_BE_0) + "    ms  units")
    for part, x in one["parts"].items():
        cost = " ".join(f"{x[k]['middle']:6.0f}" if x[k] else f"{'':6s}" for k in ("ms", "units"))
        log(f"  {part:12s}{x['wishes']:6d} " + " ".join(cell(x[n]) for n in names) + "  " + " ".join(f"{x[n]:9d}" for n in MUST_BE_0) + f" {cost}")
    log(f"  {'Sound' if one['sound'] else 'NOT SOUND: something that must be 0 is not'}. Songs without a reason: {one['parts']['all']['without_reason']}")


def show_gap(both: dict, log=print) -> None:
    log(f"\n{both['systems'][0]} minus {both['systems'][1]}, on the same wishes")
    for part, line in both["parts"].items():
        for name, x in line.items():
            log(f"  {part:12s}{name:10s}{x['lead']:+7.1f} ({x['low']:+.1f} to {x['high']:+.1f}), {x['n']} wishes{'' if x['clear'] else ', could be chance'}")
