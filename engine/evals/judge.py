"""Marks for what code cannot decide: does a song suit a rainy evening, is it like Kesariya.

A judge is an open language model that gets `judge-prompt.md`. This file writes what it is asked and reads what it says. It
calls no model itself. Before its marks may count, the judge has to agree with 50 cases that were judged one by one.

    sheet.jsonl      the 50 cases: a wish of the tuning half and one song each. Not said there: where the song comes from
    sheet-ai.jsonl   their marks, given by an AI model that saw only sheet.jsonl. They are NOT the marks of people
    sheet-key.jsonl  where each song came from, for afterwards

What the judge reads about a song comes from open data only (ask/<version>/texts.json), without our own moods: those are
part of what is tested.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterable
from pathlib import Path

import numpy as np

from nextsong.trial import spread

from . import golden
from .facts import HERE, REPO, VERSION, Facts

PROMPT = HERE / "judge-prompt.md"
SHEET, SHEET_AI, KEY = HERE / "sheet.jsonl", HERE / "sheet-ai.jsonl", HERE / "sheet-key.jsonl"
CASES = 50
KNOWN = 400  # the sheet takes songs from this many best-known ones that fit the facts, so that whoever judges can know them
MARKS = (0, 1, 2, None)
SCHEMA = {
    "type": "object",
    "properties": {
        "songs": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"song": {"type": "string"}, "mark": {"enum": [0, 1, 2, None]}, "why": {"type": "string", "maxLength": 120}},
                "required": ["song", "mark", "why"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["songs"],
    "additionalProperties": False,
}


def lines(file: Path) -> list[dict]:
    return [json.loads(x) for x in file.read_text(encoding="utf-8").splitlines() if x.strip()]


def save(rows: Iterable[dict], file: Path) -> None:
    file.write_text("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in rows), encoding="utf-8")


def texts(facts: Facts) -> list[str]:
    body = json.loads((REPO / "ask" / facts.version / "texts.json").read_text(encoding="utf-8"))
    return [re.sub(r"\s*Moods: [^.]*\.", "", t) for t in body["texts"]]


def request(wish: dict, songs: list[str]) -> dict:
    """What a judge gets for one wish. songs: their texts. The names a, b, c hide which system chose them."""
    body = {"wish": wish["text"], "decide": wish["judge"], "songs": [{"song": chr(97 + i), "about": t} for i, t in enumerate(songs)]}
    return {"messages": [{"role": "system", "content": PROMPT.read_text(encoding="utf-8")}, {"role": "user", "content": json.dumps(body, ensure_ascii=False)}], "schema": SCHEMA}


def marks_of(reply: str, many: int) -> list[int | None]:
    """The marks in a judge's reply, in the order of the songs. ValueError if it broke the form."""
    found = json.loads(reply)
    got = found.get("songs") if isinstance(found, dict) else None
    if not isinstance(got, list) or [x.get("song") if isinstance(x, dict) else None for x in got] != [chr(97 + i) for i in range(many)]:
        raise ValueError("not one entry for each song in their order")
    marks = [x.get("mark", "") for x in got]
    if any(isinstance(m, bool) or m not in MARKS for m in marks):
        raise ValueError("a mark is 0, 1, 2 or null")
    return marks


def requests(answers: dict[int, dict], wishes: list[dict], facts: Facts, seed: int = 11) -> list[dict]:
    """The judge's work for one system: each wish with something to judge, its first five songs in a drawn order."""
    about, out = texts(facts), []
    for w in wishes:
        a = answers.get(w["n"], {})
        songs = [s["id"] for s in a.get("songs", [])[:5] if s["id"] in facts.by_id] if a.get("outcome") == "answer" else []
        if songs and w.get("judge") and w["kind"] != "attack":
            songs = [songs[i] for i in np.random.default_rng([seed, w["n"]]).permutation(len(songs))]
            out.append({"n": w["n"], "ids": songs, **request(w, [about[facts.by_id[i].row] for i in songs])})
    return out


def draw(facts: Facts, wishes: list[dict], seed: int = 50) -> tuple[list[dict], list[dict]]:
    """(cases, key). For each wish in turn a likely song and a drawn one, so that both good and bad cases are there.

    Likely: the songs that our own data puts next to the start song, or one of the best known that share a mood tag which a
    word of the wish names. Drawn: any well-known song that fits the facts.
    """
    rng = np.random.default_rng(seed)
    about = texts(facts)
    open_ = [w for w in wishes if w["half"] == "tuning" and w.get("judge") and w["kind"] in ("mood", "song")]
    cases, key, used = [], [], set()
    turn = 0
    while len(cases) < CASES:
        w = open_[turn % len(open_)]
        likely = turn // len(open_) % 2 == (turn % len(open_)) % 2
        turn += 1
        fits = [s for s in facts.songs if facts.fits(w["want"], s) and not VERSION.search(s.title) and s.place < KNOWN and s.language != "wo"][:KNOWN]
        if likely and w["want"].get("start"):
            near = facts.next(w["want"]["start"])
            fits = [s for s in fits if s.row in near] or fits
        elif likely:
            tags = [t for word, t in TAGS.items() if word in w["judge"]]
            fits = [s for s in fits if set(tags) & facts.moods.get(s.id, frozenset())] or fits
        fits = [s for s in fits if s.id not in used]
        s = fits[rng.integers(len(fits))]
        used.add(s.id)
        cases.append({"case": 0, "n": w["n"], "wish": w["text"], "decide": w["judge"], "id": s.id, "about": about[s.row]})
        key.append({"case": 0, "from": "likely" if likely else "drawn"})
    order = rng.permutation(len(cases))
    return [cases[i] | {"case": k + 1} for k, i in enumerate(order)], [key[i] | {"case": k + 1} for k, i in enumerate(order)]


# Word in what is to be decided -> mood tag. Only for drawing the sheet.
TAGS = {
    "rainy": "romantic", "drive": "travel", "sad": "sad", "training": "party", "wedding": "party", "asleep": "calm", "broken": "heartbreak", "Sunday": "calm",
    "party": "party", "studying": "calm", "devotional": "devotional", "mother": "calm", "alone": "sad", "birthday": "happy", "country": "inspiring",
    "Sufi": "sufi", "Holi": "party", "breakup": "heartbreak", "romantic": "romantic", "homesick": "sad", "tea with": "happy", "courage": "inspiring",
    "slow love": "romantic", "rap": "rap",
}  # fmt: skip


def agree(a: dict[int, int | None], b: dict[int, int | None]) -> dict:
    """How far two judges agree, on the cases where neither said "I do not know".

    kappa: 1 is always the same, 0 is what chance would give. Being off by two counts four times as much as by one.
    """
    both = sorted(k for k in a.keys() & b.keys() if a[k] is not None and b[k] is not None)
    out: dict = {"cases": len(a.keys() | b.keys()), "both_judged": len(both)}
    if len(both) < 2:
        return out
    x, y = np.array([a[k] for k in both]), np.array([b[k] for k in both])
    same = (x == y).astype(float)
    by_chance = ((x[:, None] - y[None, :]) ** 2).mean()
    mean, low, high = spread(same)
    out |= {"same": round(100 * mean, 1), "same_low": round(100 * low, 1), "same_high": round(100 * high, 1)}
    out |= {"far_apart": int((abs(x - y) == 2).sum()), "kappa": round(float(1 - ((x - y) ** 2).mean() / by_chance), 2) if by_chance else None}
    return out


def suits(marks: list[dict], wishes: list[dict]) -> dict[str, dict | None]:
    """How well the songs of one system suit, by language: each wish counts once. marks: lines of {n, id, mark}."""
    of: dict[int, list[float]] = {}
    for m in marks:
        if m["mark"] is not None:
            of.setdefault(m["n"], []).append(m["mark"] / 2)
    out = {}
    for lang in ("all", *golden.LANGS):
        got = [float(np.mean(of[w["n"]])) for w in wishes if w["n"] in of and lang in ("all", w["lang"])]
        out[lang] = None
        if got:
            mean, low, high = spread(np.array(got))
            out[lang] = {"wishes": len(got), "mean": round(100 * mean, 1), "low": round(100 * low, 1), "high": round(100 * high, 1)}
    return out
