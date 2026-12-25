"""The sceptic: tries to refute each suspicion. What it cannot refute goes to the owner, together with the doubt that is left.

`quick` uses only facts that are there, so that the researcher does not ask the services about songs that are fine.
`judge` weighs what the researcher brought.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import StrEnum

from nextsong.apple import later
from nextsong.search import fold
from nextsong.titles import film_name, singers, split_title

from .facts import alike, shared
from .finder import COVER, DOUBLE, FILM, LANGUAGE, NEAR, RECORDING, SINGER, YEAR, YEARS, apart, more
from .researcher import Case, better, fits, lead

FAR = 3  # years: with one source only, a smaller difference is no proof


class Word(StrEnum):
    LIKELY = "likely"
    MAYBE = "maybe"
    REFUTED = "refuted"
    OPEN = "open"  # a service did not answer: look again later


@dataclass(frozen=True)
class Opinion:
    word: Word
    why: str
    number: int = 0  # the right number at Apple, if one was found
    year: int = 0  # the right year
    language: str = ""  # the right language


def _no(why: str) -> Opinion:
    return Opinion(Word.REFUTED, why)


def _seconds(case: Case) -> list[float]:
    return [p.seconds for p in case.played if p.seconds]


def _version(case: Case) -> bool:
    """Apple's title names a version that ours does not have, or the other way round."""
    t, s = case.track, case.song
    return t is not None and (later(t.title) != later(s.title) or split_title(t.title)[1] != split_title(s.title)[1])


def _leads(case: Case) -> bool:
    """The singer whom the song belongs to stands in Apple's credit."""
    who, credit = [lead(case.song)], [case.track.credit] if case.track else []
    return bool(shared(who, credit)) or alike(who, credit)


def _same_film(case: Case) -> bool:
    movie, _ = film_name(case.track.title, case.track.album) if case.track else ("", False)
    return bool(movie) and fold(movie) in {fold(f) for f in (case.song.film, *case.song.heard_films) if f}


def quick(case: Case) -> Opinion | None:
    """A refutation that needs no question to anybody, or None."""
    song, track, why = case.song, case.track, set(case.finding.why)
    if case.finding.kind != RECORDING or not track:
        return None
    if any(abs(track.seconds - s) <= NEAR for s in _seconds(case)[:1]) and (_leads(case) or why == {"no singer in common"}):
        return _no("it is as long as the recording that people played")
    if why == {"no singer in common"} and (_same_film(case) or alike(song.singers, [track.credit])):
        return _no("the same people, spelled in another way")
    if (
        why <= {"more in Apple's title", "another title", "no singer in common"}
        and _same_film(case)
        and (alike(song.singers, [track.credit]) or shared(song.singers, [track.credit]))
    ):
        return _no("the same film and singer, only the title is written in another way")
    return None


def judge(case: Case) -> Opinion:
    return quick(case) or {RECORDING: _recording, YEAR: _year, FILM: _film, DOUBLE: _double, LANGUAGE: _language, COVER: _cover, SINGER: _singer}[case.finding.kind](case)


def _recording(case: Case) -> Opinion:
    track, why = case.track, set(case.finding.why)
    if not track:
        return Opinion(Word.MAYBE, "Apple in India has no answer for this number")
    real = _seconds(case)
    right = better(case, real[:1]) or better(case, real)
    if right:
        ours, linked = _same_film(case), right.number in {n for p in case.played for n in p.apple}
        if not apart(track.seconds, right.seconds) and not _version(case) and _leads(case) and not more(track.title, case.song.title):
            return _no("the other one at Apple is almost as long")
        if abs(track.seconds - right.seconds) <= NEAR and alike([track.credit], [right.credit]) and not _version(case):
            return _no("the other one is the same recording on another record")
        sure = _version(case) or (not ours and _names_film(case, right)) or (linked and not ours)
        doubt = "MusicBrainz' recording was found by title and singer, nobody has compared the sound"
        return Opinion(Word.LIKELY if sure else Word.MAYBE, doubt, right.number)
    if not case.searched:
        return Opinion(Word.OPEN, "Apple's search did not answer")
    extra = "more in Apple's title" in why or not _leads(case)
    if _version(case) or extra or "an album of versions" in why:
        same = [t for t in case.found if fits(case.song, t) and (_leads(case) or shared([lead(case.song)], [t.credit]))]
        if extra and not same and not _version(case) and "an album of versions" not in why:
            return _no("no other recording of it at Apple")
        if same:
            pick = max(same, key=lambda t: (_names_film(case, t), len(shared(case.song.singers, [t.credit])), t.seconds))
            doubt = "MusicBrainz knows another length than both" if real else "no open source knows how long the song is"
            return Opinion(Word.MAYBE, doubt, pick.number)
        return Opinion(Word.MAYBE, "we found no better one at Apple")
    if "no singer in common" in why and not alike(case.song.singers, [track.credit]) and not _same_film(case):
        return Opinion(Word.MAYBE, "we found no better one at Apple")
    return _no("Apple has none that is as long as the recording that people played")


def _names_film(case: Case, t) -> bool:
    movie, _ = film_name(t.title, t.album)
    return fold(movie) in {fold(f) for f in case.song.heard_films}


def _year(case: Case) -> Opinion:
    song, track = case.song, case.track
    # A first year only counts for the recording that stands here: "Zingaat" of 2016 is another one than that of 2018.
    first = [p.year for p in case.played if p.year and track and p.seconds and abs(p.seconds - track.seconds) <= NEAR]
    film = [y for _, name, y in case.films if fold(name) == fold(song.film)]
    if any(abs(y - song.year) <= YEARS for y in film):
        return _no("Wikidata has the film in this year")
    if not first:
        return _no("no open source has a year for this very recording")
    top = case.played[0]
    if first[0] == top.year and abs(top.year - song.year) <= YEARS:
        return _no("the recording that most people played has this year")
    year = min(first)
    if abs(year - song.year) <= YEARS:
        return _no("MusicBrainz has the same year")
    agree = [y for y in film if abs(y - year) <= YEARS]
    if agree:
        return Opinion(Word.LIKELY, "the song can be out a little before its film", year=agree[0])
    if track and abs(track.year - year) <= YEARS:
        return Opinion(Word.LIKELY, "Apple may have taken its year from the same place as MusicBrainz", year=year)
    if film:
        return _no("the sources name three different years")
    if song.year - year < FAR:
        return _no("only one source, and only two years apart")
    return Opinion(Word.MAYBE, "only one source names this year", year=year)


def _film(case: Case) -> Opinion:
    if not case.track:
        return _no("nothing to compare with")
    heard = {fold(f) for f in case.song.heard_films}
    if fold(case.song.film) in heard:
        return _no("listeners' files name this film too")
    return Opinion(Word.MAYBE, "a film can have two names")


def _double(case: Case) -> Opinion:
    a, b = case.track, case.other_track
    if not a or not b or not a.seconds or not b.seconds:
        return Opinion(Word.MAYBE, "the lengths are not known")
    if abs(a.seconds - b.seconds) > NEAR:
        return _no("one is longer than the other: two recordings")
    if case.other and case.song.film_sure and case.other.film_sure and fold(case.song.film) != fold(case.other.film):
        return Opinion(Word.MAYBE, "they stand with two different films")
    return Opinion(Word.LIKELY, "two recordings can be equally long")


_ONE_TONGUE = {"hi", "ur"}  # sung alike: only the script tells them apart
_OPEN = ("MusicBrainz", "Wikidata")


def _language(case: Case) -> Opinion:
    ours, said = case.song.language, [tuple(w.split(": ")) for w in case.finding.why]
    if any(code == ours for _, code in said):
        return _no("another source has our language: many films were made in several")
    others = {code for _, code in said}
    if len(others) > 1:
        return _no("the sources name different languages")
    code = others.pop()
    if {code, ours} == _ONE_TONGUE:
        return _no("Hindi and Urdu songs sound alike")
    who = {w for w, _ in said}
    if who & set(_OPEN) and len(who) > 1:
        return Opinion(Word.LIKELY, "a film can have songs in more than one language", language=code)
    if who == {"somebody"}:
        return Opinion(Word.MAYBE, "no open source names the language, so please listen", language=code)
    if who & {*_OPEN, "somebody"}:
        return Opinion(Word.MAYBE, "only one source names this language, and a film can have songs in more than one", language=code)
    return _no("only Apple's genre speaks against it")


def _cover(case: Case) -> Opinion:
    track, why = case.track, case.finding.why
    if not track:
        return _no("nothing to compare with")
    _, sure = film_name(track.title, track.album)
    said = "its title says that it is a later version" in why
    if not said and sure and "single" not in track.album.lower():
        return _no("it is from the soundtrack, which was only sold again later")
    if not said and any(p.year and abs(p.year - case.song.year) <= YEARS for p in case.played):
        return _no("MusicBrainz knows it from our year too")
    word = Word.LIKELY if len(why) > 1 else Word.MAYBE
    return Opinion(word, "an old recording can be sold again under a new name", year=track.year)


def _singer(case: Case) -> Opinion:
    """Two spellings, or two people? If one source names both beside each other, they may be two. Only the exact names
    count here: the search takes many spellings for one, so with its rule a source with one name would seem to have both."""
    credits = [p.names for p in case.played] + ([(case.track.credit,)] if case.track else [])
    for pair in case.finding.why:
        a, b = (n.casefold() for n in pair.split(" and ", 1))
        for names in credits:
            said = {one.casefold() for name in names for one in (name, *singers(name))}
            if a in said and b in said:
                return _no("one source names both of them for this song")
    return Opinion(Word.LIKELY, "two people can have nearly the same name")
