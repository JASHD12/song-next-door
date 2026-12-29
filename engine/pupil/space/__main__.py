"""python -m pupil.space <command>, in engine/. README.md says more. No command here sends anything."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from . import build, cards


def main() -> None:
    p = argparse.ArgumentParser(prog="python -m pupil.space", description=__doc__)
    p.add_argument("command", choices=("numbers", "cards", "build"))
    p.add_argument("run", nargs="?", type=Path, help="the folder of the run, for numbers and build")
    p.add_argument("--name", default="NAME", help="the owner's name at Hugging Face, for the links in the cards")
    a = p.parse_args()
    if a.command == "cards":
        cards.write(json.loads(cards.NUMBERS.read_text(encoding="utf-8")))
        return
    if a.run is None:
        p.error("which run? For example pupil/runs/20261229-1243")
    if a.command == "numbers":
        cards.NUMBERS.write_text(json.dumps(cards.numbers(a.run), indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    else:
        for folder, size in build.build(a.run, a.name).items():
            print(f"{build.OUT / folder}: {size / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
