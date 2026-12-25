import json

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq

from nextsong import songs, world
from nextsong.rank import GUESS, PLAYED, WORLD, Factors, Shop, Song, five, from_clues, picks
from nextsong.score import Plays
from nextsong.trial import make_guesses

START = 1_780_000_000
ARTISTS = [("Arijit Singh", "in1"), ("Earth, Wind & Fire", "f1"), ("Shakira", "f2"), ("Nobody", "n1"), ("Lana", "f3"), ("Raja", "f4")]
PLAYED_BY_ALL = [  # credit, title, artist ids
    ("Earth, Wind & Fire", "September", ["f1"]),
    ("Shakira", "Loca (Remix)", []),
    ("Arijit Singh, Shakira", "Duo", ["in1", "f2"]),
    ("Arijit Singh", "Kesariya", []),
    ("Nobody", "Zap", ["n1"]),
    ("Lana ft Shakira", "Zed", ["f3", "f2"]),
    ("Raja", "Unsaid", []),
]


def raw(folder, listeners=5):
    (folder / "listens").mkdir()
    (folder / "wanted.json").write_text(json.dumps({"ids": ["in1"], "names": ["arijit singh", "raja"], "listeners": [1]}))
    (folder / "artist_names.json").write_text(json.dumps(ARTISTS))
    n = len(ARTISTS)
    np.savez(folder / "top_artists.npz", users=np.array([1]), starts=np.array([0, n]), artists=np.arange(n), plays=np.ones(n, int))
    (folder / "artist_country.tsv").write_text("in1\tIN\tx\nf1\tUS\tx\nf2\tCO\tx\nf3\tUS\tx\nf4\tID\tx\n")
    rows = [(who, START + i * 200, c, t, ids) for who in range(listeners) for i, (c, t, ids) in enumerate(PLAYED_BY_ALL)]
    who, time, credit, title, ids = zip(*rows, strict=True)
    empty = pa.array([None] * len(rows), pa.string())
    table = pa.table({
        "user_id": pa.array(who), "listened_at": pa.array(time), "artist_name": pa.array(credit), "release_name": pa.array(["Al"] * len(rows)),
        "recording_name": pa.array(title), "recording_mbid": empty, songs.IDS: pa.array(ids, pa.list_(pa.string())),
    })  # fmt: skip
    pq.write_table(table, folder / "listens/0.parquet")
    return folder


def test_foreign_songs_and_ours_are_told_apart(tmp_path):
    raw(tmp_path)
    ours = songs.load(tmp_path / "listens", {"in1"}, {"arijit singh", "raja"})
    foreign = world.load(tmp_path, 5, cores=1, log=lambda _: None)
    plays, facts = songs.build(world.both(ours, foreign), {})
    # Nobody has no country, so nobody knows. Raja without an id is the Indian one. A name with commas stays one name.
    assert {f["title"]: (f["foreign"], f["singers"]) for f in facts} == {
        "September": (True, ["earth, wind & fire"]),
        "Loca (Remix)": (True, ["shakira"]),
        "Duo": (False, ["arijit singh", "shakira"]),
        "Kesariya": (False, ["arijit singh"]),
        "Zed": (True, ["lana", "shakira"]),
        "Unsaid": (False, ["raja"]),
    }
    assert len(plays.song) == 30


def test_songs_with_few_listeners_are_not_read(tmp_path):
    raw(tmp_path, listeners=4)
    assert world.load(tmp_path, 5, cores=1, log=lambda _: None).num_rows == 0


def test_noises_are_no_songs():
    fact = {"title": "Rain Sounds for Sleep", "film": "", "singers": ["x"]}
    assert world.no_song(fact) and not world.no_song(fact | {"title": "Have You Ever Seen the Rain"})


def shop():
    rows = [Song(1, "One", -1, (0,), 2020, "hi"), Song(2, "Two", -1, (1,), 2020, "hi"), Song(3, "Three", -1, (2,), 2020, WORLD), Song(4, "Four", -1, (0,), 2020, WORLD)]
    lists = {0: [(1, 100, PLAYED)], 1: [(0, 500, PLAYED)], 2: [(3, 900, PLAYED), (0, 400, PLAYED)], 3: [(2, 800, GUESS)]}
    return Shop(rows, lists, clues=Factors(1000, [1000], 1000))


def test_no_foreign_song_follows_an_indian_one():
    s = shop()
    assert [p.row for p in picks(s, [0])] == [1]
    assert [p.row for p in picks(s, [2, 0])] == [1]  # also not because of the song before
    assert [p.row for p in picks(s, [1, 2])] == [3, 0]  # the Indian song before does not count
    assert [p.row for p in picks(s, [1, 2, 0, 3])] == []  # but none of the visit comes again
    assert [p.row for p in picks(s, [2])] == [3, 0]  # the other way round is allowed
    assert {c.row for c in five(s, [0], [], [], 0.5)} == {1}
    # A new song by a singer who has a foreign song on the site, too
    assert [row for row, _, _ in from_clues(s, Song(9, "New", -1, (0,), 2026, "hi"))] == [0, 1]
    assert s.popular("") == [0, 1] and s.popular(WORLD) == [2, 3]


def test_only_some_songs_may_be_the_hidden_one():
    n = np.array
    plays = Plays(n([0] * 6), n([0] * 6), n([0, 1, 2, 3, 4, 5]), n([5] * 6), n([-1] * 6), 6)
    g = make_guesses(plays, 0, 9, least=1, fits=n([True, False, True, False, False, True]))
    assert g.answer.tolist() == [2, 5] and g.visits == [[0, 1], [0, 1, 2, 3, 4]]


def fact(title, singer, film="", **more):
    return {"title": title, "singers": [singer], "film": film, "films": [film] if film else [], "foreign": True, "listeners": 100, **more}


def track(number, title, credit, album, year=2020):
    return {"id": number, "title": title, "credit": credit, "album": album, "year": year, "genre": "Pop", "singer": 7, "explicit": False}


def test_titles_are_mended_and_noises_stay_out():
    facts = [fact("アイドル", "yoasobi"), fact("Rain Sounds for Sleep", "x"), fact("Hello", "adele"), fact("Rain Sounds for Sleep", "x", foreign=False)]
    world.titled(facts)
    assert [(f["title"], f.get("out")) for f in facts] == [("Idol", False), ("Rain Sounds for Sleep", True), ("Hello", False), ("Rain Sounds for Sleep", None)]


def test_apple_gives_number_year_and_album_but_never_the_same_number_twice():
    facts = [fact("Hello", "adele", "25"), fact("Hello", "adele", "Live"), fact("Skyfall", "adele"), fact("Forever", "hugel")]
    tracks = [track(1, "Hello", "Adele", "25", 2015), track(2, "Skyfall", "Adele", "Skyfall - Single", 2012), track(3, "Forever", "HUGEL & Diplo", "Forever - Single", 2023)]
    assert world.match(facts, [0, 1, 2, 3], tracks, there={2}) == [0, 3]  # 1 is taken, and 2 is on the site already
    assert (facts[0]["apple"], facts[0]["shown_year"], facts[0]["shown_film"]) == (1, 2015, "25")
    # Enough songs, but this one was asked for
    assert world.match(facts, [0, 3], tracks, set(), most=1) == [0, 3]
    assert world.match([fact("Hello", "somebody else")], [0], tracks, set()) == []
    # Numbers from 900001 to 999999 mean on the page that Apple does not have the song
    assert world.match([fact("Frozen", "madonna")], [0], [track(952_683, "Frozen", "Madonna", "Ray of Light", 1998)], set()) == []


def test_artist_numbers_come_from_musicbrainz_and_missing_names_are_told(tmp_path):
    raw(tmp_path)
    (tmp_path / "artist_details.jsonl").write_text(json.dumps({"id": "f2", "apple": [5, 6, 7]}) + "\n" + json.dumps({"id": "f3", "apple": []}) + "\n")
    facts = [fact("Loca", "shakira"), fact("Zed", "lana"), fact("Loba", "shakira")]
    assert world.artist_numbers(tmp_path, facts, [0, 1, 2]) == ([5, 6], ["lana"])


def test_another_recording_is_another_song():
    tracks = [
        track(1, "Love Story (Taylor’s Version)", "Taylor Swift", "Fearless (Taylor's Version)", 2021),
        track(2, "Love Story", "Taylor Swift", "Fearless", 2008),
        track(3, "Holiday", "Green Day", "American Idiot (The Original Broadway Cast Recording)", 2010),
        track(4, "Dancin (feat. Luvli) [Paul Rincon Remix]", "Aaron Smith", "Dancin", 2013),
        track(5, "Dancin (feat. Luvli) [Krono Remix]", "Aaron Smith", "Dancin", 2014),
    ]
    facts = [fact("Love Story", "taylor swift"), fact("Holiday", "green day"), fact("Dancin (Krono remix)", "aaron smith")]
    assert world.match(facts, [0, 1, 2], tracks, set()) == [0, 2]
    assert (facts[0]["apple"], facts[2]["apple"]) == (2, 5)


def test_one_careless_sampler_dates_no_song():
    song = fact("The Sound of Silence", "simon & garfunkel")
    tracks = [track(n, "The Sound of Silence", "Simon & Garfunkel", f"Album {n}", year) for n, year in [(1, 1966), (2, 1964), (3, 1964), (4, 1920)]]
    song["singers"] = ["simon", "garfunkel"]
    world.match([song], [0], tracks, set())
    assert song["shown_year"] == 1964
