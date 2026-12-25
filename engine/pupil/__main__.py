"""python -m pupil <command>: README.md says which."""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from evals.facts import REPO
from nextsong.label import Stop

from . import data, exam, facts, hindi, start, teacher
from .leak import Guard


def forecast() -> dict:
    """From the real data, counted with the base model's own tokenizer: `tokens` in card.json. Without it: three letters a token."""
    card = json.loads(data.CARD.read_text(encoding="utf-8"))
    return start.forecast(card["tokens"]["train"], card["train"]["examples"])


def main() -> None:
    p = argparse.ArgumentParser(prog="python -m pupil", description=__doc__)
    p.add_argument("command", choices=("hindi", "facts", "data", "leak", "forecast", "teacher", "pack", "start", "fetch", "stop", "test"))
    p.add_argument("run", nargs="?", default="")
    p.add_argument("--world", type=Path)
    p.add_argument("--bucket", default="")
    p.add_argument("--half", choices=("tuning", "check"), default="tuning")
    p.add_argument("--why", default="")
    p.add_argument("--rules", action="store_true")
    p.add_argument("--run", dest="ask", action="store_true")
    a = p.parse_args()
    folder = REPO / "ask" / json.loads((REPO / "engine/pupil/facts.json").read_text(encoding="utf-8"))["graph"] if facts.FILE.exists() else next((REPO / "ask").iterdir())
    name = Path(a.run).name or time.strftime("%Y%m%d-%H%M", time.gmtime())
    if a.command == "hindi":
        hindi.write(folder)
    elif a.command == "facts":
        facts.write(folder, a.world)
    elif a.command == "data":
        print(data.write())
    elif a.command == "leak":
        guard, count = Guard.exam(), 0
        for part in data.SIZES:
            for row in data.rows_in(data.newest() / f"{part}.jsonl"):
                guard.keeps(data.texts(row))
                count += 1
        print(f"{count} examples, too near to the exam: {dict(guard.dropped) or 'none'}")
        sys.exit(bool(guard.dropped))
    elif a.command == "forecast":
        print(json.dumps(forecast(), indent=1))
    elif a.command == "teacher":
        rows = data.rows_in(data.newest() / "train.jsonl")
        print(json.dumps(teacher.forecast(teacher.questions(rows))))
        if a.ask:
            print(teacher.run(rows, start.purse()))
        else:
            for q in teacher.questions(rows)[:3]:
                print(q["asked"]["messages"][1]["content"])
    elif a.command == "pack":
        print(start.pack(name))
    elif a.command == "start":
        if not a.bucket:
            p.error("--bucket NAME/song-next-door-lab")
        print(f"job {start.start(a.bucket, name)}, run {name}")
    elif a.command == "fetch":
        print(start.fetch(name))
    elif a.command == "stop":
        known = json.loads((start.RUNS / name / "job.json").read_text(encoding="utf-8"))
        start.hub().cancel_job(job_id=known["job"])
    elif a.rules:
        sys.exit(not exam.rules_again())
    else:
        exam.test(Path(a.run), a.half, a.why)


if __name__ == "__main__":
    try:
        main()
    except Stop as e:
        sys.exit(str(e))
