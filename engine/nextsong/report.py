"""Prints the final comparison and keeps its numbers in docs/results.json."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import choose, evaluate, songs, tune
from .engine import Clues
from .match import sure_languages
from .score import Settings
from .shipped import Shipped
from .trial import Guesses, Result, compare, per_listener, spread


def _table(results: list[Result], g: Guesses, rival: Result, log) -> dict[str, dict[str, float]]:
    out = {}
    for r in results:
        all_, low, high = spread(per_listener(r.hit.astype(float), g)[1])
        change = float(per_listener(r.hit.astype(float), g, ~g.same_film)[1].mean())
        lead, lead_low, lead_high = compare(r, rival, g)
        row = {"right": all_, "low": low, "high": high, "album_changes": change, "lead": lead, "lead_low": lead_low, "lead_high": lead_high}
        out[r.name] = {k: round(100 * v, 1) + 0.0 for k, v in row.items()}
        x = out[r.name]
        against = "the rival to beat" if r is rival else f"lead {x['lead']:+.1f} ({x['lead_low']:+.1f} to {x['lead_high']:+.1f})"
        log(f"  {r.name:34s} {x['right']:5.1f}% ({x['low']:.1f} to {x['high']:.1f})  album changes {x['album_changes']:4.1f}%  {against}")
    return out


def _parts(shipped: Shipped, mine: Result, rival: Result, log) -> dict[str, dict[str, float]]:
    language = np.array([shipped.shop.songs[r].language for r in shipped.newest])
    parts = {code: language == code for code in ("hi", "pa", "ta", "te", "ur", "ml")}
    for name, a, b in (("songs 1 to 1000", 0, 1000), ("1001 to 4000", 1000, 4000), ("4001 and later", 4000, 10**9)):
        parts[name] = (shipped.newest >= a) & (shipped.newest < b)
    out = {}
    for name, keep in parts.items():
        who, a = per_listener(mine.hit.astype(float), shipped.g, keep)
        b = per_listener(rival.hit.astype(float), shipped.g, keep)[1]
        if len(who) < 20:
            continue  # too few people to say anything
        lead, low, high = spread(a - b)
        numbers = {"right": a.mean(), "rival": b.mean(), "lead": lead, "lead_low": low, "lead_high": high}
        x = out[name] = {"listeners": len(who), **{k: round(100 * float(v), 1) + 0.0 for k, v in numbers.items()}}
        lead_text = f"lead {x['lead']:+.1f} ({x['lead_low']:+.1f} to {x['lead_high']:+.1f})"
        log(f"  {name:18s} {x['right']:5.1f}%  same singer {x['rival']:4.1f}%  {lead_text}  {len(who)} strangers")
    return out


def differences(old, new, where: str = "") -> list[str]:
    """Counts must be equal. Percentages may move by 0.2 points, because processors round differently."""
    if isinstance(old, dict) and isinstance(new, dict):
        return [x for k in sorted(old.keys() | new.keys()) for x in differences(old.get(k), new.get(k), f"{where}/{k}")]
    if isinstance(old, float) and isinstance(new, float):
        return [] if abs(old - new) <= 0.2 + 1e-9 else [f"{where} {old} -> {new}"]
    return [] if old == new else [f"{where} {old} -> {new}"]


def final(data: Path, results: Path, write: bool, site_songs: int, log=print, rehearse: bool = False) -> None:
    """rehearse uses strangers and months from the tuning side, so that the final test stays unseen while code changes."""
    plays, facts = songs.read(data)
    people = int(plays.listener.max()) + 1
    split = evaluate.tuning_splits(people)[0] if rehearse else evaluate.final_split(people)
    lesson = evaluate.Lesson(plays, facts, choose.known(), split, Settings(), sure_languages(facts))
    g = lesson.exam(plays)
    found: dict = {
        "data": {
            "songs": len(facts), "plays": len(plays.song), "visits": int(plays.visit.max()) + 1, "listeners": int(plays.listener.max()) + 1,
            "learned_from_listeners": int(split.learners.sum()), "learned_from_plays": len(lesson.plays.song),
            "strangers": len(set(g.listener.tolist())), "guesses": len(g.visits),
        }
    }  # fmt: skip
    log(f"learned from {found['data']['learned_from_plays']:,} plays before the test months; {found['data']['strangers']} strangers, {len(g.visits):,} guesses")
    out = evaluate.rivals(lesson, g)
    rival = evaluate.strongest(out, g)
    out.append(evaluate.from_matrix("played together, no clues", lesson.near, g, Settings(), lesson.spare(g)))
    out.append(evaluate.from_engine("Song Next Door", lesson.engine(), g, Settings(), Clues()))
    log("all songs, ten picks: how often the song really played next is among them")
    found["main"] = _table(out, g, rival, log)

    shipped = Shipped(lesson, plays, site_songs)
    few = shipped.rivals()
    mine, new = shipped.engine(), shipped.as_new()
    rival = evaluate.strongest(few, shipped.g)
    log(f"the website as shipped, five picks; {len(shipped.g.visits):,} guesses where both songs are on the site ({shipped.share:.0%})")
    found["site"] = _table([*few, mine], shipped.g, rival, log)
    log("the same, but the newest song is treated as new: only clues, and only that one song")
    found["new_songs"] = _table([*few, new], shipped.g, rival, log)
    log("the website by language and by how well known the song is (five picks)")
    found["parts"] = _parts(shipped, mine, rival, log)
    ok = found["main"]["Song Next Door"]["lead_low"] > 0 and found["site"]["Song Next Door"]["lead_low"] > 0
    log("PASS: the whole range of the lead is above zero" if ok else "STOP: the engine does not clearly beat the best simple rival")
    if rehearse:
        return
    if results.exists():  # measured by world_gate.py, not here
        kept = json.loads(results.read_text(encoding="utf8"))
        found |= {k: kept[k] for k in ("international",) if k in kept}
    if write:
        results.parent.mkdir(exist_ok=True)
        results.write_text(json.dumps(found, indent=1) + "\n", encoding="utf8")
        log(f"written to {results.name}")
    elif far := differences(json.loads(results.read_text(encoding="utf8")), found):
        raise SystemExit("These numbers differ from docs/results.json: " + "; ".join(far[:10]) + ". If the change is wanted, run: python -m nextsong test --write")
    else:
        log("same numbers as docs/results.json")
    if not ok:
        raise SystemExit(1)


# name -> what is different from the chosen settings
CLUES = {
    "chosen": {}, "clues 20": {"clues": 20}, "clues 80": {"clues": 80}, "clues 160": {"clues": 160}, "no film": {"film": 0},
    "film 0.6": {"film": 0.6}, "singer 0.25": {"singer": 0.25}, "singer 1": {"singer": 1.0}, "calm 0": {"calm": 0}, "calm 0.3": {"calm": 0.3},
}  # fmt: skip
PAIRS = {
    "window 3": {"window": 3}, "window 8": {"window": 8}, "back 0.25": {"back": 0.25}, "back 1": {"back": 1}, "cap 1": {"cap": 1},
    "cap 5": {"cap": 5}, "pairs need 3 listeners": {"least": 3}, "half life 24 months": {"half_life": 24},
}  # fmt: skip


def tuning(data: Path, log=print) -> None:
    """One change at a time from the chosen settings, on the tuning people and months."""
    plays, facts = songs.read(data)
    tries = [(Settings(), [(n, Clues(**d), 0.7) for n, d in CLUES.items()] + [("fade 0.5", Clues(), 0.5), ("fade 0.85", Clues(), 0.85)])]
    tries += [(Settings(**d), [(n, Clues(), 0.7)]) for n, d in PAIRS.items()]
    g, out = tune.run(plays, facts, tries, sure_languages(facts), rivals=True, log=log)
    evaluate.report(out, g, next(r for r in out if r.name == "chosen"), log)
