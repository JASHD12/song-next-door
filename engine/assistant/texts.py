"""One text for each song: what the word search, the vectors, the reranker and the language model read about it.

Only here is it decided what goes in: title, film, singers, composer, language, year from open data, and the moods that
passed their test. No Apple fields, no lyrics, and nothing about how popular a song is. A fact that is not known is not
there. `Doc` keeps the facts apart for the word search, `text` joins them for the models. Change either: raise VERSION and
make the vectors again.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

VERSION = 1
FOREIGN = "International"


@dataclass(frozen=True)
class Doc:
    row: int  # place in songs.json
    title: str
    film: str = ""
    singers: tuple[str, ...] = ()
    music: tuple[str, ...] = ()  # composers
    language: str = ""  # its English name, or "International"
    year: int = 0
    moods: tuple[str, ...] = ()


def doc(fact: dict, moods: list[str], composers: frozenset[str] = frozenset()) -> Doc:
    """fact: a line of facts-<version>.jsonl. composers: names that stand among the singers but make the music."""
    names = fact.get("singers", ())
    return Doc(
        fact["row"],
        fact["title"],
        fact.get("film", ""),
        tuple(n for n in names if n not in composers),
        tuple(n for n in names if n in composers),
        FOREIGN if fact.get("foreign") else fact.get("language", ""),
        fact.get("year", 0),
        tuple(moods),
    )


def text(d: Doc, words: Mapping[str, str]) -> str:
    """words: tag -> the few words that stand for it, see `mood_words`."""
    parts = [d.title, f"Song from the film {d.film}" if d.film else ""]
    parts += [f"Sung by {', '.join(d.singers)}" if d.singers else "", f"Music by {', '.join(d.music)}" if d.music else ""]
    parts += [f"{d.language} song" if d.language else "", f"From {d.year}, the {d.year // 10 * 10}s" if d.year else ""]
    parts += [f"Moods: {', '.join(words[m] for m in d.moods)}" if d.moods else ""]
    return ". ".join(p for p in parts if p) + "."


def mood_words(tags) -> dict[str, str]:
    """'party' -> 'party (dance)': the name and one more English word from tags.tsv."""
    out = {}
    for t in tags:
        more = next((w for w in t.english if w != t.name and t.name not in w and w not in t.name), "")
        out[t.name] = f"{t.name} ({more})" if more else t.name
    return out
