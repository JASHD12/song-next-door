from nextsong.incoming import Incoming, Places, add_all
from nextsong.rank import Shop, Song


def places():
    return Places(["Aashiqui 2", "Test Film"], ["Arijit Singh", "Pritam", "Sachin-Jigar"], {1, 2})


def read(p, **more):
    blank = {"id": 1, "title": "X", "credit": "Arijit Singh", "album": "X - Single", "year": 2026, "genre": "Bollywood", "explicit": False}
    return p.read(Incoming(**{**blank, **more}))


def test_singers_come_first_and_known_names_keep_their_place():
    p = places()
    s = read(p, credit="Pritam, Arijit Singh & New Voice")
    assert s.singers == (0, 3, 1) and p.singers[3] == "New Voice"
    assert read(p, credit="Sachin–Jigar & ARIJIT SINGH").singers == (0, 2)  # other dash, other case


def test_title_and_film():
    p = places()
    a = read(p, title='Gehra Hua (From "Test Film")', album='Gehra Hua (From "Test Film") - Single')
    assert a.title == "Gehra Hua" and a.film == 1
    assert read(p, title="Tum Hi Ho", album="Aashiqui 2 (Original Motion Picture Soundtrack)").film == 0
    assert read(p, title="Alone", album="Alone - Single").film == -1
    assert read(p, title="Song (feat. Somebody)", album="New Album - EP").title == "Song" and p.films[2] == "New Album"
    assert read(p, title="(From nowhere", album="").title == "(From nowhere"


def test_only_songs_the_site_does_not_have_are_added():
    shop = Shop([Song(5, "old", 0, (0,), 2013, "hi")], {0: []})
    rows = [Incoming(5, "old", "Arijit Singh", "", 2013, "Bollywood", False), Incoming(6, "new", "Arijit Singh", "", 2026, "Pop", True)]
    rows.append(Incoming(7, "Old (Remastered)", "Arijit Singh & Pritam", "", 2026, "Pop", False))  # another number, same song
    rows.append(Incoming(8, "Old", "Somebody Else", "", 2026, "Tamil", False))  # same title, other song
    assert add_all(shop, places(), rows) == [1, 2]
    assert shop.songs[1].language == "" and shop.songs[1].explicit and [r for r, _, _ in shop.next[1]] == [0]
