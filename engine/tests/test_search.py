import pytest

from nextsong.search import Entry, Index, bones, fold

SONGS = [
    Entry("Tum Hi Ho", "Aashiqui 2", ("arijit singh", "mithoon")),
    Entry("Kesariya", "Brahmastra", ("pritam", "arijit singh")),
    Entry("Raataan Lambiyan", "Shershaah", ("jubin nautiyal", "asees kaur")),
    Entry("Chaiyya Chaiyya", "Dil Se", ("sukhwinder singh", "sapna awasthi")),
    Entry("Lag Ja Gale", "Woh Kaun Thi", ("lata mangeshkar",)),
    Entry("Kun Faya Kun", "Rockstar", ("a. r. rahman", "javed ali", "mohit chauhan")),
    Entry("Channa Mereya", "Ae Dil Hai Mushkil", ("pritam", "arijit singh")),
    Entry("Husn", "Husn", ("anuv jain",)),
    Entry("Softly", "Making Memories", ("karan aujla", "ikky")),
    Entry("Naatu Naatu", "RRR", ("rahul sipligunj", "kaala bhairava")),
]


@pytest.mark.parametrize("text", ["Tum Hi Ho", "tumhi ho", "TUMHIHO", "तुम ही हो", "tum hee ho"])
def test_spellings_become_equal(text):
    assert fold(text) == "tumhiho"


def test_hindi_p_and_h_are_not_an_english_ph():
    assert fold("पहला नशा") == "phlnsa" or fold("पहला नशा") == "phlansa"
    assert fold("phir") == "fir"


def test_people_are_found_by_word_starts_only():
    index = Index([Entry("Some Song", "", ("Nucleya",)), Entry("Other Song", "Yeh Jawaani Hai Deewani", ("Atif Aslam",))])
    assert index.find("cleya") == [] and index.find("nucleya") == [0] and index.find("aslam") == [1] and index.find("jawani hai") == [1]


def test_bones_keep_the_first_letter():
    assert fold("Aashiqui") == "asikui" and bones("asikui") == "ask"


def test_double_digits_stay():
    assert fold("Track 11") != fold("Track 1")


@pytest.mark.parametrize(
    ("text", "title"),
    [
        ("tumhi ho", "Tum Hi Ho"),
        ("tum hi hoo", "Tum Hi Ho"),
        ("kesaria", "Kesariya"),
        ("केसरिया", "Kesariya"),
        ("ratan lambiya", "Raataan Lambiyan"),
        ("chaiya chaiya", "Chaiyya Chaiyya"),
        ("lag jaa galey", "Lag Ja Gale"),
        ("लग जा गले", "Lag Ja Gale"),
        ("kun faaya kun", "Kun Faya Kun"),
        ("chana mereya", "Channa Mereya"),
        ("softly karan", "Softly"),
        ("anuv jain", "Husn"),
        ("rockstar", "Kun Faya Kun"),
        ("natu natu", "Naatu Naatu"),
    ],
)
def test_the_right_song_comes_first(text, title):
    index = Index(SONGS)
    assert SONGS[index.find(text)[0]].title == title


@pytest.mark.parametrize("text", ["", " ", "a", "😀", "??", "xyzzyqqq"])
def test_nothing_useful_finds_nothing(text):
    assert Index(SONGS).find(text) == []
