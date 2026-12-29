"""Reads the owner's answers. The only way from the doctor into the hand-made lists: a "yes" that the owner gave on the page."""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path

from nextsong import corrections
from nextsong.titles import HERE

from .writer import FIXES, NUMBERS, YEARS_FILE

WORDS = ("yes", "no", "unsure")
MOST = 2_000_000  # bytes: a file of answers is far smaller


def read(file: Path, cases: dict) -> dict[str, str]:
    """case -> answer. Stops at a file that belongs to another page."""
    if file.stat().st_size > MOST:
        raise ValueError("this file is too large to be a file of answers")
    got = json.loads(file.read_text(encoding="utf8"))
    if not isinstance(got, dict) or not isinstance(got.get("answers"), dict) or got.get("made") != cases["made"]:
        raise ValueError("these answers belong to another page")
    known = {c["id"] for c in cases["cases"]}
    for id, word in got["answers"].items():
        if id not in known or word not in WORDS:
            raise ValueError(f"an answer that the page cannot give: {id!r}, {word!r}")
    return got["answers"]


def counted(answers: dict[str, str], cases: dict) -> Counter:
    """How often the doctor was right: (kind, likely or maybe, answer) -> how many."""
    by_id = {c["id"]: c for c in cases["cases"]}
    return Counter((by_id[i]["kind"], by_id[i]["word"], word) for i, word in answers.items())


def _together(there: str, new: str) -> str:
    """Each field of the new line, and where that is empty, what stood there before."""
    a, b = there.split("\t"), new.split("\t")
    why = a[10] if b[10] in a[10] else f"{a[10]}, {b[10]}"
    return "\t".join([*(y or x for x, y in zip(a[:10], b[:10], strict=True)), why])


def accept(answers: dict[str, str], cases: dict, folder: Path = HERE, write: bool = False) -> tuple[list[dict], list[dict]]:
    """(cases that go into a list, cases with a yes that need somebody's hands). write: put them there.

    The whole new corrections.tsv is read once more before it takes the place of the old one: a wrong line changes nothing."""
    yes = [c for c in cases["cases"] if answers.get(c["id"]) == "yes"]
    ready = [c for c in yes if c["line"]]
    if not write:
        return ready, [c for c in yes if not c["line"]]
    new: dict[Path, str] = {}
    for name in (FIXES, NUMBERS, YEARS_FILE):
        mine = [c for c in ready if c["file"] == name]
        if not mine:
            continue
        file = folder / name
        lines = file.read_text(encoding="utf8").splitlines()
        for c in mine:
            # A song has one line. Two answers about it, or an answer after an earlier correction, come together in that line.
            at = next((i for i, line in enumerate(lines) if name == FIXES and not line.startswith("#") and line.split("\t")[2:3] == [c["line"].split("\t")[2]]), None)
            if at is not None:
                lines[at] = _together(lines[at], c["line"])
            elif c["instead"]:
                raise ValueError(f"the line to replace is gone: {c['title']}")
            elif c["line"] not in lines:
                lines.append(c["line"])
        new[file] = "\n".join(lines) + "\n"
    for file, text in new.items():
        draft = file.with_suffix(".draft")
        draft.write_text(text, encoding="utf8")
        try:
            if file.name == FIXES:
                corrections.load(draft)
        except ValueError:
            draft.unlink()
            raise
    for file in new:
        file.with_suffix(".draft").replace(file)
    return ready, [c for c in yes if not c["line"]]
