"""Tries settings on strangers in May to July 2026. The final test group and the months from August on are never touched here.

python -m nextsong tune
"""

from __future__ import annotations

import time
from dataclasses import replace
from multiprocessing import get_context

from . import choose, evaluate
from .engine import Clues
from .score import Plays, Settings
from .trial import Guesses, Result

_DATA: tuple[Plays, list[dict], dict | None] | None = None


def _turn(job: tuple[evaluate.Split, Settings, list[tuple[str, Clues, float]], bool]) -> tuple[Guesses, list[Result]]:
    split, s, clues, with_rivals = job
    plays, facts, sure = _DATA
    lesson = evaluate.Lesson(plays, facts, choose.known(), split, s, sure)
    g = lesson.exam(plays, most=40)
    out = evaluate.rivals(lesson, g) if with_rivals else []
    engine = lesson.engine()
    for name, c, fade in clues:
        out.append(evaluate.from_engine(name, engine, g, replace(s, fade=fade), c))
    return g, out


def run(plays: Plays, facts: list[dict], tries: list[tuple[Settings, list[tuple[str, Clues, float]]]], sure=None, rivals=False, cores=4, log=print):
    """Every try on all five turns. Returns the guesses and one Result per name."""
    global _DATA
    _DATA = (plays, facts, sure)
    splits = evaluate.tuning_splits(int(plays.listener.max()) + 1)
    jobs = [(split, s, clues, rivals and i == 0) for i, (s, clues) in enumerate(tries) for split in splits]
    begun = time.time()
    with get_context("fork").Pool(cores) as team:
        parts = team.map(_turn, jobs, chunksize=1)
    results: list[Result] = []
    guesses = None
    for i in range(len(tries)):
        guesses, some = evaluate.together(parts[i * len(splits) : (i + 1) * len(splits)])
        results += some
    log(f"{len(jobs)} turns in {time.time() - begun:.0f} seconds")
    return guesses, results
