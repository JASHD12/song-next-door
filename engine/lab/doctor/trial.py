"""The test: 60 songs with known errors and 60 right ones, before the corrections of 24 December. Rules only against rules
and sceptic, with ranges.

"blind" is the harder half that matters for the errors that are still there: Apple's words are made like ours, so only the
length can give a wrong recording away.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Collection
from dataclasses import replace
from math import comb, sqrt

from nextsong.corrections import Fix
from nextsong.wikidata import Released

from .facts import Known
from .finder import COVER, FILM, RECORDING, YEAR, YEARS, find
from .researcher import Case, Researcher
from .sceptic import Opinion, Word
from .split import Split, kind
from .work import run

ABOUT = (RECORDING, YEAR, FILM, COVER)  # what the known errors are about


def between(hits: int, of: int) -> list[float]:
    """Wilson's range that holds the true share in 95 of 100 tests."""
    if not of:
        return [0.0, 1.0]
    z, p = 1.959964, hits / of
    middle, wide = p + z * z / (2 * of), z * sqrt(p * (1 - p) / of + z * z / (4 * of * of))
    return [round(max(0.0, (middle - wide) / (1 + z * z / of)), 3), round(min(1.0, (middle + wide) / (1 + z * z / of)), 3)]


def by_chance(only_a: int, only_b: int) -> float:
    """McNemar's exact test: how often chance alone gives so different counts on the same songs."""
    n, k = only_a + only_b, min(only_a, only_b)
    return round(min(1.0, 2 * sum(comb(n, i) for i in range(k + 1)) / 2**n), 4) if n else 1.0


def share(found: Collection[int], of: Collection[int]) -> dict:
    hits = len(set(found) & set(of))
    return {"found": hits, "of": len(of), "range": between(hits, len(of))}


def right_answer(case: Case, opinion: Opinion, fix: Fix) -> bool:
    """Does the proposal say the same as the correction that a person made on 24 December?"""
    if kind(fix) == RECORDING:
        return opinion.number == fix.number
    return kind(fix) == YEAR and bool(opinion.year) and abs(opinion.year - fix.year) <= YEARS


def blind(known: Known, numbers: Collection[int]) -> Known:
    """The same songs, but Apple's title, singers and album say what ours say."""
    tracks = dict(known.tracks)
    for s in known.songs:
        if s.number in numbers and s.number in tracks:
            tracks[s.number] = replace(tracks[s.number], title=s.title, credit=", ".join(s.singers), album=s.film, year=s.year)
    return Known(known.songs, tracks, known.played, known.spoken, known.genres)


def part(known: Known, numbers: Collection[int], released: Released | None) -> list:
    return [f for f in find(known, released) if known.songs[f.row].number in numbers]


def numbers(done: list[tuple[Case, Opinion]]) -> set[int]:
    return {c.song.number for c, o in done if o.word in (Word.LIKELY, Word.MAYBE)}


def trial(researcher: Researcher, split: Split, fixes: list[Fix], blindly: Researcher, released: Released | None = None) -> dict:
    """researcher: with the list before the corrections. blindly: the same with `blind` facts of the wrong recordings."""
    wrong, by_old = split.recordings + split.facts, {f.old: f for f in fixes}
    findings = part(researcher.known, split.test, released)
    right = set(split.right)
    # A doubled singer or a language is no answer to a wrong recording. For the right songs every kind is an alarm.
    findings = [f for f in findings if f.kind in ABOUT or researcher.known.songs[f.row].number in right]
    alarms = {researcher.known.songs[f.row].number for f in findings}
    done = run(findings, researcher)
    left = numbers(done)
    likely = {c.song.number for c, o in done if o.word == Word.LIKELY}
    same = {c.song.number for c, o in done if o.word in (Word.LIKELY, Word.MAYBE) and c.song.number in by_old and right_answer(c, o, by_old[c.song.number])}

    def row(found: Collection[int]) -> dict:
        groups = {"wrong": wrong, "wrong recordings": split.recordings, "wrong years and films": split.facts}
        return {name: share(found, some) for name, some in groups.items()} | {"false alarms": share(found, split.right)}

    unseen = [f for f in part(blindly.known, split.recordings, released) if f.kind in ABOUT]
    lost = alarms - left
    known = {s.number for s in blindly.known.songs if s.number in split.recordings and any(p.seconds for p in blindly.known.heard(s))}
    return {
        "rules only": row(alarms),
        "rules and sceptic": row(left),
        "only what the sceptic calls likely": row(likely),
        "the proposal is the one of 24 December": share(same, wrong),
        "false alarms by kind": dict(Counter(c.finding.kind for c, o in done if c.song.number in right and o.word in (Word.LIKELY, Word.MAYBE))),
        "sceptic took away": {"wrong songs": len(lost & set(wrong)), "right songs": len(lost & right)},
        "by chance": {"found": by_chance(len(lost & set(wrong)), 0), "false alarms": by_chance(len(lost & right), 0)},
        "blind, wrong recordings": {
            "rules only": share({blindly.known.songs[f.row].number for f in unseen}, split.recordings),
            "rules and sceptic": share(numbers(run(unseen, blindly)), split.recordings),
            "length known at MusicBrainz": len(known),
        },
        "not researched, because a service did not answer": sum(o.word == Word.OPEN for _, o in done),
        "several agents with a model": "not tested: no model has been used",
    }
