"""Turns one song of Apple's chart into the same fields as a row of songs.json. site/src/incoming.ts does the same."""

from __future__ import annotations

import re
from dataclasses import dataclass, field, replace

from .rank import WORLD, Shop, Song, base_title
from .search import fold

# Apple's genre names -> our language codes. Any other genre means "" (Other). "Indian Pop" holds many languages.
GENRES = {
    "Bollywood": "hi", "Tamil": "ta", "Telugu": "te", "Malayalam": "ml", "Kannada": "kn", "Bengali": "bn", "Marathi": "mr",
    "Punjabi": "pa", "Punjabi Pop": "pa", "Gujarati": "gu", "Urdu": "ur", "Haryanvi": "hr", "Bhojpuri": "bh", "Odia": "or",
    "Assamese": "as", "Rajasthani": "ra", "Indian Classical": "cl", "Carnatic Classical": "cl", "Hindustani Classical": "cl",
}  # fmt: skip
_TITLE = re.compile(r" *[(\[](?:from|feat\.|with) [^)\]]*[)\]]", re.I)
_FROM = re.compile(r"[(\[]from [\"“]([^\"”]+)[\"”]", re.I)
_ALBUM = re.compile(r" *[(\[](?:original|music from|from) [^)\]]*[)\]].*$| - (?:single|ep)$", re.I)


@dataclass(frozen=True)
class Incoming:
    """What /api/new sends for one song, as Apple writes it."""

    id: int
    title: str
    credit: str
    album: str
    year: int
    genre: str
    explicit: bool


@dataclass
class Places:
    """Names already on the site, by their folded form. New names are added at the end."""

    films: list[str]
    singers: list[str]
    music: set[int]  # places of composers, who are named after the singers
    film_at: dict[str, int] = field(default_factory=dict)
    singer_at: dict[str, int] = field(default_factory=dict)

    def __post_init__(self) -> None:
        for names, at in ((self.films, self.film_at), (self.singers, self.singer_at)):
            for i, name in enumerate(names):
                at.setdefault(fold(name), i)

    @staticmethod
    def _place(name: str, names: list[str], at: dict[str, int]) -> int:
        key = fold(name)
        if key not in at:
            at[key] = len(names)
            names.append(name)
        return at[key]

    def read(self, new: Incoming) -> Song:
        title = _TITLE.sub("", new.title).strip() or new.title
        named = _FROM.search(new.title) or _FROM.search(new.album)
        film = named.group(1).strip() if named else _ALBUM.sub("", new.album).strip()
        # A single is named after its song and says nothing about a film.
        place = -1 if not fold(film) or fold(film) == fold(title) else self._place(film, self.films, self.film_at)
        names = [n for n in re.split(r", | & ", new.credit) if fold(n)]
        found = list(dict.fromkeys(self._place(n, self.singers, self.singer_at) for n in names))
        order = [p for p in found if p not in self.music] + [p for p in found if p in self.music]
        return Song(new.id, title, place, tuple(order), new.year, GENRES.get(new.genre, ""), new.explicit)


def add_all(shop: Shop, places: Places, rows: list[Incoming]) -> list[int]:
    """Adds the chart songs that the site does not have yet, in the order of the chart. The same song can have several
    Apple numbers, so a song with the same title and a shared singer is not new either."""
    titled: dict[str, list[int]] = {}
    for row in range(len(shop.songs)):
        titled.setdefault(shop.base(row), []).append(row)
    foreign = {k for s in shop.songs if s.language == WORLD for k in s.singers}
    ours = {k for s in shop.songs if s.language != WORLD for k in s.singers}
    out = []
    for r in rows:
        if r.id in shop.row_of:
            continue
        song = places.read(r)
        if any(set(song.singers) & set(shop.songs[row].singers) for row in titled.get(base_title(song.title), ())):
            continue
        # Apple files foreign songs under "Pop" or "Dance", but many Indian ones too. So the singers say it.
        if not song.language and foreign & set(song.singers) and not ours & set(song.singers):
            song = replace(song, language=WORLD)
        out.append(shop.add_new(song))
        titled.setdefault(shop.base(out[-1]), []).append(out[-1])
    return out
