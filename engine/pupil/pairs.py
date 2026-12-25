"""Makes pairs for DPO: the right form against a wrong form that the pupil wrote itself for the same wish. Our code is the judge, no person: "DPO with a checker".

It runs on the rented card beside dpo.py, right after the pupil has answered, so it needs nothing but Python. The wishes are the ones in ask.jsonl.
"""

from __future__ import annotations

import json
import random
import re
import unicodedata
from collections import Counter

LEAST = 500  # with fewer there is too little to learn from. Then dpo.py stops and gives the card back
A_WISH = 2  # pairs
KIND, SPEECH = 0.25, 0.40  # no kind of mistake is more than a quarter of the pairs, no language more than two fifths
# Fields that go wrong together. A form with several mistakes counts for the first of these groups
GROUPS = (
    ("years", ("from", "to")),
    ("people", ("singers", "composers", "notSingers", "by")),
    ("films", ("films", "notFilms")),
    ("titles", ("title", "like", "same", "words")),
)


def form(said: str | None) -> dict | None:
    """The first JSON object of an answer, or None."""
    try:
        got, _ = json.JSONDecoder().raw_decode((said or "").strip())
    except json.JSONDecodeError:
        return None
    return got if isinstance(got, dict) else None


def _plain(x):
    """Capitals, points and the order in a list change nothing."""
    if isinstance(x, list):
        return sorted({_plain(y) for y in x if y}, key=str)
    if isinstance(x, str):
        return re.sub(r"[\W_]+", " ", unicodedata.normalize("NFKC", x).lower()).strip()
    return x


def meaning(plan: dict | None) -> dict | None:
    """What a form says to the site: empty fields say nothing, and only songs have other fields."""
    if plan is None:
        return None
    kind = plan.get("kind", "songs")
    fields = {k: v for k, x in plan.items() if k not in ("kind", "speech") and (v := _plain(x))} if kind == "songs" else {}
    return {"kind": kind, "speech": plan.get("speech", "en"), **fields}


def mistake(right: dict, wrong: dict | None) -> str:
    """The kind of mistake, for the balance. "": both mean the same."""
    a, b = meaning(right), meaning(wrong)
    if b is None:
        return "no form"
    if a == b:
        return ""
    if a["kind"] != b["kind"]:
        return "kind"
    wrong_fields = [k for k in sorted({*a, *b}) if a.get(k) != b.get(k)]
    for group, fields in GROUPS:
        if any(k in fields for k in wrong_fields):
            missing = all(k not in b for k in wrong_fields)
            return f"{group} left out" if missing else group
    return wrong_fields[0]


def pairs(rows: list[dict], said: dict[str, list[str]], seed: int, kind: float = KIND, speech: float = SPEECH) -> tuple[list[dict], dict]:
    """rows: wishes with their right form. said: id -> what the pupil wrote. Gives the pairs, and the counting of them."""
    found, samples, right = [], 0, 0
    for row in rows:
        seen: list = []
        for one in said.get(row["id"], ()):
            samples += 1
            what, means = mistake(row["plan"], form(one)), meaning(form(one)) or one
            right += not what
            if what and means not in seen and len(seen) < A_WISH:
                seen.append(means)
                found.append(
                    {
                        "id": row["id"],
                        "mistake": what,
                        "speech": row["speech"],
                        "part": row["part"],
                        "chosen": json.dumps(row["plan"], ensure_ascii=False, separators=(",", ":")),
                        "rejected": one.strip(),
                    }
                )
    random.Random(seed).shuffle(found)
    kept = balanced(found, kind, speech)
    count = {
        "wishes": len(said), "samples": samples, "right": right, "found": len(found), "pairs": len(kept),
        "found_mistakes": dict(Counter(p["mistake"] for p in found).most_common()),
        "mistakes": dict(Counter(p["mistake"] for p in kept).most_common()), "speech": dict(Counter(p["speech"] for p in kept)),
        "parts": dict(Counter(p["part"] for p in kept).most_common()),
    }  # fmt: skip
    return kept, count


def balanced(found: list[dict], kind: float, speech: float) -> list[dict]:
    """Drops one pair after the other from what there is too much of, until every share fits. All at once would drop far more than needed."""
    heaps: dict[tuple, list[int]] = {}
    for i, p in enumerate(found):
        heaps.setdefault((p["mistake"], p["speech"]), []).append(i)
    count = [Counter(p["mistake"] for p in found), Counter(p["speech"] for p in found)]
    shares = [share if len(c) * share > 1 else 1 for c, share in zip(count, (kind, speech), strict=True)]  # with too few different ones no share could ever fit
    while total := count[0].total():
        over = {k: [max(0, c[x] - max(1, share * total)) for c, x, share in zip(count, k, shares, strict=True)] for k, heap in heaps.items() if heap}
        # What is too much in both ways goes first
        worst = max(over, key=lambda k: (sum(x > 0 for x in over[k]), sum(over[k]), len(heaps[k]), k))
        if not any(over[worst]):
            break
        heaps[worst].pop()
        for c, x in zip(count, worst, strict=True):
            c[x] -= 1
    kept = {i for heap in heaps.values() for i in heap}
    return [p for i, p in enumerate(found) if i in kept]
