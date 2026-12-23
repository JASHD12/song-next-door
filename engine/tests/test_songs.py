import numpy as np
import pyarrow as pa

from nextsong.score import Plays
from nextsong.songs import _by_id, build, join_versions, read, save, save_slim, shuffled, written

START = 1_780_000_000  # 28 May 2026
ROWS = [
    # listener, seconds, credit, album, title, id
    (7, 0, "Pritam, Arijit Singh", 'Kesariya (From "Brahmastra")', 'Kesariya (From "Brahmastra")', "k1"),
    (7, 200, "Arijit Singh", "Brahmastra (Original Motion Picture Soundtrack)", "Kesariya", "k2"),
    (7, 400, "Pritam", "Brahmastra (Original Motion Picture Soundtrack)", "Deva Deva", "d1"),
    (7, 400 + 1801, "Pritam", "Brahmastra (Original Motion Picture Soundtrack)", "Kesariya (Dance Mix)", "k1"),
    (9, 5, "Mohammad Rafi", "Old Songs", "Pal Pal", None),
    (9, 100, "Mohammed Rafi", "Old Songs", "Pal Pal", None),
    (9, 300, "Arijit Singh", None, "Kesaria", None),
]


def table(rows=ROWS):
    user, sec, credit, album, title, mbid = zip(*rows, strict=True)
    return pa.table(
        {
            "user_id": pa.array(user, pa.int64()),
            "listened_at": pa.array([START + s for s in sec], pa.int64()),
            "artist_name": pa.array(credit),
            "release_name": pa.array(album, pa.string()),
            "recording_name": pa.array(title),
            "recording_mbid": pa.array(mbid, pa.string()),
        }
    )


def test_build_joins_versions_and_cuts_visits(tmp_path):
    plays, facts = build(table(), {"mohammad rafi": "mohammed rafi"})
    # Kesariya: two ids, one more spelling and three credits are one song; the dance mix is another.
    assert "kesar" in facts[0]["title"].lower()
    assert {f["title"] for f in facts[1:]} == {"Deva Deva", "Kesariya (Dance Mix)", "Pal Pal"}
    assert facts[0]["listeners"] == 2 and facts[0]["film"] == "brahmastra" and facts[0]["film_sure"]
    assert set(facts[0]["singers"]) == {"pritam", "arijit singh"} and set(facts[0]["mbids"]) == {"k1", "k2"}
    # Kesariya twice in a row counts once, and the dance mix 30 minutes and 1 second later is a new visit.
    assert len(plays.song) == 5 and len(np.unique(plays.visit)) == 3
    assert set(plays.month.tolist()) == {2026 * 12 + 4}
    save(plays, facts, tmp_path)
    again, more = read(tmp_path)
    assert more == facts and all(np.array_equal(getattr(plays, c), getattr(again, c)) for c in ("listener", "visit", "song", "month", "film"))


def test_a_wrong_recording_id_does_not_glue_two_songs():
    raw = [
        ("Agar Tum Saath Ho", "Alka Yagnik & Arijit Singh", "a1", "Tamasha"),
        ("Raanjhan", "Parampara Tandon", "r1", "Do Patti"),
        ("Agar Tum Saath Ho", "Alka Yagnik", "r1", ""),  # somebody's file has the wrong id
        ("Ranjhan (From Do Patti)", "Someone Else", "r1", ""),  # another spelling with the right id
    ]
    assert join_versions(raw, np.array([9, 8, 1, 1]), {}).tolist() == [0, 1, 0, 1]


def test_the_film_most_people_saw_wins():
    rows = [(p, 0, "Arijit Singh", "Tamasha", "Agar Tum Saath Ho", "a1") for p in range(3)]
    rows += [(5, 0, "Arijit Singh", "Do Patti (Original Motion Picture Soundtrack)", "Agar Tum Saath Ho", "a1")]
    rows += [(p, 0, "Arijit Singh", "Best of Arijit Singh", "Agar Tum Saath Ho", "a1") for p in range(10, 16)]
    rows += [(p, 0, "Anuv Jain", "Husn", "Husn", "h1") for p in range(2)]
    _, facts = build(table(rows), {})
    assert {f["title"]: f["film"] for f in facts} == {"Agar Tum Saath Ho": "tamasha", "Husn": "husn"}


def test_listener_numbers_are_new_but_repeatable():
    people = np.arange(1000, 1200)
    a, b = shuffled(people, b"one key"), shuffled(people, b"one key")
    assert sorted(a.tolist()) == list(range(200)) and (a == b).all()
    assert (shuffled(people, b"other key") != a).any() and a.tolist() != list(range(200))
    assert shuffled(people[:50], b"one key").argsort().tolist() == [i for i in a.argsort().tolist() if i < 50]  # order stays when people join


def test_singers_come_before_composers_and_lyricists():
    rows = [(p, 0, "Pritam, Arijit Singh & Amitabh Bhattacharya", "Brahmastra", "Kesariya", "k1") for p in range(3)]
    rows += [(p, 0, "Anirudh Ravichander", "Rajinism", "Petta Theme", "p1") for p in range(2)]
    _, facts = build(table(rows), {})
    assert {f["title"]: f["singers"] for f in facts} == {
        "Kesariya": ["arijit singh", "pritam", "amitabh bhattacharya"],
        "Petta Theme": ["anirudh ravichander"],
    }


def test_films_and_people_are_written_as_most_files_do():
    rows = [(p, 0, "Arijit Singh & Pritam", "Yeh Jawaani Hai Deewani (Original Motion Picture Soundtrack)", "Ilahi", "i1") for p in range(3)]
    rows += [(9, 0, "ARIJIT SINGH", "yeh jawaani hai deewani", "Ilahi", "i1")]
    t = table(rows)
    _, facts = build(t, {})
    assert written(t, facts, least=1) == {
        "films": {"yeh jawaani hai deewani": "Yeh Jawaani Hai Deewani"},
        "people": {"arijit singh": "Arijit Singh", "pritam": "Pritam"},
    }


def test_generic_titles_need_the_same_film():
    raw = [("Title Track", "Pritam", "", "Dhoom"), ("Title Track", "Pritam", "", "Dangal"), ("Title Track", "Pritam", "", "Dhoom")]
    assert join_versions(raw, np.ones(3), {}).tolist() == [0, 1, 0]


def test_same_title_by_different_people_stays_apart():
    raw = [("Tere Bin", "Atif Aslam", "", ""), ("Tere Bin", "Rahat Fateh Ali Khan", "", ""), ("Tere Bin", "atif aslam & mithoon", "", "")]
    assert join_versions(raw, np.ones(3), {}).tolist() == [0, 1, 0]


def test_artist_ids_decide_and_missing_ids_do_not():
    ids = pa.array([["a", "x"], ["x"], [], None], pa.list_(pa.string()))
    has, hit = _by_id(ids, pa.array(["a"]))
    assert has.tolist() == [True, True, False, False] and hit.tolist() == [True, False, False, False]


def test_albums_get_small_numbers_that_still_compare_inside_a_visit(tmp_path):
    n = np.array
    plays = Plays(n([0, 0, 0, 0, 1, 1]), n([0, 0, 0, 0, 1, 1]), n([0, 1, 2, 3, 0, 1]), n([5] * 6), n([900, 900, -1, 77, 77, 900]), 4)
    save_slim(plays, [{"title": str(i), "mbids": ["x"], "listeners": 5} for i in range(4)], tmp_path)
    back, facts = read(tmp_path)
    assert back.film.tolist() == [0, 0, -1, 3, 0, 1] and back.visit.tolist() == plays.visit.tolist() and facts[0] == {"title": "0", "listeners": 5}


def test_the_pack_has_no_titles_that_hardly_anybody_played(tmp_path):
    plays = Plays(*(np.zeros(1, np.int64) for _ in range(5)), 2)
    save_slim(plays, [{"title": "Kesariya", "listeners": 5}, {"title": "recorded by somebody@example.com", "listeners": 4}], tmp_path)
    assert [f["title"] for f in read(tmp_path)[1]] == ["Kesariya", ""]
