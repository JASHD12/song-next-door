"""The page on which people check the tags of the 200 songs, and what their answers say about gate 1 of docs/ML-PLAN.md, step 5.

The page is one plain file without any outside address. It shows what our site shows about a song anyway. With several
models it asks about each tag only once and does not say which model chose it.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

from .label import UNSURE, Tag
from .titles import HERE

TEMPLATE = HERE / "label_sheet.html"
RIGHT, WRONG, UNKNOWN = 1, 2, 3
GATE, DROP = 0.85, 0.70  # so many right in all; a tag with fewer goes
FEW = 5  # with fewer votes than this nobody can say if a tag is good
FINISHED = 0.95  # of the tags must be answered before the gate is decided


def items(body: dict, rows: list[int], said: dict[str, dict[int, list[str]]], all_tags: list[Tag]) -> dict:
    """What the page asks. said: model -> song id -> tags."""
    order = [t.name for t in all_tags]
    songs = []
    for row in rows:
        number, title, film, people, year, *_ = body["songs"][row]
        by = {name: [m for m, got in said.items() if name in got.get(number, ())] for name in order}
        by = {name: models for name, models in by.items() if models}
        if by:
            name, sure = body["films"][film] if film >= 0 else ("", 0)
            shown = {"title": title, "film": f"{'Film' if sure else 'Album'}: {name}" if name else "", "year": year}
            songs.append({"id": number, **shown, "singers": ", ".join(body["singers"][k] for k in people), "tags": list(by), "by": by})
    asked = {
        m: {
            "songs": len(rows),
            "answered": sum(body["songs"][r][0] in got for r in rows),
            "unsure": sum(got.get(body["songs"][r][0]) == [UNSURE] for r in rows),
            "none": sum(got.get(body["songs"][r][0]) == [] for r in rows),
        }
        for m, got in said.items()
    }
    out = {"means": {t.name: t.means for t in all_tags}, "songs": songs, "models": asked}
    return {"page": hashlib.sha256(json.dumps(out, ensure_ascii=False).encode()).hexdigest()[:8], **out}


def html(sheet: dict) -> str:
    """Titles and names are outside text: "<" cannot end the block they stand in, and the page shows them as text only."""
    shown = {"page": sheet["page"], "means": sheet["means"], "songs": [{k: s[k] for k in ("title", "film", "singers", "year", "tags")} for s in sheet["songs"]]}
    data = json.dumps(shown, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    before, after = TEMPLATE.read_text(encoding="utf8").split("/*DATA*/")
    return before + data + after


def check_word(page: str, letters: str) -> str:
    total = 0
    for c in page + letters:
        total = (total * 31 + ord(c)) % 26**4
    return "".join(chr(97 + total // 26**n % 26) for n in range(4))


def read_result(text: str, sheet: dict) -> list[int]:
    """The answers in the text that the page copied, 0 for an open one. With several texts the last one counts."""
    found = re.findall(r"moods1\s+([0-9a-f]{8})\s+([a-p][a-p\s]*?)\s+([a-z]{4})(?![a-z])", text.lower())
    if not found:
        raise ValueError("this is not the text that the page copies: it begins with moods1")
    count = sum(len(s["tags"]) for s in sheet["songs"])
    page, letters, check = found[-1]
    # The check word can look like answers, so the length decides where they end.
    letters = re.sub(r"\s", "", letters)
    if page != sheet["page"]:
        raise ValueError(f"these answers belong to the page {page}, not to {sheet['page']}")
    if len(letters) != (count + 1) // 2 or check != check_word(page, letters):
        raise ValueError("a part of the text is missing or changed: please copy it once more")
    both = [ord(c) - 97 for c in letters]
    return [x for n in both for x in divmod(n, 4)][:count]


def _share(votes: Counter) -> float | None:
    judged = votes[RIGHT] + votes[WRONG]
    return votes[RIGHT] / judged if judged else None


def report(sheet: dict, people: list[list[int]]) -> str:
    """For each model: how many of its tags are right, one by one and in all, and if it passes. "Don't know" counts for nothing."""
    out = [f"{len(people)} {'person' if len(people) == 1 else 'people'}, {len(sheet['songs'])} songs on the page"]
    if len(people) < 2:
        out.append("The plan asks for two people. This is the view of one.")
    size = sum(len(s["tags"]) for s in sheet["songs"])
    given = [sum(a > 0 for a in answers) / size if size else 0.0 for answers in people]
    done = bool(given) and min(given) >= FINISHED
    for model, asked in sheet["models"].items():
        votes: dict[str, Counter] = defaultdict(Counter)
        for answers in people:
            each = iter(answers)
            for song in sheet["songs"]:
                for tag in song["tags"]:
                    vote = next(each)
                    if model in song["by"][tag]:
                        votes[tag][vote] += 1
        every = sum(votes.values(), Counter())
        out += ["", f"== {model}: {asked['answered']} of {asked['songs']} songs answered, {asked['unsure']} not sure, {asked['none']} without a fitting tag"]
        good, go, few = [], [], []
        for tag in sorted(votes, key=lambda t: (-(_share(votes[t]) or 0), t)):
            v, share = votes[tag], _share(votes[tag])
            judged = v[RIGHT] + v[WRONG]
            word = "too few votes" if judged < FEW else "goes" if share < DROP else "stays"
            (few if judged < FEW else go if share < DROP else good).append(tag)
            shown = "    -" if share is None else f"{share:5.0%}"
            out.append(f"  {tag:12s} {shown}  {v[RIGHT]:4d} right {v[WRONG]:4d} wrong {v[UNKNOWN]:4d} not known  {word}")
        share = _share(every)
        judged = every[RIGHT] + every[WRONG]
        out.append(f"  In all: {'nothing judged' if share is None else f'{share:.1%} right, {every[RIGHT]} of {judged}'}. Not known: {every[UNKNOWN]}, open: {every[0]}.")
        if go or few:
            kept = sum((votes[t] for t in good), Counter())
            rest = _share(kept)
            out.append(f"  Without the tags that go or have too few votes: {'nothing left' if rest is None else f'{rest:.1%} right'}. This does not decide the gate.")
        if not done:
            out.append(f"  GATE 1: not decided, only {min(given, default=0):.0%} of the page is answered.")
        elif share is None:
            out.append("  GATE 1: not decided, nobody knew the songs.")
        else:
            said = "passed" if share >= GATE else "not passed"
            out.append(f"  GATE 1: {said} ({GATE:.0%} are needed). Tags that go: {', '.join(go) or 'none'}. Too few votes to ship: {', '.join(few) or 'none'}.")
    return "\n".join(out)


def save(folder: Path, sheet: dict) -> Path:
    (folder / f"page-{sheet['page']}.json").write_text(json.dumps(sheet, ensure_ascii=False), encoding="utf8")
    out = folder / f"check-the-moods-{sheet['page']}.html"
    out.write_text(html(sheet), encoding="utf8")
    return out


def of_text(folder: Path, text: str) -> dict:
    """The page that a copied text belongs to."""
    found = re.findall(r"moods1\s+([0-9a-f]{8})", text.lower())
    file = folder / f"page-{found[-1]}.json" if found else None
    if not file or not file.exists():
        raise ValueError("no page is known for this text")
    return json.loads(file.read_text(encoding="utf8"))
