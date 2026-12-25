import numpy as np
import pytest

from assistant import cases as c_
from assistant import compare as cmp
from assistant import moods, report, texts, vectors, words
from assistant.wish import Reader, Wish
from nextsong import label, rank
from nextsong.incoming import Places
from nextsong.rank import Shop, Song

TAGS = label.tags()
READ = Reader(TAGS).read

# ---- Texts


def test_a_text_holds_only_open_facts_and_kept_moods():
    fact = {"row": 4, "id": 77123, "title": "T", "singers": ["A", "C"], "film": "F", "year": 1994, "language": "Hindi", "mbids": ["x-1"], "genre": "Bollywood"}
    d = texts.doc(fact, ["sad"], frozenset(["C"]))
    assert d == texts.Doc(4, "T", "F", ("A",), ("C",), "Hindi", 1994, ("sad",))
    said = texts.text(d, texts.mood_words(TAGS))
    assert said == "T. Song from the film F. Sung by A. Music by C. Hindi song. From 1994, the 1990s. Moods: sad (sorrow)."
    assert not [x for x in ("77123", "x-1", "Bollywood") if x in said]


def test_what_is_not_known_is_not_there():
    assert texts.text(texts.doc({"row": 0, "title": "T"}, []), {}) == "T."
    assert texts.doc({"row": 0, "title": "T", "foreign": True}, []).language == texts.FOREIGN


def test_each_mood_has_words():
    said = texts.mood_words(TAGS)
    assert set(said) == {t.name for t in TAGS} and all(w.startswith(t) for t, w in said.items())


# ---- Reading a wish


@pytest.mark.parametrize(
    ("typed", "wish"),
    [
        ("sad Punjabi songs from the 90s, no remix", Wish("pa", 1990, 1999, ("sad",), True)),
        ("90 ke dashak ke udaas punjabi gaane", Wish("pa", 1990, 1999, ("sad",))),
        ("90 के दशक के उदास पंजाबी गाने", Wish("pa", 1990, 1999, ("sad",))),
        ("something for a road trip in Tamil", Wish("ta", 0, 0, ("travel",))),
        ("old Hindi songs", Wish("hi", 0, 1989)),
        ("a song from 2012", Wish("", 2012, 2012)),
        ("2000s party", Wish("", 2000, 2009, ("party",))),
        ("Kesariya by Arijit Singh", Wish(rest=("kesariya", "arijit", "singh"), more=True)),
        ("7 years", Wish(rest=("7", "years"), more=True)),
        ("", Wish()),
    ],
)
def test_wishes(typed, wish):
    assert READ(typed) == wish


def test_names_are_found_whole():
    read = Reader(TAGS, ["Arijit Singh", "Jogi", "Singh"], ["Arijit", "Rockstar", "3", "Rockstar", "Sad Songs"]).read
    wish = read("sad arijeet singh songs from Rockstar 3")
    assert wish == Wish(moods=("sad",), singers=frozenset([0]), films=frozenset([1, 3]), rest=("arijeet", "singh", "rockstar", "3"), more=True)
    assert read("3 songs").empty and read("sad songs") == Wish(moods=("sad",))


# ---- Word search

DOCS = [
    texts.Doc(0, "Kesariya", "Brahmastra", ("Arijit Singh",), ("Pritam",), "Hindi", 2022, ("romantic",)),
    texts.Doc(1, "Channa Mereya", "Ae Dil Hai Mushkil", ("Arijit Singh",), ("Pritam",), "Hindi", 2016, ("heartbreak", "sad")),
    texts.Doc(2, "Tunak Tunak Tun", "", ("Daler Mehndi",), (), "Punjabi", 1998, ("party",)),
]


def found(typed):
    wish = READ(typed)
    return words.best(words.Words(DOCS).scores(typed, wish, label_name(wish.language)), 3)


def label_name(code):
    return {"hi": "Hindi", "pa": "Punjabi"}.get(code, "")


def test_words_find_other_spellings_moods_and_names():
    assert found("kesaria")[0] == 0 and found("केसरिया")[0] == 0
    assert found("उदास गाना")[0] == 1 and found("udaas")[0] == 1
    assert found("punjabi 90s") == [2] and found("arijit") == [0, 1]
    assert found("xyzzy") == []


def test_joining_lists():
    assert words.joined([([1, 2, 3], 1), ([3, 9], 1)], 60, 2) == [3, 1]
    assert words.joined([([1], 1), ([2], 1)], 60, 9) == [1, 2]  # equal places: the better known song first
    assert words.joined([([1], 1), ([2], 2)], 60, 9) == [2, 1]


# ---- Vectors


def test_the_small_file_is_read_as_it_was_written(tmp_path):
    v = vectors.shortened(np.random.default_rng(1).normal(size=(50, 40)).astype(np.float32), 32)
    assert np.allclose(np.linalg.norm(v, axis=1), 1)
    exact = v @ v[7]
    for bits, size, off in ((8, 32, 0.02), (1, 4, None)):
        n = vectors.write(tmp_path / "v.bin", v, bits, {"model": "m"})
        p, b, s, about = vectors.read(tmp_path / "v.bin")
        assert (b, s, about, p.shape) == (bits, 32, {"model": "m"}, (50, size)) and n <= 24 + 20 + 50 * (size + 4)
        close = vectors.closeness(p, bits, 32, v[7])
        assert int(np.argmax(close)) == 7
        assert off is None or np.abs(close - exact).max() < off
    both = vectors.two_steps(vectors.packed(v, 1), vectors.packed(v, 8), 32, v[7], 10)
    assert int(np.argmax(both)) == 7 and (both == -1).sum() == 40
    (tmp_path / "v.bin").write_bytes(b"SNDX" + (tmp_path / "v.bin").read_bytes()[4:])
    with pytest.raises(ValueError):
        vectors.read(tmp_path / "v.bin")


def test_vectors_are_made_once_and_a_broken_run_goes_on(tmp_path):
    e = vectors.Embedder("m", "v", "c", 4, "wish: ", "")
    asked = []

    def model(some):
        asked.extend(some)
        return np.array([[len(t), 1, 2, 3, 9] for t in some], np.float32)

    kept = vectors.Kept(tmp_path, e, True)
    kept.make(kept.missing(["a", "bb", "a"]), model, lambda *_, **__: None)
    assert asked == ["wish: a", "wish: bb"]
    with kept.numbers.open("ab") as out:
        out.write(b"torn")
    again = vectors.Kept(tmp_path, e, True)
    assert again.missing(["bb", "c"]) == ["c"]
    again.make(["c"], model, lambda *_, **__: None)
    got = vectors.Kept(tmp_path, e, True).of(["c", "a", "bb"])
    assert got.shape == (3, 4) and np.allclose(got[:, 0] / got[:, 1], [7, 7, 8])


# ---- Moods


def test_only_what_both_models_name_counts():
    a, b = {0: ["sad", "calm"], 1: ["not sure"], 2: ["party"], 3: ["rap"]}, {0: ["calm", "rain"], 1: ["sad"], 2: ["party"]}
    assert moods.joined(a, b) == {0: ["calm"], 2: ["party"]}
    assert moods.only_one(a, b) == {0: ["sad", "rain"], 2: []}
    assert moods.agreement(a, b) == {"sad": (0, 1, 0), "calm": (1, 0, 0), "rain": (0, 0, 1), "party": (1, 0, 0)}


def small_world(real, film=-1, singers=lambda i: (i,), seed=3):
    """300 songs, every third is sad. With `real` people play sad songs near sad ones, else everything near everything."""
    rng = np.random.default_rng(seed)
    songs = [Song(i, f"S{i}", film, singers(i), 2001, "hi") for i in range(300)]
    near = {}
    for i in range(300):
        pool = [r for r in range(300) if r != i and (not real or (r % 3 == 0) == (i % 3 == 0))]
        near[i] = [(int(r), 1, rank.PLAYED) for r in rng.choice(pool, 20, replace=False)]
    return Shop(songs, near), {i: ["sad"] if i % 3 == 0 else [] for i in range(300)}


def test_a_real_mood_passes():
    shop, both = small_world(True)
    sure, weak = moods.verdicts(shop, both, {i: [] for i in both}, ["sad"])["sad"]
    assert sure.songs == 100 and sure.passed and not weak.passed and weak.songs == 0
    assert sure.low <= sure.times <= sure.high


def test_a_random_mood_passes_seldom():
    worlds = [small_world(False, seed=n) for n in range(20)]
    passed = [moods.verdicts(shop, both, {i: [] for i in both}, ["sad"])["sad"][0].passed for shop, both in worlds]
    assert sum(passed) <= 3


def test_songs_of_the_same_film_or_singer_prove_nothing():
    for shop, both in (small_world(True, film=1), small_world(True, singers=lambda i: (0 if i % 3 == 0 else i,))):
        assert not moods.verdicts(shop, both, {i: [] for i in both}, ["sad"])["sad"][0].passed


def test_too_few_songs_are_not_judged():
    shop, both = small_world(True)
    few = {i: t if i < 10 else [] for i, t in both.items()}
    v = moods.verdicts(shop, few, {i: [] for i in few}, ["sad"])["sad"][0]
    assert v.songs < moods.LEAST and not v.passed


# ---- The comparison


def shop_of_songs():
    """400 songs by 40 singers in three languages and four decades. Neighbours are songs with the same mood (every third)."""
    songs = [Song(i, f"Title {i} {'xyzw'[i % 4] * 3}{i // 4}", i // 8, (i % 40,), 1990 + i % 4 * 10, ("hi", "pa", "ta")[i % 3 if i % 5 else 0]) for i in range(400)]
    near = {i: [((i + 3 * k) % 400, 1, rank.PLAYED) for k in range(1, 40)] for i in range(400)}
    places = Places([f"Film {i}" for i in range(50)], [f"Singer{chr(97 + i % 26)}{i}" for i in range(40)], set())
    return Shop(songs, near), places, {i: ["sad"] for i in range(0, 400, 3)}


def bench():
    shop, places, sad = shop_of_songs()
    some = c_.cases(shop, places, sad, TAGS)
    names = {"hi": "Hindi", "pa": "Punjabi", "ta": "Tamil"}
    docs = [texts.Doc(i, s.title, places.films[s.film], (places.singers[s.singers[0]],), (), names[s.language], s.year, tuple(sad.get(i, ()))) for i, s in enumerate(shop.songs)]
    return cmp.Bench(shop, docs, sad, Reader(TAGS, places.singers, places.films), some)


def test_the_wishes_are_the_same_each_time_and_the_halves_share_nothing():
    shop, places, sad = shop_of_songs()
    some = c_.cases(shop, places, sad, TAGS)
    assert some == c_.cases(shop, places, sad, TAGS)
    assert {c.kind for c in some} == set(cmp.KINDS) and {c.way for c in some} == set(c_.WAYS)
    for kind in cmp.KINDS:
        a, b = ({c.typed for c in some if c.kind == kind and c.half == h} for h in c_.HALVES)
        assert not a & b
    titles = [set().union(*(c.right for c in some if c.kind == "title" and c.half == h)) for h in c_.HALVES]
    assert not titles[0] & titles[1]
    assert all("{" not in c.typed for c in some)


def test_a_filter_keeps_to_language_years_and_no_remix():
    shop = Shop([Song(0, "A", -1, (), 1995, "pa"), Song(1, "B - Remix", -1, (), 1995, "pa"), Song(2, "C", -1, (), 0, "pa"), Song(3, "D", -1, (), 1995, "hi")], {})
    assert cmp.fits(shop, READ("punjabi 90s no remix")).tolist() == [True, False, False, False]
    assert cmp.fits(shop, READ("kesariya")).all()


def test_marks_and_the_searches():
    b = bench()
    title = b.at("check", "title")[0]
    right = next(iter(b.cases[title].right))
    others = [r for r in range(400) if r not in b.cases[title].right]
    assert b.mark(title, [*others[:4], right]) == 1 and b.mark(title, [*others[:5], right]) == 0
    facts = b.at("check", "facts")[0]
    assert b.mark(facts, sorted(b.cases[facts].right)) == 1
    mood = b.at("check", "mood")
    ok = sorted(b.cases[mood[0]].right)
    assert b.mark(mood[0], [r for r in ok if r % 3 == 0][:10]) == 1 and b.mark(mood[0], [r for r in ok if r % 3][:10]) == 0
    assert b.mark(mood[0], [r for r in range(400) if r not in ok][:10]) == 0 and b.mark(mood[0], []) == 0
    # with songs that really hang together, moods must beat the best known songs of the language
    plain = b.marks(lambda i: b.filters(i, moods=False), mood).mean()
    assert b.marks(b.by_words, mood).mean() > plain and b.marks(b.filters, mood).mean() > plain


def test_all_joined_and_reranked():
    b = bench()
    close = np.random.default_rng(1).normal(size=(len(b.cases), 400))
    s = cmp.Settings(filters=0.0)
    asked = cmp.pairs(b, close, s)
    i = b.at("check", "title")[0]
    points = {(j, r): float(r in b.cases[j].right) for j, r in asked}
    assert cmp.choose_settings(b, close, [s]) == s
    found = cmp.reranked(b, close, cmp.replace(s, reranker=100.0), points)(i)
    assert found[0] in b.cases[i].right and sorted(found) == sorted(b.all_joined(i, close, s))
    out = cmp.table(b, {"joined": lambda j: b.all_joined(j, close, s)}, "joined")
    assert out["joined"]["title"]["lead"] == (0, 0, 0)


def test_the_report_is_written_from_the_file_alone():
    v = {"songs": 30, "mine": 0.2, "theirs": 0.1, "times": 2.0, "low": 1.5, "high": 2.5, "passed": True}
    weak = v | {"passed": False, "songs": 3}
    found = {
        "songs": 100, "answered": [100, 90], "unsure": [10, 30], "both_know": 60, "with_kept_mood": 50, "models": ["m1", "m2"], "kept": ["sad"],
        "random_moods_passed": [1, 75], "dollars": 0.5, "tags": {"sad": {"agree": [5, 3, 2], "sure": v, "one": weak}, "rain": {"agree": [1, 0, 0], "sure": weak, "one": weak}},
        "languages": {"Hindi and Urdu": {"sad": v}},
    }  # fmt: skip
    text = report.moods(found)
    assert "| sad | 30 | 2.0 (1.5 to 2.5) | stays |" in text and "| rain | 3 |" in text and "too few" in text


# ---- The files that the Worker reads


def test_the_files_belong_to_the_songs_of_the_site():
    from assistant.__main__ import ASK, SITE, VERSION, _load

    songs = _load(SITE / VERSION / "songs.json")["songs"]
    found, said = _load(ASK / "moods.json"), _load(ASK / "texts.json")
    assert found["data"] == said["data"] == VERSION and len(found["songs"]) == len(said["texts"]) == len(songs)
    assert set(found["tags"]) <= {t.name for t in TAGS} and max(k for some in found["songs"] for k in some) < len(found["tags"])
    words = texts.mood_words(TAGS)
    for some, text in zip(found["songs"], said["texts"], strict=True):
        assert text.endswith(f"Moods: {', '.join(words[found['tags'][k]] for k in some)}." if some else ".") and ("Moods: " in text) == bool(some)
    for bits in (1, 8):
        p, b, size, about = vectors.read(ASK / f"vectors-256-{bits}.bin")
        assert (b, size, len(p), about["data"], about["texts"]) == (bits, 256, len(songs), VERSION, texts.VERSION)
