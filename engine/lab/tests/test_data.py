import json

import numpy as np
import pytest
from small import made_up

from lab import data
from lab.looks import Permit
from nextsong import evaluate
from nextsong.trial import groups


def test_the_check_months_and_the_final_listeners_stay_closed(lab):
    plays, facts = made_up()
    assert plays.month.max() == evaluate.TEST
    d = data.load("world")
    assert d.plays.month.max() < evaluate.TEST and d.months == "tune" and {s.end for s in d.splits()} == {evaluate.TEST}
    assert not groups(150)[d.plays.listener].any() and d.listeners == 150
    keep = (groups(150)[plays.listener] == 0) & (plays.month < evaluate.TEST)
    for k in ("listener", "visit", "song", "month", "film"):
        assert np.array_equal(getattr(d.plays, k), getattr(plays, k)[keep])
    assert [f["title"] for f in d.facts] == [f["title"] for f in facts] and d.facts[3]["singers"] == facts[3]["singers"]


def test_a_permit_opens_the_check_months_but_never_the_final_listeners(lab):
    d = data.load("world", Permit("x", "y"))
    assert d.plays.month.max() == evaluate.TEST and {s.end for s in d.splits()} == {evaluate.END}
    assert not groups(150)[d.plays.listener].any()


def test_other_files_under_the_same_name_are_refused(lab):
    before = data.check("world")
    file = lab / "data/world/songs.jsonl"
    file.write_text(file.read_text() + "\n")
    with pytest.raises(data.Wrong, match="not the file"):
        data.load("world")
    assert data.describe(lab / "data/world", {})["version"] != before
    with pytest.raises(data.Wrong, match="no data set"):
        data.check("another")
    file.unlink()
    with pytest.raises(data.Wrong, match="missing"):
        data.check("world")


def test_the_version_comes_from_the_files_alone():
    assert data.named({"a": "1", "b": "2"}) == data.named({"b": "2", "a": "1"}) != data.named({"a": "2", "b": "1"})
    assert all(x["version"] == data.named(x["files"]) for x in json.loads((data.HERE / "data.json").read_text()).values())
