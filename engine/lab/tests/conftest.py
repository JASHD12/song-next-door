"""A lab of its own for each test, with made-up data: nothing is written into the repo."""

import json

import pytest
from small import made_up

from lab import data, gates, looks
from nextsong import songs


@pytest.fixture
def lab(tmp_path, monkeypatch):
    """The folder of a small lab with the data set "world"."""
    plays, facts = made_up()
    songs.save(plays, facts, tmp_path / "data/world")
    people = sorted({f["singers"][0] for f in facts})
    ours = [[7000 + i, f["title"], -1, [people.index(f["singers"][0])]] for i, f in enumerate(facts) if not f["foreign"]]
    site = tmp_path / "site/public/data/small"
    site.mkdir(parents=True)
    (site / "songs.json").write_text(json.dumps({"singers": people, "songs": ours}))
    monkeypatch.setenv("LAB_DATA", str(tmp_path / "data"))
    monkeypatch.setenv("LAB_LIST", str(tmp_path / "data.json"))
    monkeypatch.setenv("LAB_RUNS", str(tmp_path / "runs"))
    monkeypatch.setattr(data, "HOME", tmp_path)
    monkeypatch.setattr(gates, "RESULTS", tmp_path / "results")
    monkeypatch.setattr(looks, "FILE", tmp_path / "looks.jsonl")
    (tmp_path / "data.json").write_text(json.dumps({"world": data.describe(tmp_path / "data/world", {})}))
    return tmp_path
