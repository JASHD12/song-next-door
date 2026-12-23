import json

import numpy as np

from nextsong.engine import Clues, Engine
from nextsong.language import CODES
from nextsong.rank import FANS, FILM, GUESS, PLAYED, SINGER, picks
from nextsong.score import Plays, Settings, listeners_per_song, pairs
from nextsong.site import Site, merge


def fact(n, title, singers, film="", sure=True):
    more = {"apple": 1000 + n, "year": 2020, "explicit": False}
    return {"title": title, "singers": singers, "film": film, "film_sure": sure, "mbids": [title], "version": "", "listeners": 0} | more


FACTS = [
    fact(0, "a", ["x"], "f1"),
    fact(1, "b", ["y"], "f1"),
    fact(2, "c", ["x"], "f2"),
    fact(3, "d", ["z", "gulzar"], "f3", False),
    fact(4, "a again", ["x", "pritam"], ""),
]


def history():
    # Three listeners play a, b, d; the fourth plays a, "a again" and c.
    rows = [(p, p, s) for p in range(3) for s in (0, 1, 3)] + [(3, 3, 0), (3, 3, 4), (3, 3, 2)]
    who, visit, song = (np.array(x) for x in zip(*rows, strict=True))
    return Plays(who, visit, song, np.full(len(rows), 2026 * 12), np.full(len(rows), -1), 5)


def test_merge_joins_two_numbers_of_one_song():
    plays, facts, new = merge(history(), [dict(f) for f in FACTS], np.array([0, 1, 2, 3, 0]))
    assert plays.songs == 4 and new[0] == new[4] == 0
    assert facts[0]["title"] == "a" and facts[0]["listeners"] == 4 and facts[0]["singers"] == ["x", "pritam"]
    assert plays.song[plays.listener == 3].tolist() == [0, new[2]]  # the double play became one


def site(tmp_path=None):
    plays, facts, _ = merge(history(), [dict(f) for f in FACTS], np.array([0, 1, 2, 3, 0]))
    w, n = pairs(plays, Settings(least=1))
    reach = listeners_per_song(plays)
    language = np.full(4, CODES.index("hi"))
    return Site(Engine(plays, facts, w, reach, reach, language, len(CODES)), facts, language, n, least=1)


def test_reasons_are_true():
    s = site()
    shop = s.shop(Clues())
    row = {song.title: i for i, song in enumerate(shop.songs)}
    reasons = {(a, b): r for a, found in shop.next.items() for b, _, r in found}
    assert reasons[row["a"], row["b"]] == PLAYED  # three listeners did it, and that is said first
    assert reasons[row["a"], row["c"]] == SINGER  # one listener only: not "often played with"
    assert reasons[row["b"], row["a"]] == PLAYED
    assert all(r != PLAYED for (a, _), r in reasons.items() if a == row["c"])
    assert {PLAYED, FILM, SINGER, FANS, GUESS} >= set(reasons.values()) - {4}


def test_files_hold_what_the_page_needs(tmp_path):
    s = site()
    shop = s.shop(Clues())
    sizes = s.write(shop, {"people": {"x": "Mr X"}, "films": {"f1": "F1"}}, "v1", "2026-12-23", tmp_path)
    body = json.loads((tmp_path / "v1/songs.json").read_text(encoding="utf8"))
    songs = {r[1]: r for r in body["songs"]}
    assert songs["a"][0] == 1000 and [body["singers"][k] for k in songs["a"][3]] == ["Mr X", "Pritam"]
    assert [body["singers"][k] for k in body["music"]] == ["Pritam"]
    assert "Gulzar" not in body["singers"]  # lyricists stay out of the page
    assert body["films"][songs["a"][2]] == ["F1", 1] and body["films"][songs["d"][2]][1] == 0
    # The languages in use come first. All others follow, because a chart song may need their names.
    assert next(iter(body["languages"])) == "hi" and body["languages"]["or"] == "Odia" and body["languages"][""] == "Other"
    assert len(sizes) == 258
    shelf = json.loads((tmp_path / f"v1/next/{1000 % 256}.json").read_text())
    assert [tuple(x) for x in shelf["1000"]] == shop.next[shop.row_of[1000]]
    assert json.loads((tmp_path / "version.json").read_text()) == {"version": "v1"}


def test_the_page_can_rank_from_the_files():
    shop = site().shop(Clues())
    assert picks(shop, [shop.row_of[1000]])[0].row == shop.row_of[1001]
