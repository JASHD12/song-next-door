"""Listening data by name. A name stands for files with known checksums, so a number can always be traced to its data.

data.json, in git, holds the checksums; the files themselves never go into git. They lie in the folder LAB_DATA, or in data/
of the repo as for the engine. The version of a data set is made from the checksums.

Two things cannot be read here by accident: the listeners kept for the final test (trial.groups) are always left out, and
the check months are left out unless the experiment was allowed to look at them (looks.py).
"""

from __future__ import annotations

import hashlib
import json
import os
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq

from nextsong import evaluate
from nextsong.score import Plays
from nextsong.trial import groups

from . import limits
from .looks import Permit

HERE = Path(__file__).resolve().parent
HOME = HERE.parent.parent
FILES = ("plays.parquet", "songs.jsonl")
FACTS = ("title", "version", "singers", "film", "film_sure", "listeners", "foreign")  # what the engine reads; the rest only costs memory


class Wrong(Exception):
    """The data is missing, or it is not the data that the name stands for."""


@dataclass(frozen=True)
class Listening:
    name: str
    version: str
    listeners: int  # of the whole data set, because the turns of the test are drawn from this number
    plays: Plays
    facts: list[dict]
    months: str  # "tune" or "check"

    def splits(self) -> list[evaluate.Split]:
        """The five turns: who the methods learn from, and whom they have to guess."""
        return {"tune": evaluate.tuning_splits, "check": evaluate.check_splits}[self.months](self.listeners)


def folder(name: str) -> Path:
    return Path(os.environ.get("LAB_DATA") or HOME / "data") / name


def checksum(file: Path) -> str:
    with file.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def named(files: dict[str, str]) -> str:
    """The version: ten signs made from the checksums of all files."""
    return hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()[:10]


def list_file() -> Path:
    """LAB_LIST is for tests, which bring data of their own."""
    return Path(os.environ.get("LAB_LIST") or HERE / "data.json")


def known() -> dict[str, dict]:
    file = list_file()
    return json.loads(file.read_text(encoding="utf8")) if file.exists() else {}


def describe(where: Path, about: dict) -> dict:
    """The entry of a data set in data.json."""
    files = {f: checksum(where / f) for f in FILES}
    rows = pq.ParquetFile(where / "plays.parquet").metadata.num_rows
    with (where / "songs.jsonl").open(encoding="utf8") as f:
        songs = sum(1 for _ in f)
    return {"version": named(files), "files": files, "plays": rows, "songs": songs, **about}


def check(name: str) -> str:
    """The version, if the files are the ones that data.json names."""
    entry = known().get(name)
    if entry is None:
        raise Wrong(f"no data set is called {name}")
    for file, wanted in entry["files"].items():
        path = folder(name) / file
        if not path.exists():
            raise Wrong(f"{path} is missing. LAB_DATA must name the folder that holds {name}/")
        if checksum(path) != wanted:
            raise Wrong(f"{path} is not the file of version {entry['version']}")
    return entry["version"]


def load(name: str, permit: Permit | None = None) -> Listening:
    """The plays up to July 2026. With a permit, which only looks.permit() gives, the check months too."""
    version = check(name)
    table = pq.ParquetFile(folder(name) / "plays.parquet")

    def column(which: str) -> np.ndarray:
        return np.asarray(table.read([which])[which])

    listener = column("listener")
    listeners = int(listener.max()) + 1
    end = evaluate.END if permit else evaluate.TEST
    month = column("month")
    keep = (groups(listeners)[listener] == 0) & (month < end)
    facts = []
    # Line by line, and equal names kept once: all at once takes a gigabyte. Only "\n" ends a line, see nextsong/lines.py.
    with (folder(name) / "songs.jsonl").open(encoding="utf8", newline="\n") as lines:
        for line in lines:
            f = json.loads(line)
            few = {sys.intern(k): f[k] for k in FACTS if k in f}
            facts.append(few | {"singers": [sys.intern(s) for s in f["singers"]], "film": sys.intern(f["film"])})
    # The engine multiplies listeners and songs, so these two need 64 bits. The others stay small.
    plays = Plays(listener[keep].astype(np.int64), column("visit")[keep], column("song")[keep].astype(np.int64), month[keep], column("film")[keep], len(facts))
    del listener, month, keep
    limits.free()
    return Listening(name, version, listeners, plays, facts, "check" if permit else "tune")
