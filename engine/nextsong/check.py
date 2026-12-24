"""Does every Apple number on the site belong to the song beside it? Compares our facts with Apple's record and names the
songs that somebody should look at. It decides nothing: what is wrong goes into corrections.tsv by hand.

Apple's answers are only compared. They are not kept in the repo, and nothing learns from them.
"""

from __future__ import annotations

import re
from collections.abc import Iterable
from difflib import SequenceMatcher
from pathlib import Path

from .apple import Apple, later
from .corrections import OWN
from .lines import json_lines
from .search import fold
from .titles import film_name, singers, split_title

EACH = 200  # Apple answers for so many songs in one call
FAR = 3  # years


def read(file: Path) -> list[dict]:
    return [r for r in json_lines(file) if isinstance(r, dict)]


def ask(apple: Apple, numbers: Iterable[int], log=print) -> list[dict]:
    wanted = [n for n in numbers if n not in OWN]
    out = []
    for i in range(0, len(wanted), EACH):
        out += apple.ask("lookup", id=",".join(map(str, wanted[i : i + EACH])))
        log(f"{min(i + EACH, len(wanted)):,} of {len(wanted):,} songs asked")
    return out


# Words in Apple's title that say nothing about the recording
_SOURCE = re.compile(r"""[(\[]\s*(from|feat|with)\b[^)\]]*[)\]]?|-\s*from\b.*""", re.IGNORECASE)
_NOTHING = {"pt", "part", "1", "title", "track", "song", "original", "official", "audio", "video", "lyrical", "the", "version", "coke", "studio", "bharat"}
_NOTHING |= {"background", "score", "motion", "picture", "soundtrack", "movie", "remastered", "vocals", "music", "theme", "2023", "live", "in"}
_NOTHING |= {"telugu", "tamil", "hindi", "kannada", "malayalam", "punjabi", "bengali", "marathi"}


def _words(text: str) -> set[str]:
    return set(re.findall(r"\w+", text.lower().replace("'", "")))


def _more(theirs: str, ours: str) -> bool:
    """Apple's title goes on where ours ends: "Mausam - Mood Shift". Spelling does not count, only what is in brackets or behind a dash."""
    tail = " ".join(re.findall(r"[(\[][^)\]]*|\s-\s.*", _SOURCE.sub(" ", theirs)))
    known = fold(ours)
    return any(fold(w) not in known for w in _words(tail) - _NOTHING if fold(w))


def _years(a: int, b: int) -> bool:
    return bool(a and b) and abs(a - b) > FAR


def doubt(title: str, film: str, people: list[str], year: int, track: dict) -> list[str]:
    """What does not fit between a song of ours and Apple's record of its number. Empty: all is well."""
    theirs, album = track.get("trackName") or "", track.get("collectionName") or ""
    (base, version), (other, their_version) = split_title(title), split_title(theirs)
    out = []
    like = SequenceMatcher(None, fold(base), fold(other)).ratio()
    if like < 1:
        out.append("another title" if like < 0.85 else "title written differently")
    if version != their_version or later(title) != later(theirs):
        out.append("another version")
    elif _more(theirs, " ".join([title, film, *people])):
        out.append("more in Apple's title")
    if not {fold(n) for p in people for n in singers(p)} & {fold(n) for n in singers(track.get("artistName") or "")}:
        out.append("no singer in common")
    movie, sure = film_name(theirs, album)
    if film and sure and fold(film) not in fold(movie) and fold(movie) not in fold(film):
        out.append("another film")
    if _years(year, int((track.get("releaseDate") or "0")[:4])):
        out.append("another time")
    return out


def doubts(body: dict, answers: list[dict], wanted: set[int]) -> list[str]:
    """One line for each doubtful song among `wanted`, in the order of our list."""
    by_number = {t["trackId"]: t for t in answers if "trackId" in t}
    out = []
    for row, (number, title, film, people, year, *_) in enumerate(body["songs"]):
        if number not in wanted or number in OWN:
            continue
        t = by_number.get(number)
        names = [body["singers"][k] for k in people]
        name = body["films"][film] if film >= 0 else ("", 0)
        why = doubt(title, name[0] if name[1] else "", names, year, t) if t else ["Apple does not have it"]
        if why:
            theirs = f"{t.get('trackName')} | {t.get('artistName')} | {t.get('collectionName')} | {(t.get('releaseDate') or '')[:4]}" if t else "-"
            out.append(f"row {row}, {number}: {', '.join(why)}\n    ours:  {title} | {', '.join(names)} | {name[0]} | {year}\n    Apple: {theirs}")
    return out
