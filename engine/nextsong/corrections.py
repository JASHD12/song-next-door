"""Songs whose Apple number, film or year was wrong, corrected by hand in corrections.tsv.

match.py uses the list for a new data set. `python -m nextsong correct` puts it into the files that are online already:
no song moves to another row, and every list of next songs stays, because the lists came from people who played the real
song. Links, likes and lists of our visitors know a song by its number, so songs.json tells which old number is now
which: "moved". Section 6 of HANDOVER.md.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from pathlib import Path

from .extend import Shelves, reason
from .rank import WORLD, Song
from .search import fold
from .site import SHELVES
from .titles import HERE, plain

FILE = HERE / "corrections.tsv"
# Songs that Apple does not have, or only as another recording, get a number from here. No song of Apple's that we have
# has a number this small (the smallest is about 24 million), and nobody ever asks Apple for one: site/src/apple.ts.
OWN = range(900_001, 1_000_000)
NONE = "-"
NEAR = 2  # years between the songs of one film
UNKNOWN = -1  # a year that no open source knows: "-" in the list, 0 on the site


@dataclass(frozen=True)
class Fix:
    """One line of corrections.tsv. An empty field: what we had was right."""

    title: str  # as it is in our list, and one of its singers: together they name the song for the next data set
    singer: str
    old: int  # the number that it had
    number: int  # the right one, or one of our own
    called: str = ""  # a better title
    film: str = ""  # "-": from no film
    year: int = 0  # UNKNOWN: ours was wrong, and nobody knows the right one
    language: str = ""
    explicit: str = ""  # 1 or 0, as Apple says about the right number
    without: str = ""  # singers who only sing the other recording, with ", " between them

    @property
    def key(self) -> tuple[str, str]:
        return fold(self.title), fold(self.singer)


def load(file: Path = FILE) -> list[Fix]:
    out = []
    for n, line in enumerate(file.read_text(encoding="utf8").splitlines(), 1):
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) != 11 or not parts[10].strip():
            raise ValueError(f"{file.name}, line {n}: eleven fields are needed, and the last one says why")
        title, singer, old, number, called, film, year, language, explicit, without, _ = parts
        out.append(Fix(title, singer, int(old), int(number or old), called, film, UNKNOWN if year == NONE else int(year or 0), language, explicit, without))
    for what, seen in (("old number", [f.old for f in out]), ("number", [f.number for f in out]), ("song", [f.key for f in out])):
        twice = [k for k, n in Counter(seen).items() if n > 1]
        if twice:
            raise ValueError(f"{file.name}: the same {what} twice: {twice}")
    both = {f.old for f in out if f.old != f.number} & {f.number for f in out}
    if both:
        raise ValueError(f"{file.name}: a number cannot be an old one and a right one: {both}")  # a link would lead to the wrong song
    return out


def moved(fixes: list[Fix], there: set[int]) -> list[list]:
    """[old number, number now, the title that its page had if it has another now] for songs.json."""
    return [[f.old, f.number, *([f.title] if f.called else [])] for f in fixes if f.old != f.number and f.number in there]


def for_song(fixes: list[Fix], song: dict) -> Fix | None:
    """The line about a song of the newest data set."""
    names = {fold(n) for n in song["singers"]}
    return next((f for f in fixes if f.key[0] == fold(song["title"]) and f.key[1] in names), None)


def facts(fix: Fix, song: dict) -> dict:
    """What match.py writes over the facts of the song."""
    out: dict = {}
    if fix.film:
        out |= {"film": "", "film_sure": False} if fix.film == NONE else {"film": plain(fix.film), "film_sure": True}
    if fix.without:
        out["singers"] = [n for n in song["singers"] if n not in {fold(w) for w in fix.without.split(", ")}]
    if fix.year:
        out["year"] = max(fix.year, 0)
    if fix.language:
        out["sure_language"] = fix.language
    if fix.explicit:
        out["explicit"] = fix.explicit == "1"
    return out


def film_at(body: dict, row: int, name: str, year: int) -> int:
    """Where the film of this name and year stands in films, which may have the name twice: Prince of 1969 and Prince of 2010."""
    films, rows, mine = body["films"], body["songs"], body["songs"][row][2]
    called = [k for k, (film, _) in enumerate(films) if film == name]
    others = {k: [s[4] for i, s in enumerate(rows) if s[2] == k and i != row and s[4]] for k in called}
    near = [k for k in called if others[k] and all(abs(y - year) <= NEAR for y in others[k])]
    if near:
        return mine if mine in near else near[0]
    if mine in called and not others[mine]:
        return mine
    films.append([name, 1])
    return len(films) - 1


def apply(body: dict, shelves: Shelves, fixes: list[Fix]) -> int:
    """Changes songs.json and the lists. Returns how many songs changed."""
    rows, films = body["songs"], body["films"]
    at = {s[0]: i for i, s in enumerate(rows)}
    before = [list(s) for s in rows]
    found = []
    for f in fixes:
        row = at.get(f.old, at.get(f.number))
        if row is None or fold(rows[row][1]) not in (fold(f.title), fold(f.called)):
            raise ValueError(f"{f.title!r} with the number {f.old} is not in the list")
        if at.get(f.number, row) != row:
            raise ValueError(f"{f.title!r}: the number {f.number} belongs to row {at[f.number]} already")
        found.append((row, f))
        rows[row][4] = max(f.year, 0) if f.year else rows[row][4]  # all years first, because they tell films of one name apart
    for row, f in found:
        song = rows[row]
        if f.number != song[0]:
            lists = shelves[song[0] % SHELVES].pop(str(song[0]))
            shelves[f.number % SHELVES][str(f.number)] = lists
            song[0] = f.number
        if f.called:
            song[1] = f.called
        if f.film == NONE:
            song[2] = -1
        elif f.film:
            song[2] = film_at(body, row, f.film, song[4])
            films[song[2]][1] = 1
        if f.without:
            song[3] = [k for k in song[3] if body["singers"][k] not in f.without.split(", ")]
        song[5] = f.language or song[5]
        song[6] = int(f.explicit) if f.explicit else song[6]
    body["moved"] = moved(fixes, {s[0] for s in rows})

    # "Same film" and "same singer" must be true for the songs as they are now
    songs = [Song(s[0], s[1], s[2], tuple(s[3]), s[4], s[5], bool(s[6])) for s in rows]
    other = {i for i, s in enumerate(rows) if s[2:4] != before[i][2:4]}
    for i, s in enumerate(songs):
        for pick in shelves[s.id % SHELVES].get(str(s.id), ()):
            if i in other or pick[0] in other:
                pick[2] = reason(s, songs[pick[0]], pick[2])
    count = Counter(s[5] for s in rows)
    # As in extend.py: International last, and behind it the languages without songs
    place_of = lambda item: (not count[item[0]], item[0] == WORLD, -count[item[0]])  # noqa: E731
    body["languages"] = dict(sorted(body["languages"].items(), key=place_of))
    changed = sum(now != then for now, then in zip(rows, before, strict=True))

    # A film that lost its only song goes. Otherwise somebody could find it and see nothing
    place = {k: n for n, k in enumerate(sorted({s[2] for s in rows if s[2] >= 0}))}
    body["films"] = [films[k] for k in place]
    for s in rows:
        s[2] = place.get(s[2], -1)
    return changed
