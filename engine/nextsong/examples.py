"""Fixed examples from the shipped files. The website's tests must give the same answers as the Python code here."""

from __future__ import annotations

import json
import random
from pathlib import Path

from .incoming import Incoming, Places, add_all
from .rank import Factors, Shop, Song, five, picks
from .search import Entry, Index, fold
from .site import SHELVES
from .titles import HERE

# Songs made up for the examples, written the way Apple writes them. No real song has a number this small.
CHART = [
    Incoming(1, 'Test Song One (From "Test Film")', "Pritam, Arijit Singh & Amitabh Bhattacharya", "Test Film (Original Motion Picture Soundtrack)", 2026, "Bollywood", False),
    Incoming(2, "Test Song Two", "Nobody Known", "Test Song Two - Single", 2026, "Bollywood", False),
    Incoming(3, "Test Song Three (feat. Somebody)", "Karan Aujla", "Making Memories", 2026, "Punjabi Pop", True),
    Incoming(4, "Test Song Four", "Anirudh Ravichander & Sid Sriram", "Test Song Four (From \"Another Film\") - Single", 2026, "Tamil", False),
    Incoming(5, "Test Song Five", "A. R. Rahman", "Rockstar", 2026, "Pop", False),
    Incoming(6, "Test Song Six", "Foreign Singer", "Test Song Six - Single", 2026, "Pop", False),
    Incoming(7, "Kesariya (Remastered)", "Pritam, Arijit Singh & Amitabh Bhattacharya", "Best of 2022", 2022, "Bollywood", False),  # not new
    Incoming(8, "Test Song Eight", "Dua Lipa & Foreign Singer", "Test Song Eight - Single", 2026, "Dance", False),  # international by its singer
]  # fmt: skip


def load(folder: Path) -> tuple[Shop, Index, Places]:
    """The shipped files, read the way the browser reads them."""
    body = json.loads((folder / "songs.json").read_text(encoding="utf8"))
    songs = [Song(r[0], r[1], r[2], tuple(r[3]), r[4], r[5], bool(r[6])) for r in body["songs"]]
    row_of = {s.id: i for i, s in enumerate(songs)}
    lists = {}
    for n in range(SHELVES):
        for song, found in json.loads((folder / "next" / f"{n}.json").read_text(encoding="utf8")).items():
            lists[row_of[int(song)]] = [tuple(x) for x in found]
    films, singers = [f[0] for f in body["films"]], body["singers"]
    index = Index([Entry(s.title, films[s.film] if s.film >= 0 else "", tuple(singers[k] for k in s.singers)) for s in songs])
    shop = Shop(songs, lists, clues=Factors(**body["clues"]) if "clues" in body else None)
    for old, now, *_ in body.get("moved", ()):  # an old wrong number leads to its song, as on the page
        shop.row_of[old] = row_of[now]
    return shop, index, Places(list(films), list(singers), set(body["music"]))


def typed() -> list[tuple[str, str]]:
    """(what people type, the title they mean), by hand."""
    rows = (HERE / "typed.tsv").read_text(encoding="utf8").splitlines()
    return [tuple(r.split("\t")) for r in rows if r and not r.startswith("#")]


def spoiled(text: str, rng: random.Random) -> str:
    """One letter dropped, doubled or swapped with its neighbour."""
    i = rng.randrange(max(1, len(text) - 1))
    how = rng.randrange(3)
    return text[:i] + text[i + 1 :] if how == 0 else text[:i] + text[i] + text[i:] if how == 1 else text[:i] + text[i : i + 2][::-1] + text[i + 2 :]


def search_cases(shop: Shop, index: Index, places: Places, rng: random.Random) -> list[list]:
    asked = [t for t, _ in typed()]
    for row in rng.sample(range(min(4000, len(shop.songs))), 120):
        s = shop.songs[row]
        asked += [s.title, spoiled(s.title.lower(), rng), s.title[: rng.randrange(2, 7)].lower()]
        if s.singers:
            asked.append(f"{s.title.lower()} {places.singers[s.singers[0]].split()[0].lower()}")
    for names in (places.singers, places.films):
        asked += [n.lower() for n in rng.sample(names[:300], 25)]
    asked += ["", " ", "a", "?!", "zzzzqqqq", "  tum   hi  ho ", "TUM HI HO!!!", "e\u0301 watan", "<b>kesariya</b>"]
    return [[t, [shop.songs[r].id for r in index.find(t)]] for t in dict.fromkeys(asked)]


def next_cases(shop: Shop, places: Places, rng: random.Random, count: int = 240) -> list[dict]:
    """Must run last: it adds the chart songs to the shop."""
    shipped = len(shop.songs)
    plain = [_next_case(shop, rng, shipped, []) for _ in range(count // 2)]
    new = add_all(shop, places, CHART)
    return plain + [_next_case(shop, rng, shipped, new) for _ in range(count // 2)]


def _next_case(shop: Shop, rng: random.Random, shipped: int, new: list[int]) -> dict:
    size = rng.choice((1, 1, 1, 2, 3, 5, 6, 8))
    first = rng.randrange(shipped)
    visit = [first]
    while len(visit) < size:  # like a visitor: mostly one of the picks, sometimes something else, sometimes a chart song
        near = [p.row for p in picks(shop, visit) if p.row not in visit]
        row = rng.choice(near) if near and rng.random() < 0.7 else rng.choice(new) if new and rng.random() < 0.5 else rng.randrange(shipped)
        if row not in visit:
            visit.append(row)
    skipped, shown = [], []
    for _ in range(rng.choice((0, 0, 1, 2))):  # earlier sets of cards
        for p in picks(shop, visit, skipped, shown):
            shown.append(p.row)
            if rng.random() < 0.3:
                skipped.append(p.row)
    luck = round(rng.random(), 6)
    name = lambda r: shop.songs[r].id if r >= 0 else -1  # noqa: E731
    return {
        "chart": bool(new),
        "visit": [name(r) for r in visit],
        "skipped": [name(r) for r in skipped],
        "shown": [name(r) for r in shown],
        "luck": luck,
        "picks": [[name(p.row), p.reason, name(p.because)] for p in picks(shop, visit, skipped, shown)],
        "cards": [[name(c.row), c.reason, name(c.because), c.src] for c in five(shop, visit, skipped, shown, luck)],
    }


def fold_cases(shop: Shop, rng: random.Random) -> list[list[str]]:
    texts = [t for t, _ in typed()] + [s.title for s in rng.sample(shop.songs, 80)]
    texts += ["Ñandú Äpfel", "Ⅷ x²", "ﬁlm", "Track 11", "Track 1", "क़िस्मत", "ज़िंदगी", "ऋतु", "தமிழ்", "Q&A", "", "ॐ नमः शिवाय", "Ａｌｐｈａ"]
    return [[t, fold(t)] for t in dict.fromkeys(texts)]


def write(folder: Path, out: Path, version: str) -> dict[str, int]:
    """check/fold.json, search.json and next.json."""
    shop, index, places = load(folder)
    rng = random.Random(2026)
    out.mkdir(parents=True, exist_ok=True)
    found = {
        "fold": {"cases": fold_cases(shop, rng)},
        "search": {"cases": search_cases(shop, index, places, rng)},
        "next": {"chart": [vars(c) for c in CHART], "cases": next_cases(shop, places, rng)},
    }
    new = range(shop.shipped, len(shop.songs))
    found["next"]["chart_rows"] = [
        [s.id, s.title, places.films[s.film] if s.film >= 0 else "", [places.singers[k] for k in s.singers], s.year, s.language, int(s.explicit)]
        for s in (shop.songs[r] for r in new)
    ]
    found["next"]["chart_next"] = [[[shop.songs[row].id, points, why] for row, points, why in shop.next[r][:30]] for r in new]
    for name, body in found.items():
        head = {"version": version, "note": "Made by python -m nextsong site. Do not edit by hand."}
        rows = body.pop("cases")
        text = json.dumps({**head, **body}, ensure_ascii=False)[:-1] + ', "cases": [\n' + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]}\n"
        (out / f"{name}.json").write_text(text, encoding="utf8")
    return {name: len(json.loads((out / f"{name}.json").read_text(encoding="utf8"))["cases"]) for name in found}
