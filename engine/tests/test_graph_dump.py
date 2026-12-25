import io
import tarfile

import pytest

from assistant.graph import dump
from nextsong.years import SCHEMA

FACTS = [{"title": "Rain", "singers": ["Asha"], "mbids": ["r-1", "r-old", "r-none"]}, {"title": "Sun", "singers": ["Bela"]}]
ROWS = {  # only the columns that are read; the others are empty
    "artist": [(1, "a-1", "Asha"), (2, "a-2", "Ravi"), (3, "a-3", "Bela"), (4, "a-4", "Nobody")],
    "artist_credit_name": [(10, 1, 2, "Ravi R."), (10, 0, 1, "Asha"), (11, 0, 3, "Bela"), (12, 0, 4, "Nobody"), (13, 0, 2, "Ravi")],
    "l_artist_work": [(100, 2, 50), (101, 1, 50), (100, 4, 51)],
    "l_recording_work": [(102, 1000, 50), (102, 1003, 51)],
    "language": [(7, "hin")],
    "link": [(100, 200), (101, 201), (102, 202)],
    "link_type": [(200, "x", "composer"), (201, "y", "lyricist"), (202, dump.PERFORMANCE, "performance")],
    "medium": [(500, 600), (501, 601), (502, 602)],
    "recording": [(1000, "r-1", "Rain", 10), (1001, "r-2", 'Rain (From "Star")', 10), (1002, "r-3", "Sun - Remix", 11), (1003, "r-4", "Rain", 12), (1004, "r-5", "Moon", 10)],
    "recording_gid_redirect": [("r-old", 1001), ("r-other", 1003)],
    "release": [(600, 13, 700, 1), (601, 11, 701, 3), (602, 13, 700, 1)],
    "release_country": [(600, 2004, 5, "\\N")],
    "release_group": [(700, "g-1", "Star"), (701, "g-2", "Bootleg")],
    "release_group_secondary_type": [(2, "Soundtrack")],
    "release_group_secondary_type_join": [(700, 2)],
    "release_unknown_country": [(602, 2003, "\\N", "\\N"), (601, 1, 1, 1)],
    "track": [(1000, 500), (1001, 502), (1002, 501), (1003, 500)],
    "work": [(50, "w-1", "Rain"), (51, "w-2", "Rain")],
    "work_language": [(50, 7)],
}


def file(schema=SCHEMA, short=False):
    out = io.BytesIO()
    with tarfile.open(fileobj=out, mode="w") as tar:

        def add(name, text):
            info = tarfile.TarInfo(name)
            info.size = len(text.encode())
            tar.addfile(info, io.BytesIO(text.encode()))

        add("SCHEMA_SEQUENCE", schema)
        add("mbdump/area", "1\tnot\tread\n")
        for table, rows in ROWS.items():
            every, read = (names.split() for names in dump.TABLES[table])
            lines = ["\t".join(str(dict(zip(read, row, strict=True)).get(c, "\\N")) for c in every[: -1 if short else None]) for row in rows]
            add(f"mbdump/{table}", "\n".join(lines) + "\n")
    out.seek(0)
    return tarfile.open(fileobj=out, mode="r|")


def reader():
    ids = {i for f in FACTS for i in f.get("mbids", ())}
    return dump.Reader(ids, {"Rain", "Sun"}, {"Asha", "Bela"}, log=lambda *a, **k: None)


def test_what_is_kept_of_the_weekly_file():
    got = dump.joined(reader().read(file()), FACTS)
    one, old, none = (got["recordings"][i] for i in ("r-1", "r-old", "r-none"))
    assert one["credit"] == [["a-1", "Asha", "Asha"], ["a-2", "Ravi", "Ravi R."]] and one["date"] == "2004-05"
    assert one["groups"] == {"g-1": {"title": "Star", "kinds": ["Soundtrack"], "credit": [["a-2", "Ravi", "Ravi"]], "date": "2004-05"}}
    assert old["id"] == "r-2" and old["date"] == "2003" and none is None  # merged into another recording
    assert set(got["named"]["Rain|Asha"]) == {"r-1", "r-2"} and set(got["named"]["Sun|Bela"]) == {"r-3"}
    assert got["named"]["Sun|Bela"]["r-3"]["groups"] == {}  # not an official release
    assert got["works"]["r-1"] == [{"id": "w-1", "title": "Rain", "languages": ["hin"], "people": [["composer", "a-2", "Ravi"], ["lyricist", "a-1", "Asha"]]}]
    assert got["works"]["r-2"] == [] and "r-4" not in got["works"]


def test_another_form_of_the_file_is_an_error():
    with pytest.raises(ValueError, match="version 99"):
        reader().read(file("99"))
    with pytest.raises(ValueError):
        reader().read(file(short=True))
