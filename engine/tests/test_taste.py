import re

from nextsong.incoming import Places
from nextsong.rank import Shop, Song
from nextsong.taste import sheet


def test_the_sheet_draws_songs_of_each_language_with_five_picks_each():
    songs = [Song(i + 1, f"Song {i}", -1, (i,), 2020, "hi" if i % 2 else "ta", False) for i in range(120)]
    text = sheet(Shop(songs, {}), Places([], [f"Singer {i}" for i in range(120)], set()), "abc")
    hindi, tamil = text.split("## Tamil")[0], text.split("## Tamil")[1].split("## Telugu")[0]
    for part, songs_asked in ((hindi, 20 + 6), (tamil, 10 + 3)):
        assert len(re.findall(r"^\*\*\d+\. Song", part, re.M)) == songs_asked
        assert part.count("\n- Song") == 5 * songs_asked
    assert text == sheet(Shop(songs, {}), Places([], [f"Singer {i}" for i in range(120)], set()), "abc")


def test_a_song_is_named_by_its_first_three_voices_and_its_film():
    songs = [Song(1, "Milan", 0, (0, 1, 2, 3, 4), 2014, "te", False), Song(2, "Theme", -1, (0,), 0, "te", False)]
    text = sheet(Shop(songs, {}), Places(["Film"], ["Composer", "Asha", "Bela", "Chitra", "Dev"], {0}), "abc")
    assert "Milan** (Asha, Bela, Chitra · Film · 2014)" in text
    assert "- Theme (Composer)" in text  # a piece without singers names the composer
