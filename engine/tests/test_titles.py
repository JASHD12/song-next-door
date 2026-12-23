import pytest

from nextsong.titles import film_name, singers, split_title


@pytest.mark.parametrize(
    ("title", "base", "version"),
    [
        ("Tum Hi Ho", "tum hi ho", ""),
        ('Kesariya (From "Brahmastra")', "kesariya", ""),
        ("Raataan Lambiyan (From “Shershaah”)", "raataan lambiyan", ""),
        ("Naatu Naatu (From &quot;Rrr&quot;)", "naatu naatu", ""),
        ("Channa Mereya (Unplugged)", "channa mereya", "unplugged"),
        ("Tum Hi Ho - Remix By DJ Chetas", "tum hi ho", "remix"),
        ("Tum Hi Ho (Lo-Fi Flip)", "tum hi ho", "lofi"),
        ("Husn - Slowed + Reverb", "husn", "slowed"),
        ("Neele Neele Ambar Par - Male Version", "neele neele ambar par", "male"),
        ('Hukum - Thalaivar Alappara - Tamil (From "Jailer")', "hukum", "tamil"),
        ("Hukum - Thalaivar Alappara (Telugu)", "hukum", "telugu"),
        ("Shayad (reprise) [feat. Arijit Singh]", "shayad", "reprise"),
        ("Softly", "softly", ""),
        ("Live", "live", ""),
        ("Theme", "theme", ""),
        ("Ranjha - Sid X Kiara Wedding Version", "ranjha", "wedding"),
        ("Pal Pal Dil Ke Paas - Title Track", "pal pal dil ke paas", ""),
        ("तुम ही हो", "तुम ही हो", ""),
        ("295", "295", ""),
        ("(Intro)", "intro", ""),
    ],
)
def test_split_title(title, base, version):
    assert split_title(title) == (base, version)


@pytest.mark.parametrize(
    ("credit", "names"),
    [
        ("Pritam, Arijit Singh & Amitabh Bhattacharya", ("pritam", "arijit singh", "amitabh bhattacharya")),
        ("A.R. Rahman", ("a. r. rahman",)),
        ("A. R. Rahman", ("a. r. rahman",)),
        ("Salim–Sulaiman", ("salim-sulaiman",)),
        ("Sachin‐Jigar", ("sachin-jigar",)),
        ("AP Dhillon feat. Gurinder Gill", ("ap dhillon", "gurinder gill")),
        ("Seedhe Maut x KR$NA", ("seedhe maut", "kr$na")),
        ("Anand Bakshi", ("anand bakshi",)),
        ("Vishal & Sheykhar, KK & Shilpa Rao", ("vishal-shekhar", "kk", "shilpa rao")),
        ("Shankar, Ehsaan & Loy, Sonu Nigam", ("shankar-ehsaan-loy", "sonu nigam")),
        ("Sachin-Jigar", ("sachin-jigar",)),
        ("Pritam (feat. Nakash Aziz)", ("pritam", "nakash aziz")),
    ],
)
def test_singers(credit, names):
    assert singers(credit) == names


@pytest.mark.parametrize(
    ("title", "album", "film", "sure"),
    [
        ('Kesariya (From "Brahmastra")', "Kesariya", "brahmastra", True),
        ("Tum Hi Ho", "Aashiqui 2 (Original Motion Picture Soundtrack)", "aashiqui 2", True),
        ("Tum Hi Ho", "Aashiqui 2 - Original Soundtrack", "aashiqui 2", True),
        ("Husn", "Husn", "husn", False),
        ("Kun Faya Kun", "Rockstar", "rockstar", False),
        ("Ishq", "Lost;Found", "lost found", False),
        ("Kabira", "Yeh Jawaani Hai Deewani OST", "yeh jawaani hai deewani", True),
    ],
)
def test_film_name(title, album, film, sure):
    assert film_name(title, album) == (film, sure)
