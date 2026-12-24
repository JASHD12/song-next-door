from nextsong import check

TRACK = {"trackId": 5, "trackName": "Maahi", "artistName": "Silent Ocean & Toshi Sabri", "collectionName": "Maahi - Single", "releaseDate": "2024-02-01T12:00:00Z"}


def test_what_does_not_fit():
    assert check.doubt("Mahiya", "Awarapan", ["Suzanne D’Mello", "Pritam"], 2007, TRACK) == ["another title", "no singer in common", "another time"]
    right = TRACK | {
        "trackName": "Mahiya",
        "artistName": "Pritam, Annie & Suzanne Dmello",
        "collectionName": "Awarapan (Original Motion Picture Soundtrack)",
        "releaseDate": "2007-06-01",
    }
    assert check.doubt("Mahiya", "Awarapan", ["Suzanne D’Mello", "Pritam"], 2007, right) == []
    assert check.doubt("Mahiya", "Dhadak", ["Pritam"], 2007, right) == ["another film"]
    assert check.doubt("Mahiya", "", ["Pritam"], 2007, right | {"trackName": "Mahiya (Chill Flip)"}) == ["another version"]
    assert check.doubt("Mahiya Ve", "", ["Pritam"], 0, right) == ["title written differently"]


def test_more_words_in_apples_title_mean_another_version():
    def more(ours, theirs, film="", people=("Pritam",)):
        return check.doubt(ours, film, list(people), 0, TRACK | {"trackName": theirs, "artistName": "Pritam", "collectionName": "X - Single", "releaseDate": ""})

    assert more("Mausam", "Mausam - Mood Shift") == more("Alif (skit 1)", "Alif (Skit 3)") == more("8 Raflaan", "8 Raflaan (Club)") == ["more in Apple's title"]
    assert more("Mausam", 'Mausam (From "Metro - In Dino") [feat. Papon]') == []
    assert more("Uden", "Uden - Pritam") == more("Tum", "Tum (Rockstar)", "Rockstar") == more("Lag Ja", "Lag Ja (Pt. 1)") == []


def test_songs_with_a_number_of_our_own_are_never_asked_about():
    class Fake:
        def __init__(self):
            self.asked = []

        def ask(self, kind, **values):
            self.asked.append(values["id"])
            return [TRACK]

    fake = Fake()
    assert check.ask(fake, [5, 900_001, 6], log=lambda _: None) == [TRACK] and fake.asked == ["5,6"]


def test_doubtful_songs_are_named_in_the_order_of_the_list():
    songs = [[6, "Gone", -1, [0], 0, "hi", 0], [5, "Mahiya", 0, [0], 2007, "hi", 0], [900_001, "Own", -1, [0], 0, "hi", 0], [7, "Other", -1, [0], 0, "hi", 0]]
    body = {"films": [["Awarapan", 1]], "singers": ["Pritam"], "songs": songs}
    found = check.doubts(body, [TRACK], {5, 6, 900_001})
    assert [line.split(":")[0] for line in found] == ["row 0, 6", "row 1, 5"]
    assert "Apple does not have it" in found[0] and "ours:  Mahiya | Pritam | Awarapan | 2007" in found[1]
