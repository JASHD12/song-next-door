"""Listening data for the test of playlist orders, with the 14,634 songs of the site and only open facts.

python -m lab.order_data writes SONG_SOUND/order (outside the repo): plays.parquet and songs.jsonl, in the form of
nextsong.songs. The number of a song there is its row on the site. Years, languages, films and singers come from
facts-<version>.jsonl, which holds nothing from Apple. Plays of songs that the site does not have are left out, so two
songs with such a play between them count as neighbours.
"""

from __future__ import annotations

import json
import os
from collections import defaultdict
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq

from nextsong import songs
from nextsong.language import NAMES
from nextsong.lines import json_lines
from nextsong.rank import WORLD, base_title
from nextsong.score import Plays
from nextsong.search import fold
from nextsong.titles import singers

from .sound_fetch import FACTS, HOME, SOUND

LISTENING = Path(os.environ.get("LISTENING", HOME / "world-raw" / "data" / "world"))
OUT = SOUND / "order"
CODE = {name: code for code, name in NAMES.items()}


def rows_of(facts: list[dict], clean: list[dict]) -> np.ndarray:
    """For each song of the listening data its row on the site, or -1. By recording number, else by the whole title and a singer."""
    by_number: dict[str, int] = {}
    by_title: dict[str, list[int]] = defaultdict(list)
    for f in facts:
        for m in f.get("mbids", ()):
            by_number.setdefault(m, f["row"])
        by_title[fold(f["title"])].append(f["row"])
    people = [{fold(n) for n in f["singers"]} for f in facts]
    out = np.full(len(clean), -1)
    for i, f in enumerate(clean):
        found = next((by_number[m] for m in f["mbids"] if m in by_number), None)
        if found is None and f["title"]:
            names = {fold(n) for n in f["singers"]}
            for title in dict.fromkeys((fold(f["title"]), fold(base_title(f["title"])))):
                found = next((r for r in by_title.get(title, ()) if people[r] & names), None)
                if found is not None:
                    break
        if found is not None:
            out[i] = found
    return out


def as_clean(fact: dict) -> dict:
    """An open fact in the form that the engine reads."""
    code = WORLD if fact.get("foreign") else CODE.get(fact.get("language", ""), "")
    out = {
        "title": fact["title"],
        "version": "",
        "singers": list(dict.fromkeys(s for n in fact["singers"] for s in singers(n))),
        "film": fold(fact.get("film", "")),
        "film_sure": "film" in fact,
        "listeners": 0,
    }
    return out | ({"year": fact["year"]} if fact.get("year") else {}) | ({"sure_language": code} if code else {}) | {"mbids": fact.get("mbids", [])}


def only(plays: Plays, row: np.ndarray, count: int) -> Plays:
    """The plays of the site's songs. The same song twice in a row becomes one play, as in songs.build."""
    song = row[plays.song]
    keep = song >= 0
    listener, visit, song, month, film = (x[keep] for x in (plays.listener, plays.visit, song, plays.month, plays.film))
    again = np.r_[False, (song[1:] == song[:-1]) & (visit[1:] == visit[:-1])]
    return Plays(*(x[~again] for x in (listener, visit, song, month, film)), count)


def main(log=print) -> None:
    facts, clean = json_lines(FACTS), json_lines(LISTENING / "songs.jsonl")
    # best known songs first in the listening data, and no more than its numbers and singers are needed
    row = rows_of(facts, [{k: f[k] for k in ("title", "singers", "mbids")} for f in clean])
    more: dict[int, list[str]] = defaultdict(list)
    for i in np.flatnonzero(row >= 0).tolist():
        more[int(row[i])] += clean[i]["mbids"]
    del clean
    log(f"{len(np.unique(row[row >= 0])):,} of {len(facts):,} songs are in the listening data, as {int((row >= 0).sum()):,} spellings")
    t = pq.read_table(LISTENING / "plays.parquet")
    plays = only(Plays(*(np.asarray(t[c]) for c in ("listener", "visit", "song", "month", "film")), len(row)), row.astype(np.int32), len(facts))
    new = [as_clean(f) for f in facts]
    reach = np.bincount(np.unique(plays.listener.astype(np.int64) * len(facts) + plays.song) % len(facts), minlength=len(facts))
    for r, f in enumerate(new):
        f["listeners"] = int(reach[r])
    songs.save(plays, new, OUT)
    (OUT / "all_mbids.json").write_text(json.dumps({r: list(dict.fromkeys(m)) for r, m in sorted(more.items())}))
    log(f"{len(plays.song):,} of {len(t):,} plays, {len(np.unique(plays.listener)):,} listeners")


if __name__ == "__main__":
    main()
