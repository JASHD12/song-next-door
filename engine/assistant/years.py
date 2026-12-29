"""Songs whose year is not that of the recording. A film of 2024 can hold a song that Kishore Kumar sang in 1958. Then "From 2024" would be no true reason.

evals/voices.tsv says until when some famous singers made new records. A song with one of them and a later year counts as a song of an unknown year, unless
new-records.tsv says that somebody looked: another singer of the same name, or a new record on which a singer of today sings beside the old voice.

The files with the years stay as they are, because the comparisons were made with them. Beside them stands ask/<version>/undated.json, and whoever reads a
year for the assistant or for the demo leaves these out: tools/ask-files.ts, pupil/space/build.py. Run in the engine folder: python -m assistant.years
"""

from __future__ import annotations

import csv
import json
import re
from collections.abc import Iterable
from pathlib import Path

from evals.facts import REPO, _table
from nextsong.search import fold

from .graph.steps import P_NAME, S_SINGERS, S_YEAR, S_YEAR_WAY

NAME = "undated.json"
CHECKED = Path(__file__).with_name("new-records.tsv")
NEAR = 1  # a song often comes out in the year before its film
IN_TEXT = re.compile(r"\. From (\d{4}), the \d{4}s")  # see `text` in texts.py


def new_records() -> dict[int, int]:
    """Apple's number of a song -> its year, for the songs whose late year is right."""
    with CHECKED.open(encoding="utf-8") as f:
        return {int(row[0]): int(row[1]) for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE) if row and not row[0].startswith("#")}


def too_late(year: int, names: Iterable[str], voices: dict[str, tuple[int, int]], right: int = 0) -> tuple[int, int] | None:
    """voices: folded singer -> first and last year of their own new records. right: the year that somebody has checked.
    None: the year can be right. Else the years in which all these voices made records, so the recording is from then."""
    here = [voices[n] for n in map(fold, names) if n in voices]
    if not here or year <= min(last for _, last in here) or (right and abs(year - right) <= NEAR):
        return None
    return max(first for first, _ in here), min(last for _, last in here)


def undated(page: dict, graph: dict, texts: dict) -> dict:
    """The rows whose year is not that of the recording, for each of the three files with years: songs.json, graph.json, texts.json.
    Those of songs.json with the years in which the old voices made records, so that a wish for 1935 or 2031 does not find them."""
    if not page["version"] == graph["data"] == texts["data"]:
        raise ValueError("these files belong to different versions of the songs")
    voices, checked = {fold(name): (int(first), int(last)) for name, first, last in _table("voices.tsv")}, new_records()
    out: dict[str, list] = {"list": [], "graph": [], "texts": []}
    for row, (song, facts, text) in enumerate(zip(page["songs"], graph["songs"], texts["texts"], strict=True)):
        # One of the two lists may name a singer whom the other one leaves out
        names = [page["singers"][k] for k in song[3]] + [graph["people"][k][P_NAME] for k in facts[S_SINGERS]]
        said = IN_TEXT.search(text)
        for name, year in (("list", song[4]), ("graph", facts[S_YEAR]), ("texts", int(said[1]) if said else 0)):
            if sang := too_late(year, names, voices, checked.get(song[0], 0)):
                out[name].append([row, *sang] if name == "list" else row)
    return {"data": page["version"], **out}


def without(graph: dict, rows: Iterable[int]) -> None:
    """Takes the years of these songs out of what stands in graph.json."""
    for row in rows:
        graph["songs"][row][S_YEAR] = graph["songs"][row][S_YEAR_WAY] = 0


def made(version: str) -> dict:
    ask, read = REPO / "ask" / version, lambda file: json.loads(file.read_text(encoding="utf-8"))
    return undated(read(REPO / "site/public/data" / version / "songs.json"), read(ask / "graph.json"), read(ask / "texts.json"))


if __name__ == "__main__":
    now = json.loads((REPO / "site/public/data/version.json").read_text(encoding="utf-8"))["version"]
    found = made(now)
    (REPO / "ask" / now / NAME).write_text(json.dumps(found, separators=(",", ":")) + "\n", encoding="utf-8")
    print(", ".join(f"{name}: {len(found[name])}" for name in ("list", "graph", "texts")), "songs with the year of something newer")
