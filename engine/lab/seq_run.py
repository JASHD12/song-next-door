"""Trains the model of one turn, or takes the one that lies in LAB_SEQ already, and asks it. Without torch nothing here works.

    python -m lab.seq_run <turn> [key=value ...]     one training, for the processor or a graphics card (device=cuda)

    python -m lab.seq_run curve [key=value ...]      the practice with 10, 30 and 100 percent of the learners

turn: 1 to 5, "practice", or "practice-30" for 30 percent of its learners. A practice also takes the test (seq_exam.py), and
its result goes into docs/lab-sequence-practice.json. In a practice the best share of a mixture is chosen on the very people
that are tested, so there the mixtures look a little better than they are.
"""

from __future__ import annotations

import json
import sys
import time

import numpy as np

from . import data, limits, seq_data
from .looks import settings_name

PRACTICE = data.HOME / "docs/lab-sequence-practice.json"
PARTS = (10, 30, 100)
MOST_GB = 4.0


def said(made: seq_data.Made, shape: dict, how: dict, log=print, then: dict | None = None) -> dict:
    """{"visits": best_next for every moment, "songs": for each song alone}.
    then: the second training (seq_model.Liked), with "rounds" and "rate" of its own. It begins with the finished model of `how`."""
    from . import seq_model as M

    shape, how = dict(shape), dict(how)
    of, names = M.names_of(made.singers, made.film) if shape.pop("facts", False) else (None, 0)
    s, key = M.Shape(len(made.shop.songs), names=names, **shape), {"shape": shape | {"names": names}, "how": {k: v for k, v in how.items() if k not in ("threads", "device")}}
    base = folder = made.folder / settings_name(key)
    more: dict = {}
    if then:
        then = dict(then)
        if not (base / "said.npz").exists():
            said(made, shape | ({"facts": True} if names else {}), how, log)
        folder = made.folder / settings_name(key | {"then": then})
        how |= {"epochs": then.pop("rounds"), "rate": then.pop("rate"), "warm": 0.0}
        liked = M.Liked(**then)
        more = {"base": base, "liked": liked, "lists": next_songs(made, max(1, liked.among))}
    file = folder / "said.npz"
    if not file.exists():
        start = time.time()
        model = M.train(made.train, s, M.Training(**how), folder, of, log=log, **more)
        visits, alone = M.best_next(model, seq_data.unpacked(made.moments.visits), made.indian), M.best_next(model, [[r] for r in range(s.songs)], made.indian, 150)
        np.savez(folder / "said.tmp.npz", visits=visits[0], visits_chance=visits[1], songs=alone[0], songs_chance=alone[1])
        (folder / "said.tmp.npz").rename(file)
        log(f"  {folder.name}: {time.time() - start:.0f} seconds, {sum(p.numel() for p in model.parameters()):,} numbers, at most {limits.highest()} GB")
    with np.load(file) as z:
        return {"visits": (z["visits"], z["visits_chance"]), "songs": (z["songs"], z["songs_chance"])}


def next_songs(made: seq_data.Made, most: int) -> np.ndarray:
    """The first songs of today's list of each song, filled up with the number of songs. One row more, for places that are filled up."""
    n = len(made.shop.songs)
    out = np.full((n + 1, most), n)
    for r, found in made.shop.next.items():
        some = [b for b, _, _ in found[:most]]
        out[r, : len(some)] = some
    return out


THEN = {"loss": "s-dpo", "beta": 1.0, "against": 8, "among": 30, "rounds": 2, "rate": 3e-4}


def settings_of(words: tuple[str, ...]) -> tuple[dict, dict, dict, dict | None]:
    """Words like size=64. Those that begin with "then." belong to the second training: then.loss=bpr."""
    from .experiments import sequence

    s = sequence.EXPERIMENT.settings
    shape, how, page = dict(s["shape"]), dict(s["training"]) | {"seed": 1}, dict(s["page"])
    then = dict(THEN) if any(w.startswith("then.") for w in words) else None
    for w in words:
        key, _, value = w.partition("=")
        if key.startswith("then."):
            key = key[5:]
            then[key] = value if key == "loss" else type(THEN[key])(float(value))
            continue
        where = shape if key in shape or key == "facts" else page if key in page else how
        where[key] = value if key == "device" else type(where.get(key, 1))(float(value))
    return shape, how, page, then


def body() -> str:
    from .experiments import sequence
    from .experiments.world import site_songs

    return site_songs(sequence.EXPERIMENT.settings["site"])


def keep(name: str, value: dict) -> None:
    """Every practice run is written down, also the bad ones."""
    old = json.loads(PRACTICE.read_text(encoding="utf8")) if PRACTICE.exists() else {}
    PRACTICE.write_text(json.dumps(old | {name: value}, ensure_ascii=False, indent=1) + "\n", encoding="utf8")


def main(turn: str, *words: str) -> None:
    from .seq_exam import CONTROL, LISTS, MODEL, exam, line, table, together

    limits.guard(MOST_GB)
    shape, how, page, then = settings_of(words)
    made = seq_data.make("world", turn, body(), page)
    print(turn, shape, how, then or "", flush=True)
    answer = said(made, shape, how, lambda x: print(x, flush=True), then)
    if turn.startswith("practice"):  # the tuning months are only looked at through "lab run sequence", which writes it down
        all_, chosen = together([exam(made, {"model": answer}, slow=False)], [MODEL, LISTS, CONTROL])
        found = table(all_)
        for name, one in found.items():
            print(line(name, one))
        print("  shares", chosen)
        keep(" ".join((turn, *words)), {"shape": shape, "training": {k: v for k, v in how.items() if k != "device"}, "then": then, "best share": chosen, **found})


def curve(*words: str) -> None:
    """10, 30 and 100 percent of the learners of the practice. Every part has all songs of the site to choose from, and only
    moments count where both songs are on the page of all three parts."""
    from .seq_exam import CONTROL, LISTS, MODEL, Page, exam, line, table, together

    limits.guard(MOST_GB)
    shape, how, page, then = settings_of(words)
    turns = [seq_data.make("world", f"practice-{share}", body(), page | {"least": 0}) for share in PARTS]
    common = set.intersection(*(set(t.at.tolist()) for t in turns))
    out = {}
    for share, made in zip(PARTS, turns, strict=True):
        answer = said(made, shape, how, lambda x: print(x, flush=True), then)
        m, there = made.moments, np.array([s in common for s in made.at.tolist()])
        newest = np.array([v[-1] for v in Page(made).visits])
        all_, chosen = together([exam(made, {"model": answer}, slow=False)], [MODEL, LISTS, CONTROL])
        fits = there[newest] & there[m.target]
        for f in ("listener", "foreign", "same_film"):
            setattr(all_, f, getattr(all_, f)[fits])
        all_.hits = {k: v[fits] for k, v in all_.hits.items()}
        found = table(all_)
        out[f"{share} percent"] = {"learners": len(np.unique(made.train.listener)), "plays": len(made.train.song), "moments": int(fits.sum()), "best share": chosen, **found}
        print(share, "percent")
        for name, one in found.items():
            print(line(name, one))
    keep("curve", {"shape": shape, "training": how, "parts": out})


if __name__ == "__main__":
    limits.small("lab.seq_run")
    curve(*sys.argv[2:]) if sys.argv[1] == "curve" else main(*sys.argv[1:])
