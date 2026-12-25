"""Cleans song titles, film names and singer names. Every rule here has an example in tests/test_titles.py."""

from __future__ import annotations

import html
import re
import unicodedata
from functools import cache, lru_cache
from pathlib import Path

HERE = Path(__file__).parent

# Words that make a recording a different song from the original.
VERSION = {
    "remix": r"re-?mix(?:ed)?|\bmix\b|\brmx\b",
    "lofi": r"lo-?\s?fi\b",
    "slowed": r"slowed|reverb",
    "sped": r"sped up|speed up|nightcore",
    "live": r"\blive\b|mtv unplugged|coke studio",
    "unplugged": r"unplugged",
    "reprise": r"reprise|\bencore\b",
    "acoustic": r"acoustic",
    "cover": r"\bcover\b|recreated|tribute",
    "mashup": r"mash-?\s?up|medley",
    "female": r"\bfemale\b",
    "male": r"\bmale\b",
    "duet": r"\bduet\b",
    "sad": r"\bsad\b",
    "instrumental": r"instrumental|karaoke|\btheme\b|\bbgm\b",
    "jhankar": r"jhankar",
    "wedding": r"wedding version",
}
LANGUAGES = "hindi|tamil|telugu|malayalam|kannada|bengali|bangla|marathi|punjabi|gujarati|bhojpuri|odia|urdu|english"
_VERSION = [(name, re.compile(rule)) for name, rule in VERSION.items()]
_LANGUAGE = re.compile(rf"(?:[\(\[\-–—,/]|version)\s*(?:the\s+)?({LANGUAGES})\b|\b({LANGUAGES})\s+(?:version|dubbed)")
_BRACKETS = re.compile(r"\s*[\(\[\{][^\)\]\}]*(?:[\)\]\}]|$)")
_AFTER_DASH = re.compile(r"\s+[-–—|~]\s+.*$")
_FEAT = re.compile(r"\b(?:feat|ft|featuring)\b\.?.*$")
_SIGNS = str.maketrans(dict.fromkeys("“”„‟″«»", '"') | dict.fromkeys("‘’‚‛′`´", "'") | dict.fromkeys("‐‑‒–—―−", "-"))


def plain(text: str) -> str:
    """Web codes back to normal signs, one kind of quotes and dashes, single spaces, small letters."""
    text = html.unescape(html.unescape(text))
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", text).translate(_SIGNS)).strip().lower()


def _words(text: str) -> str:
    """Letters and numbers of any script, without Latin accents. Vowel signs of Indian scripts must stay."""
    text = "".join(c for c in unicodedata.normalize("NFD", text) if not "\u0300" <= c <= "\u036f")
    text = unicodedata.normalize("NFC", text)
    return " ".join("".join(c if unicodedata.category(c)[0] in "LNM" else " " for c in text).split())


@lru_cache(maxsize=1 << 20)
def split_title(title: str) -> tuple[str, str]:
    """'Channa Mereya - Unplugged (From "ADHM")' -> ('channa mereya', 'unplugged')."""
    text = plain(title)
    # The film's own name must not add a version word: drop 'from "..."' first.
    rest = re.sub(r"\(?\bfrom\s+\"[^\"]*\"?\)?", " ", text)
    base = _words(_FEAT.sub(" ", _AFTER_DASH.sub(" ", _BRACKETS.sub(" ", rest)))) or _words(rest) or _words(text)
    tail = rest[len(base) :] if rest.startswith(base) else rest
    tags = [name for name, rule in _VERSION if rule.search(tail) and not rule.fullmatch(base)]
    found = _LANGUAGE.search(tail)
    if found:
        tags.append((found.group(1) or found.group(2)).replace("bangla", "bengali"))
    return base, " ".join(sorted(set(tags)))


_SPLIT = re.compile(r"\s*(?:,|;|&|/|\+|\bfeat\b\.?|\bft\b\.?|\bfeaturing\b|\bx\b|\bwith\b|\band\b|\bvs\b\.?)\s*")
# Composer teams that many files write as separate people.
_TEAMS = [
    ("vishal", "shekhar"), ("salim", "sulaiman"), ("sachin", "jigar"), ("ajay", "atul"), ("jatin", "lalit"),
    ("nadeem", "shravan"), ("laxmikant", "pyarelal"), ("kalyanji", "anandji"), ("sajid", "wajid"), ("sharib", "toshi"),
    ("anand", "milind"), ("shiv", "hari"), ("vivek", "mervin"), ("shankar", "jaikishan"), ("shankar", "ehsaan", "loy"),
]  # fmt: skip
_SPELL = {"sheykhar": "shekhar", "shekar": "shekhar", "suleman": "sulaiman", "ehsan": "ehsaan", "jaikshan": "jaikishan"}


_FIRST = {team[0] for team in _TEAMS}


def _teams(names: list[str]) -> list[str]:
    if _FIRST.isdisjoint(names):
        return names
    out, i = [], 0
    while i < len(names):
        for team in _TEAMS:
            if tuple(_SPELL.get(n, n) for n in names[i : i + len(team)]) == team:
                out.append("-".join(team))
                i += len(team)
                break
        else:
            out.append(names[i])
            i += 1
    return out


LISTED = "\x1f"  # stands before each name of a credit that is a list already: "Earth, Wind & Fire" is one name


@lru_cache(maxsize=1 << 20)
def singers(credit: str) -> tuple[str, ...]:
    """'Pritam, Arijit Singh & Amitabh Bhattacharya' -> three names, in order."""
    if credit.startswith(LISTED):
        return tuple(dict.fromkeys(plain(name) for name in credit.split(LISTED) if plain(name)))
    text = re.sub(r"[()\[\]]", ",", plain(credit))
    names = []
    for name in _SPLIT.split(text):
        name = re.sub(r"\s+", " ", re.sub(r"\.(?=\w)", ". ", name)).strip(" .")
        name = re.sub(r"\b(\w)\. ?(?=\w\b)", r"\1. ", name)
        if name:
            names.append(name)
    return tuple(dict.fromkeys(_teams(names)))


def table(name: str) -> dict[str, str]:
    """A hand-written list with two columns."""
    rows = (HERE / name).read_text(encoding="utf8").splitlines()
    return dict(row.split("\t", 1) for row in rows if row and not row.startswith("#"))


@cache
def roles() -> dict[str, str]:
    """name -> "music" or "words". Everybody else sings."""
    return table("roles.tsv")


def singers_first(names: list[str]) -> list[str]:
    """Singers in the order of the credit, then composers, then lyricists."""
    turn = {"music": 1, "words": 2}
    return sorted(names, key=lambda n: turn.get(roles().get(n, ""), 0))


_FROM = re.compile(r"\bfrom\s+(?:the\s+(?:film|movie|album)\s+)?\"([^\"]{2,80})\"")
_SOUNDTRACK = re.compile(
    r"\s*[\(\[\-:–]*\s*(?:the\s+)?(?:original\s+)?(?:motion\s+picture\s+|movie\s+|film\s+|series\s+|web\s+series\s+)?"
    r"(?:\bsound\s?track|\bost\b|\bbackground\s+score).*$"
)


@lru_cache(maxsize=1 << 20)
def film_name(title: str, album: str) -> tuple[str, bool]:
    """(film or album name in small letters, is it surely a film)."""
    found = _FROM.search(plain(title)) or _FROM.search(plain(album or ""))
    if found:
        return _words(found.group(1)), True
    text = plain(album or "")
    cut = _SOUNDTRACK.sub("", text)
    name = _words(_BRACKETS.sub(" ", cut)) or _words(cut)
    return name, cut != text
