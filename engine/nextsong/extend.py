"""Adds songs to the website without touching what is there: every song keeps its row, its address and its list.

A new data set never has exactly the same songs, because Apple's answers change. Making the whole site again would drop
some, and links to them would break. So `add` takes the shipped files, puts songs for thin languages behind the others
(regional.py), and gives songs.json the learned clues for chart songs (chart.py).
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from pathlib import Path

from . import display
from . import language as lang
from .rank import FILM, GUESS, SINGER, WORLD, Factors, Shop, Song, base_title
from .regional import FULL, NOT_THESE
from .site import SHELVES, Site

Shelves = dict[int, dict[str, list]]


def read(folder: Path) -> tuple[dict, Shelves]:
    body = json.loads((folder / "songs.json").read_text(encoding="utf8"))
    return body, {n: json.loads((folder / "next" / f"{n}.json").read_text(encoding="utf8")) for n in range(SHELVES)}


def reason(a: Song, b: Song, said: int) -> int:
    """A film or a singer is only named if the page knows it for both songs."""
    film, singer = a.film >= 0 and a.film == b.film, bool(set(a.singers) & set(b.singers))
    if (said == FILM and not film) or (said == SINGER and not singer):
        return FILM if film else SINGER if singer else GUESS
    return said


def add(body: dict, shelves: Shelves, made: Site, shop: Shop, written: dict[str, dict[str, str]], clues: Factors, full: int = FULL, foreign: bool = False) -> int:
    """Changes body and shelves. made and shop: the site made from the newest data. Returns how many songs came in.
    foreign: add the foreign songs of world.py and no others."""
    rows = [Song(r[0], r[1], r[2], tuple(r[3]), r[4], r[5], bool(r[6])) for r in body["songs"]]
    row_of = {s.id: i for i, s in enumerate(rows)}
    films, singers = body["films"], body["singers"]
    singer_at: dict[str, int] = {}
    for k, name in enumerate(singers):
        singer_at.setdefault(name, k)
    names = [display.person(n, written["people"]) for n in made.singers]
    titled: dict[str, list[int]] = defaultdict(list)
    for i, s in enumerate(rows):
        titled[base_title(s.title)].append(i)

    # Where the songs of the newest data are on the site already. The same song can have another Apple number there.
    place: dict[int, int] = {}
    for r, s in enumerate(shop.songs):
        mine = {names[k] for k in s.singers}
        same = [i for i in titled[base_title(s.title)] if mine & {singers[k] for k in rows[i].singers}]
        if s.id in row_of:
            place[r] = row_of[s.id]
        elif same:
            place[r] = same[0]
    film_at = {}
    for r, i in place.items():
        if shop.songs[r].film >= 0 and rows[i].film >= 0:
            film_at.setdefault(shop.songs[r].film, rows[i].film)

    count = Counter(s.language for s in rows)
    before = len(rows)
    new = []
    for r, s in enumerate(shop.songs):  # best known first within each language
        if r in place or (s.language != WORLD if foreign else s.language in NOT_THESE or count[s.language] >= full):
            continue
        count[s.language] += 1
        for k in s.singers:
            if names[k] not in singer_at:
                singer_at[names[k]] = len(singers)
                singers.append(names[k])
                if k in made.music:
                    body["music"].append(len(singers) - 1)
        if s.film >= 0 and s.film not in film_at:
            film_at[s.film] = len(films)
            name, sure = made.films[s.film]
            films.append([written["films"].get(name) or display.person(name, {}), sure])
        place[r] = len(rows)
        rows.append(Song(s.id, s.title, film_at.get(s.film, -1), tuple(dict.fromkeys(singer_at[names[k]] for k in s.singers)), s.year, s.language, s.explicit))
        new.append(r)
    for r in new:
        a, seen, found = place[r], {place[r]}, []
        for b, points, said in shop.next[r]:
            if b in place and place[b] not in seen:
                seen.add(place[b])
                found.append([place[b], points, reason(rows[a], rows[place[b]], said)])
        shelves[rows[a].id % SHELVES][str(rows[a].id)] = found
    body["songs"] += [[s.id, s.title, s.film, list(s.singers), s.year, s.language, int(s.explicit)] for s in rows[before:]]
    used = [code for code, _ in count.most_common() if code and code != WORLD] + [WORLD] * (count[WORLD] > 0)  # the page shows them in this order
    body["languages"] = {code: lang.NAMES[code] for code in dict.fromkeys([*used, *lang.CODES])}
    body["clues"] = vars(clues)
    return len(rows) - before


def write(body: dict, shelves: Shelves, version: str, made: str, out: Path) -> None:
    folder = out / version
    (folder / "next").mkdir(parents=True, exist_ok=True)

    def dump(path: Path, value) -> None:
        path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf8")

    dump(folder / "songs.json", body | {"version": version, "made": made})
    for n, shelf in shelves.items():
        dump(folder / "next" / f"{n}.json", shelf)
    dump(out / "version.json", {"version": version})
