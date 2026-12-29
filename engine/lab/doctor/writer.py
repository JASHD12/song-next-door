"""The writer: one proposed line for corrections.tsv with its proof and its doubt. It never touches that file.

Foreign songs have hand-made lists of their own, world_numbers.tsv and world_years.tsv, so their lines are made for those.
"""

from __future__ import annotations

import hashlib
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass

from nextsong.corrections import Fix
from nextsong.search import fold
from nextsong.titles import film_name, plain
from nextsong.wikidata import FAR as FILM_FAR

from .facts import Song, Track, alike, shared
from .finder import COVER, DOUBLE, FILM, LANGUAGE, RECORDING, SINGER, YEAR, YEARS, claims
from .researcher import Case, Proof
from .sceptic import Opinion, Word

FIXES, NUMBERS, YEARS_FILE = "corrections.tsv", "world_numbers.tsv", "world_years.tsv"
FOREIGN = "wo"
WHY = {
    RECORDING: "a later or other version stood here",
    YEAR: "the year was not the one of this recording",
    COVER: "the year was not the one of this recording",
    LANGUAGE: "it is sung in another language",
}


@dataclass(frozen=True)
class Proposal:
    """What the owner is asked. line is empty if there is nothing to write: then a yes only means that somebody has to look."""

    id: str
    kind: str
    word: str
    row: int
    title: str
    singer: str
    now: str
    then: str
    listen_now: str = ""
    listen_then: str = ""
    proof: tuple[Proof, ...] = ()
    doubt: str = ""
    file: str = ""
    line: str = ""
    instead: str = ""  # the line that is there already for this song and has to go
    number: int = 0
    year: int = 0
    old: int = 0


def clock(seconds: float) -> str:
    return f"{round(seconds) // 60}:{round(seconds) % 60:02d}" if seconds else "unknown"


def listen(number: int) -> str:
    return f"https://music.apple.com/in/song/{number}"


def as_line(fix: Fix, why: str) -> str:
    number = str(fix.number) if fix.number != fix.old else ""
    values = (fix.title, fix.singer, str(fix.old), number, fix.called, fix.film, str(fix.year or ""), fix.language, fix.explicit, fix.without, why)
    if any("\t" in v or "\n" in v for v in values):
        raise ValueError(f"a tab or a new line in {fix.title!r}")
    return "\t".join(values)


def _told(t: Track) -> str:
    return f"“{t.title}” by {t.credit}, from “{t.album}”, {clock(t.seconds)} long"


def _name(song: Song, fixes: list[Fix]) -> str:
    """The singer who names the song in the file: one of the listeners' files, and no other line has the pair already."""
    known = [n for n in song.singers if shared([n], song.heard_singers)] or list(song.singers)
    taken = {f.key for f in fixes}
    return next((n for n in known if (fold(song.title), fold(n)) not in taken), known[0] if known else "")


def _film(song: Song, right: Track) -> str:
    """The film of the right recording, if ours is another one and listeners' files name it too."""
    movie, sure = film_name(right.title, right.album)
    if not sure or fold(movie) == fold(song.film) or fold(movie) not in {fold(f) for f in song.heard_films}:
        return ""
    at = plain(right.album).find(movie)
    return right.album[at : at + len(movie)] if at >= 0 and len(plain(right.album)) == len(right.album) else movie.title()


def _new_year(case: Case, right: Track) -> int:
    """Only if two sources agree on it, as with every year in the file."""
    first = [p.year for p in case.played if p.year and p.seconds and abs(p.seconds - right.seconds) <= 4]
    if not first or abs(min(first) - case.song.year) <= YEARS or abs(min(first) - right.year) > YEARS:
        return 0
    return min(first)


def _without(case: Case, right: Track) -> str:
    """Singers of the wrong recording who are neither on the right one nor in any open source."""
    real = [right.credit, *case.song.heard_singers, *(n for p in case.played for n in p.names)]
    return ", ".join(n for n in case.song.singers if case.track and shared([n], [case.track.credit]) and not shared([n], real) and not alike([n], real))


def write(case: Case, opinion: Opinion, fixes: list[Fix], there: set[int], names: dict[str, str] | None = None) -> Proposal | None:
    """there: the numbers of all songs on the site. names: of the languages. None: nothing to ask."""
    if opinion.word in (Word.REFUTED, Word.OPEN):
        return None
    song, kind, names, language = case.song, case.finding.kind, names or {}, ""
    right = next((t for t in case.found if t.number == opinion.number), None)
    doubt = opinion.why
    now, then, film, year, without, explicit = "", "", "", 0, "", ""
    if kind == RECORDING:
        now = _told(case.track) if case.track else "a number that Apple in India does not answer"
        if right and right.number in there:
            doubt, right, then = f"{doubt}. The right recording is another song of our list already", None, "nothing yet: one of the two rows has to go"
        elif right:
            then, film, year, without = _told(right), _film(song, right), _new_year(case, right), _without(case, right)
            explicit = "" if right.explicit == song.explicit else str(int(right.explicit))
        else:
            then = "nothing yet: we did not find the right recording. A yes puts it on the list of songs that somebody has to look for"
    elif kind in (YEAR, COVER):
        now, then, year = f"year {song.year}", f"year {opinion.year}", opinion.year
    elif kind == FILM:
        now, then = f"from the film “{song.film}”", "from no film, or from another one"
    elif kind == LANGUAGE:
        now, then, language = names.get(song.language, song.language), names.get(opinion.language, opinion.language), opinion.language
    elif case.other:
        now = f"two rows: “{case.other.title}” ({case.other.film or 'no film'}, {case.other.year}) and “{song.title}” ({song.film or 'no film'}, {song.year})"
        then = "one song. A yes puts it on the list for the next full build, because no row may move now"
    file = line = instead = ""
    if right or language or (kind in (YEAR, COVER) and year):
        number = right.number if right else song.number
        why = WHY[kind]
        if song.language == FOREIGN:
            file = NUMBERS if kind == RECORDING else YEARS_FILE
            line = f"{song.title}\t{plain(song.singers[0]) if song.singers else ''}\t{number if kind == RECORDING else year}"
        else:
            file, before = FIXES, next((f for f in fixes if f.number == song.number), None)
            if before:
                instead = str(before.old)
                fix = Fix(
                    before.title,
                    before.singer,
                    before.old,
                    number,
                    before.called,
                    film or before.film,
                    year or before.year,
                    language or before.language,
                    explicit or before.explicit,
                    without or before.without,
                )
            else:
                fix = Fix(song.title, _name(song, fixes), song.number, number, "", film, year, language, explicit, without)
            line = as_line(fix, why)
    key = hashlib.sha256("\t".join((kind, str(song.number), str(case.other.number if case.other else 0), line)).encode()).hexdigest()[:12]
    listen_now = listen(song.number) if case.track else ""
    return Proposal(
        key, kind, str(opinion.word), song.row, song.title, ", ".join(song.singers[:3]), now, then,
        listen_now, listen(right.number) if right else listen(case.other.number) if case.other else "",
        tuple(proofs(case, right)), doubt, file, line, instead, right.number if right else 0, year, song.number,
    )  # fmt: skip


def same_person(done: Iterable[tuple[Case, Opinion]]) -> list[Proposal]:
    """One question for each pair of names, however many songs have both. The best known pairs first."""
    pairs: dict[tuple[str, ...], list[Case]] = defaultdict(list)
    for case, opinion in done:
        if case.finding.kind == SINGER and opinion.word == Word.LIKELY:
            for pair in case.finding.why:
                pairs[tuple(sorted(pair.split(" and ", 1)))].append(case)
    out = []
    for (a, b), cases in sorted(pairs.items(), key=lambda x: -sum(c.song.listeners for c in x[1])):
        first, key = cases[0].song, hashlib.sha256(f"singer\t{a}\t{b}".encode()).hexdigest()[:12]
        songs = ", ".join(f"“{c.song.title}”" for c in cases[:3])
        text = f"Both names stand beside each other at {songs}" + (f" and {len(cases) - 3} more songs" if len(cases) > 3 else "")
        proof = [Proof(text)] + [Proof(f"MusicBrainz names for “{p.title}”: {', '.join(p.names)}", p.link) for p in cases[0].played[:1]]
        then = "one singer. A yes puts the pair on the list for the next full build"
        out.append(
            Proposal(key, SINGER, "likely", first.row, f"{a} and {b}", first.title, "two singers", then, proof=tuple(proof), doubt="two people can have nearly the same name")
        )
    return out


def proofs(case: Case, right: Track | None) -> list[Proof]:
    """The facts behind it, open sources first."""
    out, kind = [], case.finding.kind
    for p in case.played[:3] if kind != DOUBLE else []:
        parts = [clock(p.seconds) + " long"] if p.seconds else []
        parts += [f"from “{p.album}”"] if p.album else []
        parts += [f"first out in {p.year}"] if p.year else []
        text = f"MusicBrainz: “{p.title}” by {', '.join(p.names)}" + (", " + ", ".join(parts) if parts else "")
        out.append(Proof(text, p.link))
        if right and right.number in p.apple:
            out.append(Proof("MusicBrainz links this recording to the one that we propose", p.link))
    for item, name, year in case.films:
        if fold(name) == fold(case.song.film) and abs(year - case.song.year) <= 10 * FILM_FAR:
            out.append(Proof(f"Wikidata: the film “{name}” came out in {year}", f"https://www.wikidata.org/wiki/{item}" if item else ""))
    if kind == RECORDING and case.track:
        out.append(Proof("What does not fit at Apple: " + ", ".join(case.finding.why), apple=True))
    if kind == YEAR and case.track and case.track.year:
        out.append(Proof(f"Apple dates the recording to {case.track.year}", apple=True))
    if kind == FILM and case.track:
        out.append(Proof(f"Apple has it on “{case.track.album}”", apple=True))
    if kind == LANGUAGE:
        told = claims().get(case.song.number)
        for who, _ in (w.split(": ") for w in case.finding.why):
            if who == "somebody" and told:
                out.append(Proof(told[1]))
            elif who == "Apple":
                out.append(Proof("Apple's genre names the other language", apple=True))
            elif who in ("MusicBrainz", "Wikidata"):
                out.append(Proof(f"{who} names the other language for {'the words of the song' if who == 'MusicBrainz' else 'the film'}"))
            else:
                out.append(Proof("Nearly all other songs of this singer in our list are in the other language"))
    if kind == COVER and case.track:
        out.append(Proof(f"Apple: “{case.track.title}” by {case.track.credit}, {case.track.year}", apple=True))
    if kind == DOUBLE:
        out.append(Proof("What the two share: " + ", ".join(case.finding.why), apple=True))
    return out
