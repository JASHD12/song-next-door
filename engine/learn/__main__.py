"""Learning from visitors' likes and skips. Switched off, see docs/ML-PLAN.md, section 9. In the engine folder:

.venv/bin/python -m learn step     one look at the votes that "npm run votes" has fetched. It changes files only if the gate says yes
.venv/bin/python -m learn compare  the learned version against today's engine, on the same pages
.venv/bin/python -m learn back     the version before
.venv/bin/python -m learn examples writes check/learn.json anew, after a new export of the songs
.venv/bin/python -m learn pretend  what all this can do, with pretend visitors. About 40 minutes; add "quick" for a short look, or alarms, learning, engines or false for one part
"""

from __future__ import annotations

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VOTES = ROOT / "data/votes.json"  # data/ never gets into git


def main(words: list[str]) -> int:
    from .steps import Books

    word = words[0] if words else ""
    books, day = Books(ROOT / "engine/learn", ROOT / "site/learned.json"), datetime.now(UTC).strftime("%Y-%m-%d")
    if word == "back":
        print(books.back(day))
    elif word == "pretend":
        from .trials import run

        run("quick" in words, tuple(w for w in words[1:] if w != "quick"))
    elif word == "examples":
        from studies import website

        from .examples import examples

        body = examples(website()[0], json.loads((ROOT / "site/public/data/version.json").read_text(encoding="utf8"))["version"])
        (ROOT / "check/learn.json").write_text(json.dumps(body, separators=(",", ":")) + "\n", encoding="utf8")
    elif word in ("step", "compare"):
        if not VOTES.exists():
            print("There are no votes here. Fetch them first: npm run votes")
            return 1
        answer = json.loads(VOTES.read_text(encoding="utf8"))
        if word == "compare":
            print("\n".join(compared(answer, (books.current() or {}).get("step", 0))))
            return 0
        from studies import website

        from .pools import pools_of
        from .steps import step

        shop, _ = website()
        version = json.loads((ROOT / "site/public/data/version.json").read_text(encoding="utf8"))["version"]
        print("\n".join(step(books, shop, pools_of(shop), answer, version, day).text))
    else:
        print(__doc__)
        return 1
    return 0


def compared(answer: dict, step: int) -> list[str]:
    from .live import duel

    if not step:
        return ["Nothing learned is in use, so there are no two engines to compare."]
    found = duel(answer["sums"], step)
    if not found:
        return ["Not enough votes yet for a comparison."]
    end = "The learned version is worse. Take it out: python -m learn back" if found.high < 0 else "It is better." if found.low > 0 else "No clear difference."
    return [f"Step {step}: {found.new:.1f}% liked. Today's engine on the same pages: {found.today:.1f}%.",
            f"Difference {found.lead:+.1f} points (95% range {found.low:+.1f} to {found.high:+.1f}), {found.votes:,} votes. {end}"]  # fmt: skip


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
