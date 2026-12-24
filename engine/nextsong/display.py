"""How titles, films and singers are written on the page."""

from __future__ import annotations

import html
import re
import unicodedata
from collections import Counter, defaultdict

from .titles import _SOUNDTRACK, film_name, singers

_FROM = re.compile(r"\s*[\(\[]\s*from\b[^\)\]]*[\)\]]?|\s+-\s+from\s+[\"“'].*$|\s+from\s+[\"“][^\"”]*[\"”]", re.I)
_FEAT = re.compile(r"\s*[\(\[]\s*(?:feat|ft|featuring|with)\b\.?[^\)\]]*[\)\]]|\s+(?:feat|ft)\.\s.*$", re.I)
_SOUND = re.compile(r"\s*[\(\[][^\)\]]*(?:soundtrack|original score)[^\)\]]*[\)\]]", re.I)
_BROKEN = re.compile(r"\s*[\ue000-\uf8ff][\ue000-\uf8ff\u4e00-\u9fff]*")  # an emoji that a shop has garbled: no phone can show it
_SMALL = {"and", "of", "the", "in", "on", "a", "se", "ka", "ki", "ke", "ko", "hi", "ho"}


def tidy(text: str) -> str:
    text = unicodedata.normalize("NFC", html.unescape(html.unescape(text)))
    text = _BROKEN.sub("", text)
    return re.sub(r"\s+", " ", text).strip(" \t-–—,;")


def _cased(text: str) -> str:
    """'TUM HI HO' and 'tum hi ho' -> 'Tum Hi Ho'. Mixed case stays as it is."""
    letters = [c for c in text if c.isascii() and c.isalpha()]
    if len(letters) < 5 or not (text.islower() or (text.isupper() and len(text.split()) > 1)):
        return text
    return " ".join(w[:1].upper() + w[1:].lower() for w in text.split())


def title(raw: str) -> str:
    """'Kesariya (From "Brahmastra")' -> 'Kesariya'. Words like Remix or Unplugged stay."""
    text = tidy(raw)
    short = tidy(_SOUND.sub("", _FEAT.sub("", _FROM.sub("", text))))
    return _cased(short or text)


def film(song_title: str, album: str) -> str:
    """'Aashiqui 2 (Original Motion Picture Soundtrack)' -> 'Aashiqui 2'."""
    for text in (tidy(song_title), tidy(album)):
        found = re.search(r"\bfrom\s+(?:the\s+(?:film|movie|album)\s+)?[\"“”„«]([^\"“”„»]{2,80})[\"“”„»]", text, re.I)
        if found:
            return _cased(tidy(found.group(1)))
    text = tidy(album)
    low = text.lower()
    cut = _SOUNDTRACK.sub("", low) if len(low) == len(text) else low
    text = text[: len(cut)] if low.startswith(cut) else text
    return _cased(tidy(re.sub(r"\s*[\(\[][^\)\]]*[\)\]]\s*$", "", text)) or text)


def people(credits: Counter, main_names: dict[str, str]) -> dict[str, str]:
    """Normal form of a name -> how to write it. credits counts the raw credit strings."""
    seen: dict[str, Counter] = defaultdict(Counter)
    for raw, count in credits.items():
        parts = [tidy(p) for p in re.split(r"\s*(?:,|;|&|/|\+|\bfeat\b\.?|\bft\b\.?|\bfeaturing\b|\band\b)\s*", tidy(raw), flags=re.I)]
        for part in parts:
            low = singers(part)
            if len(low) == 1:
                seen[low[0]][part] += count
    out = {n: _cased(c.most_common(1)[0][0]) for n, c in seen.items()}
    out.update({n: w for n, w in main_names.items() if n in out or n})
    return out


def person(name: str, written: dict[str, str]) -> str:
    return written.get(name) or " ".join(w if w in _SMALL else w[:1].upper() + w[1:] for w in name.split())


__all__ = ["film", "film_name", "people", "person", "tidy", "title"]
