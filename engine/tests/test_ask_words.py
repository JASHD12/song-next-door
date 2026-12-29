"""check/ask-words.json keeps the word search of the site (site/src/ask/words.ts) equal to the one that was compared."""

import json
from pathlib import Path

import pytest

from assistant.texts import Doc
from assistant.wish import Wish
from assistant.words import Weights, Words

FILE = Path(__file__).parents[2] / "check/ask-words.json"


def test_the_site_searches_words_with_the_same_sums_and_weights():
    body = json.loads(FILE.read_text(encoding="utf-8"))
    chosen = json.loads((FILE.parents[1] / "docs/ask-results.json").read_text(encoding="utf-8"))["search"]["chosen"]["weights"]
    words = Words([Doc(i, s["title"], s["film"], tuple(s["names"])) for i, s in enumerate(body["songs"])], Weights(**chosen))
    for one in body["asks"]:
        points = words.scores(one["asked"], Wish(rest=tuple(one["asked"].split())))
        assert [row for row, p in enumerate(points) if p > 0] == [row for row, _ in one["points"]]
        for row, p in one["points"]:
            assert points[row] == pytest.approx(p, abs=1e-6)
