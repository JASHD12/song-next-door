"""The music graph, step by step. Run in the engine folder: python -m assistant.graph <step>

fetch     asks MusicBrainz and Wikidata (about two hours the first time; can be stopped and started again)
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

from .. import __main__ as main
from . import fetch as f_

KEPT = Path(os.environ.get("SONG_GRAPH") or main.HOME.parent / "song-graph").resolve()
BOXES = ("films", "recordings", "moved", "works", "named", "items", "people")


def _box(name: str) -> f_.Kept:
    return f_.Kept(KEPT / f"{name}.jsonl")


def fetch() -> None:
    KEPT.mkdir(exist_ok=True)
    facts = main._facts()
    films = f_.films(_box("films"))
    ids = [i for f in facts for i in f.get("mbids", ())]
    found = _box("recordings").fill(ids, f_.MANY, f_.recordings)
    now = _box("moved").fill([i for i in ids if not found[i]], 1, f_.moved)
    # A song without a recording is looked for by its title and first singer.
    open_ = [f for f in facts if f.get("singers") and not any(found.get(i) or now.get(i) for i in f.get("mbids", ()))]
    named = _box("named").fill([f"{f['title']}|{f['singers'][0]}" for f in open_], 1, f_.by_name)
    more = [i for some in named.values() for i in some or ()]
    works = _box("works").fill([*(i for i in ids if found[i]), *(r["id"] for r in now.values() if r), *more], f_.MANY, f_.works)
    recs = [r for some in (found, now, *(x or {} for x in named.values())) for r in some.values() if r]
    people = {c[0] for r in recs for credit in (r["credit"], *(g["credit"] for g in r["groups"].values() if "Soundtrack" in g["kinds"])) for c in credit}
    people |= {mb for some in works.values() for w in some or () for _, mb, _ in w["people"]}
    items = _box("items").fill(sorted(people), f_.PEOPLE, f_.items)
    wanted = {i for some in items.values() for i in some or ()} | {r["x"] for key in ("composer", "lyricist") for r in films[key] if r["x"].startswith("Q")}
    about = _box("people")
    about.fill(sorted(wanted), f_.PEOPLE, f_.people)
    about.fill(sorted({m for p in list(about.got.values()) for m in (p or {}).get("member", ()) if m.startswith("Q")}), f_.PEOPLE, f_.people)


STEPS = {"fetch": fetch}

if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] not in STEPS:
        sys.exit(__doc__)
    STEPS[sys.argv[1]]()
