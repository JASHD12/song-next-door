import json

from nextsong.apple import Store
from nextsong.lines import json_lines
from nextsong.match import read_tracks

# Python's splitlines() cuts at all of these, JSON lines only at \n. Apple really has an album with the first one.
ODD = "Carnival, Vol. 2:\x85Memoirs \u2028 of \u2029 an \x1e Immigrant \x0c"


def test_only_a_real_line_end_ends_a_line(tmp_path):
    file = tmp_path / "some.jsonl"
    file.write_text("".join(json.dumps({"album": x}, ensure_ascii=False) + "\n" for x in (ODD, "b")), encoding="utf8")
    assert json_lines(file) == [{"album": ODD}, {"album": "b"}]


def test_a_track_with_an_odd_name_is_read_again(tmp_path):
    file = tmp_path / "apple.jsonl"
    track = {"id": 1, "title": "Sweetest Girl", "album": ODD}
    Store(file).add("singer 1", [track])
    assert Store(file).tracks == {1: track}
    assert read_tracks(file) == [track]
