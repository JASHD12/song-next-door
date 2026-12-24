from nextsong.apple import Matcher, Store, numbers_from_credits, same_film, short


def track(n, title, credit, album, genre="Bollywood", year=2020):
    return {"id": n, "title": title, "credit": credit, "album": album, "genre": genre, "year": year, "explicit": False, "seconds": 200, "singer": 1}


TRACKS = [
    track(1, "Hukum - Thalaivar Alappara", "Anirudh Ravichander & Super Subu", "Jailer (Original Motion Picture Soundtrack)", "Tamil"),
    track(2, "Hukum - Thalaivar Alappara", "Anirudh Ravichander & Bhaskarabhatla", "Jailer - Telugu (Original Motion Picture Soundtrack)", "Telugu"),
    track(3, "Tum Hi Ho", "Mithoon & Arijit Singh", "Best of Arijit Singh"),
    track(4, "Tum Hi Ho", "Mithoon & Arijit Singh", "Aashiqui 2 (Original Motion Picture Soundtrack)"),
    track(5, "Tum Hi Ho (Remix)", "Mithoon & Arijit Singh", "Aashiqui 2 (Remixes)"),
    track(6, "Raatan Lambiyan", "Jubin Nautiyal", "Shershaah (Original Motion Picture Soundtrack)"),
    track(7, "Tere Bin", "Rahat Fateh Ali Khan & Asees Kaur", "Simmba (Original Motion Picture Soundtrack)"),
]


def song(title, singers, film=""):
    return {"title": title, "singers": singers, "film": film}


def test_matcher_picks_the_right_version_film_and_language():
    m = Matcher(TRACKS, {})
    assert m.find(song("Hukum - Thalaivar Alappara", ["anirudh ravichander"], "jailer"), "ta")["id"] == 1
    assert m.find(song("Hukum - Thalaivar Alappara", ["anirudh ravichander"], "jailer"), "te")["id"] == 2
    assert m.find(song("Tum Hi Ho", ["mithoon", "arijit singh"], "aashiqui 2"), "hi")["id"] == 4
    assert m.find(song("Tum Hi Ho (Remix)", ["mithoon", "arijit singh"], "aashiqui 2"), "hi")["id"] == 5
    assert m.find(song('Raataan Lambiyan (From "Shershaah")', ["jubin nautiyal", "asees kaur"], "shershaah"), "hi")["id"] == 6


def test_matcher_would_rather_find_nothing_than_the_wrong_song():
    m = Matcher(TRACKS, {})
    assert m.find(song("Tere Bin", ["atif aslam"], "bas ek pal"), "hi") is None
    assert m.find(song("Tum Hi Ho (Lofi)", ["arijit singh"], ""), "hi") is None


def test_another_film_s_version_is_not_the_song():
    tracks = [track(20, "Zingaat", "Ajay Gogavale, Atul Gogavale & Amitabh Bhattacharya", "Dhadak (Original Motion Picture Soundtrack)", year=2018)]
    m = Matcher(tracks, {})
    marathi = {**song("Zingaat", ["ajay gogavale", "ajay-atul"], "sairat"), "film_sure": True, "films": ["sairat"]}
    assert m.find(marathi, "mr") is None
    assert m.find({**marathi, "film": "dhadak", "films": ["dhadak"]}, "hi")["id"] == 20
    assert same_film("brahmastra", "brahmastrapartonesiva") and not same_film("don", "dostana") and not same_film("", "don")


def test_short_keeps_only_playable_songs_and_no_addresses():
    full = {
        "wrapperType": "track", "kind": "song", "trackId": 9, "trackName": "X", "artistName": "Y", "collectionName": "Z",
        "releaseDate": "2014-06-15T07:00:00Z", "primaryGenreName": "Tamil", "trackExplicitness": "explicit",
        "trackTimeMillis": 200400, "previewUrl": "https://a/b.m4a", "artworkUrl100": "https://a/c.jpg", "artistId": 3,
    }  # fmt: skip
    row = short(full)
    assert row["year"] == 2014 and row["explicit"] and not any("http" in str(v) for v in row.values())
    assert short({**full, "previewUrl": None}) is None and short({"wrapperType": "artist"}) is None


def test_singer_numbers_can_be_read_from_credits():
    rows = [
        {**track(30, "A", "Talwiinder, NDS", ""), "singer": 77},
        {**track(31, "B", "Talwiinder", ""), "singer": 77},
        {**track(32, "C", "Somebody & Talwiinder", ""), "singer": 5},
        {**track(33, "D", "Mixed", ""), "singer": 1},
        {**track(34, "E", "Mixed", ""), "singer": 2},
        {**track(35, "F", "Mixed", ""), "singer": 3},
    ]
    assert numbers_from_credits(rows, {"talwiinder", "mixed"}, {}) == {"talwiinder": 77}  # "Mixed" is not clear enough


def test_store_survives_a_restart(tmp_path):
    file = tmp_path / "apple.jsonl"
    assert Store(file).add("singer 1", [TRACKS[0], None, TRACKS[1]]) == 2
    again = Store(file)
    assert set(again.tracks) == {1, 2} and again.done == {"singer 1"} and again.add("singer 2", [TRACKS[0]]) == 0


def test_first_year_ignores_later_albums_and_other_songs():
    old = [
        track(10, "Lag Ja Gale", "Lata Mangeshkar", "Woh Kaun Thi (Original Motion Picture Soundtrack)", year=1964),
        track(11, "Lag Ja Gale", "Lata Mangeshkar & Madan Mohan", "Best of Lata", year=2004),
        track(12, "Lag Ja Gale", "Lata Mangeshkar & Madan Mohan", "Woh Kaun Thi (Original Motion Picture Soundtrack)", year=1990),
        track(13, "Lag Ja Gale", "Sanam", "Sanam Covers", year=1950),
    ]
    m = Matcher(old, {})
    assert m.first_year(song("Lag Ja Gale", ["lata mangeshkar", "madan mohan"], "woh kaun thi"), old[2]) == 1964
    assert m.first_year(song("Lag Ja Gale", ["lata mangeshkar"], ""), old[1]) == 1990  # one shared name is not enough for 1964


def test_a_similar_title_and_one_shared_name_are_not_enough():
    tracks = [
        track(50, "Maahi", "Silent Ocean, Toshi Sabri & Sayeed Quadri", "Maahi - Single", year=2024),
        track(51, "Jane Kyon", "Pritam & Shafqat Amanat Ali", "Always Kabhi Kabhi (Original Motion Picture Soundtrack)", year=2011),
        track(52, "Koi Aane Wala Hai", "Strings", "Koi Aane Wala Hai", year=2008),
        track(53, "Tomaye Dilam", "Moheener Ghoraguli", "Jhora Samayer Gaan", year=1996),
        track(54, "Bariye Dao", "Anupam Roy", "Hits of Anupam Roy", year=2011),
        track(55, "Manasavacha", "P. Unnikrishnan & K.S. Chithra", "Godavari (Original Motion Picture Soundtrack)", "Telugu", 2006),
    ]
    m = Matcher(tracks, {})
    mahiya = {**song("Mahiya", ["suzanne d'mello", "annie khalid", "pritam", "sayeed quadri"], "awarapan"), "film_sure": True, "films": ["awarapan"]}
    assert m.find(mahiya, "hi") is None  # the page showed "Maahi" for "Mahiya"
    assert m.find(song("Jaane Kya", ["zubeen garg", "pritam"], "pyar ke side effects"), "hi") is None
    # The same songs in another spelling stay together: the singer has no other name beside them, or the film is the same.
    assert m.find(song("Koi Aanay Wala Hai", ["strings"], "koi aanay wala hai"), "hi")["id"] == 52
    assert m.find(song("Tomay Dilam", ["moheener ghoraguli"], "jhara samayer gaan"), "bn")["id"] == 53
    assert m.find(song("Barie Dao", ["anupam roy", "indraadip das gupta"], "cholo paltai"), "bn")["id"] == 54
    assert m.find(song("Manasa Vacha", ["k. s. chithra", "unnikrishnan"], "godavari"), "te")["id"] == 55


def test_a_version_made_later_is_not_the_song():
    for title, album in (
        ("Poopol Poopol (Chill Trap Beats)", "Poopol Poopol (Chill Trap Beats) - Single"),
        ("Poopol Poopol (Amapiano)", "Prito Sounds World Tour"),
        ("Poopol Poopol - Chill Flip", "Poopol Poopol"),
        ("Poopol Poopol (8D Audio)", "Poopol Poopol"),
        ("Poopol Poopol (Trending Version)", "Poopol Poopol"),
        ("Poopol Poopol (Mixed)", "Boiler Room (DJ Mix)"),
        ('Poopol Poopol (From "Minnale")', "Soulful Melodies - Flute Version (Instrumental)"),
        ("Poopol Poopol", "Poopol Poopol (Chillwave) - Single"),
    ):
        m = Matcher([track(60, title, "Tippu, Karthik & Harris Jayaraj", album, "Tamil")], {})
        assert m.find(song("Poopol Poopol", ["tippu", "karthik"], "minnale"), "ta") is None, title
    m = Matcher([track(61, "Heer (House Flip)", "Somebody", "Heer"), track(62, "Trap", "Somebody", "Trap"), track(63, "Flip Side", "Somebody", "Flip Side")], {})
    assert m.find(song("Heer - House Flip", ["somebody"]), "pa")["id"] == 61
    both = Matcher([track(64, "Verappa", "Arivu", "Karuppu", "Tamil"), track(65, "Verappa (Extended)", "Arivu", "Karuppu", "Tamil")], {})
    assert both.find(song("Verappa - Extended", ["arivu"], "karuppu"), "ta")["id"] == 65 and both.find(song("Verappa", ["arivu"], "karuppu"), "ta")["id"] == 64
    assert m.find(song("Trap", ["somebody"]), "pa")["id"] == 62 and m.find(song("Flip Side", ["somebody"]), "pa")["id"] == 63
