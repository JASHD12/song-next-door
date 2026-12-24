from collections import Counter

import pytest

from nextsong.display import film, people, person, tidy, title


@pytest.mark.parametrize(
    ("raw", "shown"),
    [
        ('Kesariya (From "Brahmastra")', "Kesariya"),
        ("Naatu Naatu (From &quot;Rrr&quot;)", "Naatu Naatu"),
        ('Hukum - Thalaivar Alappara - From "Jailer"', "Hukum - Thalaivar Alappara"),
        ("Tum Hi Ho (Remix)", "Tum Hi Ho (Remix)"),
        ("Excuses (feat. Gurinder Gill)", "Excuses"),
        ("TUM HI HO", "Tum Hi Ho"),
        ("tum hi ho", "Tum Hi Ho"),
        ("295", "295"),
        ("SOFTLY", "SOFTLY"),
        ("Dil Se Re", "Dil Se Re"),
        ("Run From Me", "Run From Me"),
    ],
)
def test_title(raw, shown):
    assert title(raw) == shown


@pytest.mark.parametrize(
    ("song", "album", "shown"),
    [
        ("Tum Hi Ho", "Aashiqui 2 (Original Motion Picture Soundtrack)", "Aashiqui 2"),
        ("Kabira", "Yeh Jawaani Hai Deewani - OST", "Yeh Jawaani Hai Deewani"),
        ('Kesariya (From "Brahmastra")', "Kesariya", "Brahmastra"),
        ("Chammak Challo", "Ra.One (Original Motion Picture Soundtrack)", "Ra.One"),
        ("Mann Mera", "Table No. 21", "Table No. 21"),
        ("Ishq", "Lost;Found", "Lost;Found"),
    ],
)
def test_film(song, album, shown):
    assert film(song, album) == shown


def test_people():
    written = people(Counter({"Pritam, Arijit Singh & Amitabh Bhattacharya": 5, "arijit singh": 1, "Vishal & Shekhar": 2}), {"kr$na": "KR$NA"})
    assert written["arijit singh"] == "Arijit Singh" and written["kr$na"] == "KR$NA"
    assert person("someone new", written) == "Someone New"


def test_broken_emoji_go():
    """Some shops send an emoji as a private letter and a stray Chinese one. No phone can show the first."""
    raw = "Tumhara Mera Milna Likha Toh Hoga Kahi (One Side Love \ue05e\u6a17)"
    assert title(raw) == "Tumhara Mera Milna Likha Toh Hoga Kahi (One Side Love)"
    assert tidy("\uf8ff Music") == "Music"
    assert tidy("\u6a17 \u0906\u0913") == "\u6a17 \u0906\u0913"  # real letters stay
