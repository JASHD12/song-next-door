"""What the website does with the shipped files, written once in Python. site/src/rank.ts must give the same answers.

Everything uses whole numbers or a fixed order of adding, so that Python and TypeScript agree to the last digit.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from math import floor

from .search import fold

FADE = (1.0, 0.7, 0.49, 0.343, 0.2401)  # newest song of the visit first
SKIP = 0.5  # a skipped song halves everything by its main singer or from its film
MOST_FILM = MOST_SINGER = 2  # in one set of picks
UNIT = 1_000_000  # scores are stored as whole numbers
KEEP = 100  # next songs kept for each song

# Learned clues for chart songs, see chart.py
FACTOR = 1000  # a factor of 1 is written as 1000
FLOOR = 200  # added to the points of the fixed rule, so that a fact can lift a song that is little known
YEARS = 61  # so many places has the list of years apart; more years count like the last place

# Why a song was picked. The first five are also the reason codes in next/*.json.
PLAYED, FILM, SINGER, FANS, POPULAR, GUESS = range(6)
# What a card is, for the comparison after launch.
ENGINE, NEW, SPARE = "engine", "new", "popular"
WORLD = "wo"  # stands instead of a language at songs by artists from outside South Asia, see world.py


@dataclass(frozen=True)
class Song:
    """One row of songs.json, or one song of /api/new."""

    id: int  # Apple song number
    title: str
    film: int  # place in the list of films, or -1
    singers: tuple[int, ...]  # places in the list of singers, main singer first
    year: int
    language: str
    explicit: bool = False


@dataclass(frozen=True)
class Factors:
    """What each fact of a pair of songs multiplies the points with, in thousandths. "clues" in songs.json."""

    language: int  # same language
    years: list[int]  # by years apart
    no_year: int  # the year of the next song is not known


def base_title(title: str) -> str:
    """'Tum Se Hi (instrumental)' and 'Tum Se Hi - Remix' are versions of 'Tum Se Hi'."""
    cut = min((i for i in (title.find(" ("), title.find(" ["), title.find(" - "), title.find(" | ")) if i > 0), default=len(title))
    return fold(title[:cut]) or title


@dataclass(frozen=True)
class Pick:
    row: int
    reason: int
    because: int  # row of the song in the visit that brought it, or -1


@dataclass(frozen=True)
class Card:
    row: int
    reason: int
    because: int
    src: str


@dataclass
class Shop:
    """The shipped files, loaded. Rows are in order of popularity; songs from the chart are added after them."""

    songs: list[Song]
    next: dict[int, list[tuple[int, int, int]]]  # row -> [(row, score, reason)], best first
    shipped: int = -1  # rows from here on are new songs from the chart
    row_of: dict[int, int] = field(default_factory=dict)
    bases: dict[int, str] = field(default_factory=dict)
    clues: Factors | None = None  # learned clues for chart songs

    def __post_init__(self) -> None:
        self.shipped = len(self.songs) if self.shipped < 0 else self.shipped
        self.row_of = {s.id: i for i, s in enumerate(self.songs)}

    def base(self, row: int) -> str:
        if row not in self.bases:
            self.bases[row] = base_title(self.songs[row].title)
        return self.bases[row]

    def popular(self, language: str) -> list[int]:
        """Best known songs in a language. A language without songs, such as "Other", gets all Indian songs."""
        found = [i for i in range(self.shipped) if self.songs[i].language == language]
        return found or [i for i in range(self.shipped) if self.songs[i].language != WORLD]

    def add_new(self, song: Song) -> int:
        """A song from the chart gets its next songs from clues only: same film, shared singers, same language."""
        row = len(self.songs)
        self.songs.append(song)
        self.row_of[song.id] = row
        self.next[row] = from_clues(self, song)
        return row


def factor(a: Song, b: Song, f: Factors) -> float:
    """What the learned clues say about playing b after a."""
    out = (f.language if a.language == b.language else FACTOR) / FACTOR
    if a.year > 0:
        out *= (f.years[min(abs(a.year - b.year), len(f.years) - 1)] if b.year > 0 else f.no_year) / FACTOR
    return out


def may_follow(a: Song, b: Song) -> bool:
    """No foreign song follows an Indian one, and the shipped lists keep to that too. After a foreign song every song may come."""
    return b.language != WORLD or a.language == WORLD


def clue_points(shop: Shop, song: Song) -> tuple[dict[int, int], dict[int, int]]:
    """Points and reasons by fixed parts: each clue shares its weight among its songs by popularity, taken as 1 / (row + 20)."""
    rows = [r for r in range(shop.shipped) if may_follow(song, shop.songs[r])]
    film = [r for r in rows if song.film >= 0 and shop.songs[r].film == song.film]
    singer = [r for r in rows if any(x in song.singers for x in shop.songs[r].singers)]
    talk = shop.popular(song.language)[:200]
    score: dict[int, int] = {}
    why: dict[int, int] = {}
    for some, share, reason in ((film, 400_000, FILM), (singer, 400_000, SINGER), (talk, 200_000, POPULAR)):
        total = 0.0
        for row in some:
            total += 1 / (row + 20)
        for row in some:
            score[row] = score.get(row, 0) + floor(share / (row + 20) / total + 0.5)
            why.setdefault(row, reason)
    return score, why


def from_clues(shop: Shop, song: Song) -> list[tuple[int, int, int]]:
    """The next songs of a song from the chart. The learned factors change the points; all points still add up to about a million."""
    score, why = clue_points(shop, song)
    if shop.clues:
        up = {row: (points + FLOOR) * factor(song, shop.songs[row], shop.clues) for row, points in score.items()}
        total = 0.0
        for row in sorted(up):
            total += up[row]
        score = {row: floor(up[row] / total * UNIT + 0.5) for row in up}
    order = sorted(score, key=lambda r: (-score[r], r))[:KEEP]
    return [(row, score[row], why[row]) for row in order if score[row] > 0]


def counting(shop: Shop, visit: list[int]) -> list[int]:
    """The songs of the visit that bring the next ones, newest last. After an Indian song foreign ones do not count, and
    after a foreign song Indian ones do not: in the test the others did not help (docs/RESULTS.md)."""
    if not visit:
        return []
    side = shop.songs[visit[-1]].language == WORLD
    return [r for r in visit if (shop.songs[r].language == WORLD) == side][-len(FADE) :]


def scores(shop: Shop, visit: list[int], skipped: list[int]) -> dict[int, tuple[float, int, int]]:
    """row -> (score, reason, because). The reason comes from the song that added most."""
    total: dict[int, float] = {}
    lead: dict[int, tuple[float, int, int]] = {}
    for k, song in enumerate(reversed(counting(shop, visit))):
        for row, points, reason in shop.next.get(song, ()):
            part = FADE[k] * points
            total[row] = total.get(row, 0.0) + part
            if row not in lead or part > lead[row][0]:
                lead[row] = (part, reason, song)
    out = {}
    for row, value in total.items():
        s = shop.songs[row]
        for other in skipped:
            o = shop.songs[other]
            if (s.film >= 0 and s.film == o.film) or (s.singers and o.singers and s.singers[0] == o.singers[0]):
                value *= SKIP
        out[row] = (value, lead[row][1], lead[row][2])
    return out


def picks(shop: Shop, visit: list[int], skipped: list[int] | None = None, shown: list[int] | None = None, most: int = 5) -> list[Pick]:
    """The best songs in order: highest score first, equal scores by row, at most two per film and per main singer.

    visit: songs the visitor chose or liked, newest last. skipped: songs they skipped. shown: songs that were on a card
    before. None of these comes again, and no other version of them either.
    """
    skipped = skipped or []
    found = scores(shop, visit, skipped)
    out: list[Pick] = []
    films: dict[int, int] = {}
    singers: dict[int, int] = {}
    titles = {shop.base(r) for r in [*visit, *skipped, *(shown or [])]}

    def take(row: int, reason: int, because: int) -> None:
        s = shop.songs[row]
        main = s.singers[0] if s.singers else -1
        if shop.base(row) in titles:
            return
        if (s.film >= 0 and films.get(s.film, 0) >= MOST_FILM) or (main >= 0 and singers.get(main, 0) >= MOST_SINGER):
            return
        films[s.film] = films.get(s.film, 0) + 1
        singers[main] = singers.get(main, 0) + 1
        titles.add(shop.base(row))
        out.append(Pick(row, reason, because))

    for row in sorted(found, key=lambda r: (-found[r][0], r)):
        if len(out) == most:
            return out
        take(row, found[row][1], found[row][2])
    if visit:  # too few: popular songs in the language of the newest song
        for row in shop.popular(shop.songs[visit[-1]].language):
            if len(out) == most:
                break
            take(row, POPULAR, -1)
    return out


def new_song(shop: Shop, visit: list[int], titles: set[str]) -> Pick | None:
    """A chart song in the language of the newest song: first one that shares a singer with it, else the first in the list."""
    now = shop.songs[visit[-1]]
    fit = [r for r in range(shop.shipped, len(shop.songs)) if shop.base(r) not in titles and shop.songs[r].language == now.language]
    for row in fit:
        if any(s in now.singers for s in shop.songs[row].singers):
            return Pick(row, SINGER, visit[-1])
    return Pick(fit[0], GUESS, -1) if fit else None


def five(shop: Shop, visit: list[int], skipped: list[int], shown: list[int], luck: float) -> list[Card]:
    """The five cards before the page shuffles cards 2 to 5. luck is a random number from 0 up to, but not including, 1."""
    best = picks(shop, visit, skipped, shown, 4)
    cards = [Card(p.row, p.reason, p.because, ENGINE) for p in best[:3]]
    titles = {shop.base(r) for r in [*visit, *skipped, *shown, *(c.row for c in cards)]}
    new = new_song(shop, visit, titles)
    if new:
        cards.append(Card(new.row, new.reason, new.because, NEW))
    elif len(best) > 3:
        cards.append(Card(best[3].row, best[3].reason, best[3].because, ENGINE))
    titles |= {shop.base(c.row) for c in cards[3:]}
    left = [r for r in shop.popular(shop.songs[visit[-1]].language)[:50] if shop.base(r) not in titles]
    if left:
        cards.append(Card(left[floor(luck * len(left))], POPULAR, -1, SPARE))
    return cards
