"""The finder: plain rules that name every song somebody should look at. It would rather name one too many: the sceptic comes next.

Rules on words are those of `check-apple`. New is the comparison with the recordings that listeners really played: a lofi
version with the same title and singer has another length than the song in MusicBrainz.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from difflib import SequenceMatcher
from pathlib import Path

from nextsong import check
from nextsong.apple import _LATER_ALBUM, later
from nextsong.corrections import OWN
from nextsong.search import bones, fold
from nextsong.titles import plain, split_title
from nextsong.wikidata import Released

from .facts import Known, Played, Song, Track, shared

RECORDING, YEAR, FILM, DOUBLE, LANGUAGE, SINGER, COVER = "recording", "year", "film", "double", "language", "singer", "cover"
LATER = 5  # years between a song and its cover
NEAR = 4.0  # seconds: two files of the same recording differ so much
FAR, PART = 15.0, 0.07  # another recording: more seconds than this, and more than this part of the length
TINY = 60  # seconds: a clip or a teaser, no song
YEARS = 1  # a film's songs come out up to a year before the film
_ALBUM = re.compile(r"\blo-?\s?fi\b|\bslowed\b|\breverb\b|\btrending version\b|\bcovers?\b|\btribute\b|\bmood shift\b|\bunplugged\b|\blive\b|\bremix(?:es)?\b")


@dataclass(frozen=True)
class Finding:
    """One suspicion. `why` names the rules that spoke, `other` the row of the second song of a double entry."""

    row: int
    kind: str
    why: tuple[str, ...]
    other: int = -1


_NUMBER = re.compile(r"\b\d+\b")


def more(theirs: str, ours: str) -> bool:
    """Words in brackets or behind a dash that the other title does not have: "Yaaro (Friendship)" is not "Yaaro (Love)"."""
    tails = [set(_NUMBER.findall(t[len(split_title(t)[0]) :])) for t in (theirs, ours)]
    return check._more(theirs, ours) or (all(tails) and tails[0] != tails[1])


def same_recording(song: Song, played: Played) -> bool:
    """Does MusicBrainz' title name our song, and not a version of it?"""
    (a, v), (b, w) = split_title(song.title), split_title(played.title)
    ours = " ".join([song.title, song.film, *song.heard_films, *song.singers, played.album])
    return fold(a) == fold(b) and v == w and later(song.title) == later(played.title) and not more(played.title, ours) and not more(song.title, f"{played.title} {played.album}")


def lengths(song: Song, known: Known) -> list[Played]:
    """The recordings of our song, the most played first, whose length MusicBrainz knows."""
    return [p for p in known.heard(song) if p.seconds and same_recording(song, p)]


def apart(a: float, b: float) -> bool:
    return abs(a - b) > max(FAR, PART * max(a, b))


def album_says(song: Song, track: Track) -> bool:
    """The album is one of remixes or covers, and neither our title nor our film says so."""
    ours = plain(" ".join([song.title, song.film, *song.heard_films]))
    found = [m.group() for rule in (_ALBUM, _LATER_ALBUM) for m in rule.finditer(plain(f"{track.album} {track.credit}"))]
    return bool(found) and not split_title(song.title)[1] and not any(w in ours for w in found)


def recording(song: Song, known: Known) -> list[str]:
    """What speaks against Apple's record of this number."""
    if song.number in OWN:
        return []
    track = known.tracks.get(song.number)
    if not track:
        return ["Apple does not have it"]
    said = check.doubt(song.title, song.film if song.film_sure else "", list(song.singers), song.year, track.record)
    out = [w for w in said if w in ("another title", "another version", "more in Apple's title", "no singer in common")]
    if album_says(song, track):
        out.append("an album of versions")
    real = [p.seconds for p in lengths(song, known)]
    if track.seconds and real and apart(track.seconds, real[0]):
        out.append("another length" if all(apart(track.seconds, s) for s in real) else "not the recording that most people played")
    if 0 < track.seconds < TINY and not any(abs(track.seconds - s) <= NEAR for s in real):
        out.append("a very short clip")
    return out


def year(song: Song, known: Known, released: Released | None) -> list[str]:
    """The year is wrong if two sources agree on another one: MusicBrainz' first release, the film at Wikidata, Apple."""
    if not song.year:
        return []
    out, right = [], proposed_year(song, known, released)
    if right:
        out.append("two sources name another year")
    first = [p.year for p in known.heard(song) if p.year and same_recording(song, p)]
    if first and min(first) < song.year - YEARS:
        out.append("it was out before this year")
    return out


def proposed_year(song: Song, known: Known, released: Released | None) -> int:
    """The year that two sources share, if it is not ours. 0: no such year."""
    said = year_sources(song, known, released)
    votes = [v for who, v in said if who != "Apple" or abs(v - song.year) > YEARS]  # our year mostly comes from Apple: no second witness for it
    if not votes or any(abs(v - song.year) <= YEARS for v in votes):
        return 0
    good = [a for i, a in enumerate(votes) if any(abs(a - b) <= YEARS for j, b in enumerate(votes) if i != j)]
    return good[0] if good else 0


def year_sources(song: Song, known: Known, released: Released | None) -> list[tuple[str, int]]:
    """(who says it, year), the most trusted first."""
    out = []
    first = min((p.year for p in known.heard(song) if p.year and same_recording(song, p)), default=0)
    if released and song.film_sure and song.film:
        film = released.year(song.film, first or song.year)
        out += [("Wikidata", film)] if film else []
    out += [("MusicBrainz", first)] if first else []
    track = known.tracks.get(song.number)
    return out + ([("Apple", track.year)] if track and track.year else [])


def film(song: Song, known: Known) -> list[str]:
    track = known.tracks.get(song.number)
    if not track or not song.film_sure:
        return []
    said = check.doubt(song.title, song.film, list(song.singers), 0, track.record)
    if "another film" not in said:
        return []
    heard = {fold(f) for f in song.heard_films}
    return ["another film"] + ([] if fold(song.film) in heard else ["listeners' files do not name this film"])


def doubles(known: Known) -> list[Finding]:
    """The same song in two rows: one title, also in another spelling, a shared singer, and no word that tells them apart."""
    groups: dict[tuple[str, str], list[Song]] = defaultdict(list)
    for song in known.songs:
        base, version = split_title(song.title)
        groups[bones(fold(base)), version].append(song)
    out = []
    for some in groups.values():
        for i, b in enumerate(some):
            for a in some[:i]:
                if later(a.title) != later(b.title) or not shared(a.singers, b.singers):
                    continue
                s, t = known.tracks.get(a.number), known.tracks.get(b.number)
                length = bool(s and t and s.seconds and abs(s.seconds - t.seconds) <= 1)
                film, played = bool(a.film and fold(a.film) == fold(b.film)), bool(set(a.heard) & set(b.heard))
                same = fold(split_title(a.title)[0]) == fold(split_title(b.title)[0])
                if played or (length and (same or film)) or (same and film):
                    why = [w for w, yes in (("the same length", length), ("the same film or album", film), ("the same recording was played", played)) if yes]
                    out.append(Finding(b.row, DOUBLE, tuple(why), a.row))
    return out


def beginnings(known: Known) -> list[Finding]:
    """ "Lag Ja Gale Se" and "Lag Ja Gale Se Phir": one name goes on where the other ends, and all else is the same."""
    films: dict[str, list[Song]] = defaultdict(list)
    for song in known.songs:
        if song.film:
            films[fold(song.film)].append(song)
    out = []
    for some in films.values():
        for i, b in enumerate(some):
            for a in some[:i]:
                x, y = (fold(split_title(song.title)[0]) for song in (a, b))
                s, t = known.tracks.get(a.number), known.tracks.get(b.number)
                if x == y or min(len(x), len(y)) < 8 or not (x.startswith(y) or y.startswith(x)) or not s or not t or not s.seconds:
                    continue
                if abs(s.seconds - t.seconds) <= 1 and shared(a.singers, b.singers) and split_title(a.title)[1] == split_title(b.title)[1]:
                    out.append(Finding(b.row, DOUBLE, ("the same length", "the same film or album"), a.row))
    return out


def language_sources(song: Song, known: Known, usual: dict[str, Counter]) -> list[tuple[str, str]]:
    """(who says it, language). The other songs of the lead singer count if nearly all are in one language."""
    out = [(who, code) for code, who in [known.spoken.get(song.row, ("", ""))] if code]
    if song.number in known.genres:
        out.append(("Apple", known.genres[song.number]))
    for name in song.singers[:1]:
        others = usual[name] - Counter([song.language])
        top = others.most_common(1)
        if top and sum(others.values()) >= 5 and top[0][1] >= 0.85 * sum(others.values()):
            out.append(("the singer's other songs", top[0][0]))
    return out


def habits(known: Known) -> dict[str, Counter]:
    usual: dict[str, Counter] = defaultdict(Counter)
    for s in known.songs:
        for name in s.singers:
            usual[name][s.language] += 1
    return usual


def languages(known: Known) -> list[Finding]:
    """Somebody with a source of their own names another language than we do."""
    usual, out, told = habits(known), [], claims()
    for s in known.songs:
        if s.language in ("", "wo", "en", "cl"):
            continue
        said = language_sources(s, known, usual)
        if s.number in told and told[s.number][0] != s.language:
            said.append(("somebody", told[s.number][0]))
        if any(code != s.language for who, code in said if who != "the singer's other songs"):
            out.append(Finding(s.row, LANGUAGE, tuple(f"{who}: {code}" for who, code in said)))
    return out


CLAIMS = Path(__file__).with_name("claims.tsv")


def claims(file: Path = CLAIMS) -> dict[int, tuple[str, str]]:
    """What people told us: number -> (language, why)."""
    rows = (r.split("\t") for r in file.read_text(encoding="utf8").splitlines() if r and not r.startswith("#"))
    return {int(number): (code, why) for number, code, why in rows}


def twins(song: Song) -> list[tuple[str, str]]:
    """One person twice in the credit of one song: "Sapna Awasti, Sapna Awasthi". The second is the one to take out."""
    out = []
    for i, b in enumerate(song.singers):
        for a in song.singers[:i]:
            x, y = fold(a), fold(b)
            if min(len(x), len(y)) >= 6 and (bones(x) == bones(y) and SequenceMatcher(None, x, y).ratio() >= 0.85):
                out.append((a, b))
    return out


def covers(song: Song, known: Known) -> list[str]:
    """A new recording of an old song that stands with the year of the old one: a remix by Sanam cannot be from 1964."""
    track = known.tracks.get(song.number)
    if not track or not song.year or song.language == "wo" or track.year < song.year + LATER:
        return []
    said = bool(split_title(song.title)[1] or later(song.title)) and bool(split_title(track.title)[1] or later(track.title))
    mine = [p.year for p in known.heard(song) if p.year and p.seconds and abs(p.seconds - track.seconds) <= NEAR]
    out = ["its title says that it is a later version"] if said else []
    if mine and min(mine) >= song.year + LATER and abs(min(mine) - track.year) <= YEARS and (said or not split_title(song.title)[1]):
        out.append("two sources name a later year")
    return out


def find(known: Known, released: Released | None = None) -> list[Finding]:
    out = []
    for song in known.songs:
        for kind, why in (
            (RECORDING, recording(song, known)),
            (YEAR, year(song, known, released)),
            (FILM, film(song, known)),
            (COVER, covers(song, known)),
            (SINGER, [f"{a} and {b}" for a, b in twins(song)]),
        ):
            if why:
                out.append(Finding(song.row, kind, tuple(why)))
    return sorted(out + doubles(known) + beginnings(known) + languages(known), key=lambda f: (f.row, f.kind))
