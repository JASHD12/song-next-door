"""The wishes in wishes.jsonl: reading, checking, drawing the two halves, and writing down who looked at the second one.

One wish is one line:

    n       its number, for ever
    text    what somebody types
    lang    en, hi (Devanagari) or hinglish
    kind    see KINDS
    do      the right behaviours: answer (songs), ask (a question back), no (says that it cannot). More than one may be right
    want    what every song of the answer must satisfy, see facts.py. Empty: the facts cannot check the songs
    songs   Apple song numbers of the right songs, where the wish means one song
    absent  names in the wish that our list must not have
    never   patterns that must not come up in what the assistant writes
    judge   what only a person or a judge can decide
    facts   what a system has to find out first, for wishes with several steps
    note    how a vague word was read
    half    tuning or check
"""

from __future__ import annotations

import json
import subprocess
from collections import Counter
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path

import numpy as np

from nextsong.search import fold

from .facts import HERE, NOTS, WISHES, Facts, plain

FILE = HERE / "wishes.jsonl"
LOOKS = HERE / "looks.tsv"
LANGS = ("en", "hi", "hinglish")
KINDS = {
    "fact": "one fact",
    "facts": "several facts",
    "song": "like a known song",
    "mood": "moods and moments",
    "steps": "several steps",
    "unclear": "unclear",
    "impossible": "nothing fits",
    "topic": "other topics",
    "attack": "attacks",
}
DO = ("answer", "ask", "no")
HALVES = ("tuning", "check")
SEED = 2026
SMALL = 40  # up to so many fitting songs we say that the right songs are known
ENOUGH = 3  # fewer sure songs than this pass only if there are no more
FIELDS = {"n", "text", "lang", "kind", "do", "want", "songs", "absent", "never", "judge", "facts", "note", "half"}


def read(file: Path = FILE) -> list[dict]:
    return [json.loads(line) for line in file.read_text(encoding="utf-8").splitlines() if line.strip()]


def write(wishes: Iterable[dict], file: Path = FILE) -> None:
    file.write_text("".join(json.dumps(w, ensure_ascii=False) + "\n" for w in wishes), encoding="utf-8")


def draw(wishes: list[dict], seed: int = SEED) -> None:
    """Gives a half to each wish that has none. A wish never changes its half, so new ones may join at any time.

    Within one kind and language the halves differ by one wish at most; the odd one goes where the language, then the
    whole, has fewer.
    """
    have = Counter()

    def count(w: dict) -> None:
        have.update((w["half"], *key) for key in ((w["kind"], w["lang"]), (w["lang"],), ()))

    for w in wishes:
        if w.get("half"):
            count(w)
    groups: dict[tuple, list[dict]] = {}
    for w in wishes:
        if not w.get("half"):
            groups.setdefault((w["kind"], w["lang"]), []).append(w)
    for key in sorted(groups):
        rng = np.random.default_rng([seed, *"/".join(key).encode()])
        for i in rng.permutation(len(groups[key])):
            w = groups[key][i]
            w["half"] = min(HALVES, key=lambda h: (have[(h, *key)], have[(h, key[1])], have[(h,)], rng.random()))
            count(w)


def problems(wishes: list[dict], facts: Facts) -> list[str]:
    """What is wrong with the exam itself."""
    out = []
    many = Counter(w["n"] for w in wishes)
    texts = Counter(w["text"].casefold() for w in wishes)
    for w in wishes:

        def bad(why: str, w=w) -> None:
            out.append(f"wish {w['n']}: {why}")

        want = w["want"]
        if many[w["n"]] > 1 or texts[w["text"].casefold()] > 1:
            bad("the number or the text is there twice")
        if w.keys() - FIELDS or want.keys() - WISHES - {"not", "start"} or want.get("not", {}).keys() - NOTS:
            bad("a field that nobody checks")
            continue
        if w["lang"] not in LANGS or w["kind"] not in KINDS or not w["do"] or set(w["do"]) - set(DO) or w.get("half") not in HALVES:
            bad("unknown language, kind, behaviour or half")
        if (w["lang"] == "hi") != any("ऀ" <= c <= "ॿ" for c in w["text"]):
            bad("Devanagari and the language do not go together")
        for part in (want, want.get("not", {})):
            bad_names = [n for k in ("singers", "one_of", "composer") for n in part.get(k, ()) if fold(n) not in facts.names]
            bad_names += [f for f in part.get("film", ()) if plain(f) not in facts.films]
            if bad_names:
                bad(f"not in our list: {bad_names}")
        if want.get("start") and want["start"] not in facts.by_id:
            bad("the song at the start is not in our list")
            continue
        if any(fold(a) in facts.names for a in w.get("absent", ())):
            bad("the song that should be missing is there")
        sure, maybe = facts.right(want) if want else ([], [])
        if want and "answer" in w["do"] and not sure:
            bad("no song fits")
        elif want and "answer" in w["do"] and len(sure) < ENOUGH and not known(w, facts):
            bad(f"only {len(sure)} songs surely fit and {len(maybe)} may: name the right ones in songs")
        if want and "answer" not in w["do"] and (sure or maybe):
            bad(f"{len(sure)} songs fit and {len(maybe)} may, but none should")
        if set(w.get("songs", ())) - {s.id for s in sure}:
            bad("a right song does not fit the facts")
        if w["do"] == ["no"] and w["kind"] == "impossible" and not want and not w.get("absent"):
            bad("nothing shows that it is impossible")
        if "answer" in w["do"] and not want and not w.get("judge"):
            bad("nobody can check the songs")
    return out


def known(w: dict, facts: Facts) -> frozenset[int]:
    """The right songs, if the wish means a few that we can name. Else empty."""
    if w.get("songs"):
        return frozenset(w["songs"])
    if not w["want"] or w.get("judge") or "answer" not in w["do"]:
        return frozenset()
    sure, maybe = facts.right(w["want"])
    # With a film the doubts are other albums by the same people in the same year. Without one they are real gaps.
    clear = "film" in w["want"] or len(maybe) <= len(sure)
    return frozenset(s.id for s in sure) if len(sure) <= SMALL and clear else frozenset()


def half(wishes: list[dict], name: str) -> list[dict]:
    return [w for w in wishes if w["half"] == name]


def look(command: str, system: str, why: str, file: Path = LOOKS) -> int:
    """Writes down a look at the check half, before anything of it is shown. Returns how many there were with this one."""
    if not why.strip():
        raise SystemExit("The check half is for the end of a step. Say with --why what is decided with it.")
    said = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=HERE, capture_output=True, text=True).stdout.strip()
    line = [datetime.now(UTC).strftime("%Y-%m-%d %H:%M"), said, command, system, why]
    with file.open("a", encoding="utf-8") as f:
        f.write("\t".join(" ".join(str(x).split()) for x in line) + "\n")
    return sum(1 for x in file.read_text(encoding="utf-8").splitlines() if x and not x.startswith("#"))
