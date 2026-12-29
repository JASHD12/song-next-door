"""Leads the cases through the four roles."""

from __future__ import annotations

from collections.abc import Iterable

from .facts import Known
from .finder import COVER, LANGUAGE, SINGER, Finding, same_recording
from .model import Ask, second_sceptic
from .researcher import Case, Researcher
from .sceptic import Opinion, judge, quick


def first_look(finding: Finding, known: Known) -> Case:
    """A case with only the facts that are there."""
    song = known.songs[finding.row]
    return Case(song, finding, known.tracks.get(song.number), [p for p in known.heard(song) if same_recording(song, p)])


def run(findings: Iterable[Finding], researcher: Researcher, ask: Ask | None = None) -> list[tuple[Case, Opinion]]:
    """Every finding with the sceptic's word about it, also the refuted ones. ask: a model that reads the open facts too."""
    known, out, todo = researcher.known, [], []
    for f in findings:
        case = first_look(f, known)
        # No question to a service helps with these three: all that is known lies here
        said = judge(case) if f.kind in (LANGUAGE, COVER, SINGER) else quick(case)
        if said:
            out.append((case, said))
        else:
            todo.append(f)
    researcher.prepare(todo)
    # Apple answers few searches in an hour. So the cases with the most against them come first, then the best known songs.
    todo.sort(key=lambda f: (-len(f.why), f.why == ("another length",), -known.songs[f.row].listeners))
    for f in todo:
        case = researcher.research(f)
        said = judge(case)
        out.append((case, second_sceptic(case, said, ask) if ask else said))
    return sorted(out, key=lambda x: (x[0].song.row, x[0].finding.kind))
