"""One file for each experiment, with one EXPERIMENT in it. It is found by itself, there is no list to add it to."""

from __future__ import annotations

import importlib
import pkgutil
from collections.abc import Callable
from dataclasses import dataclass, field

import numpy as np

from ..data import Listening
from ..looks import Permit


@dataclass(frozen=True)
class Known:
    """A number that a document has already. quote: the words in docs/RESULTS.md that say it."""

    path: str  # where it stands in the numbers of the experiment: "engine before the rule/right"
    value: float
    quote: str
    near: float = 0.2  # as in nextsong/report.py: other processors and small repairs of the data move a number a little


@dataclass
class Outcome:
    numbers: dict  # everything worth reading, in percent or points, two decimals
    leads: dict[str, np.ndarray]  # name -> one difference for each listener (0.01 = one point). The gates are made from these


@dataclass(frozen=True)
class Room:
    """What an experiment gets."""

    settings: dict
    log: Callable[[str], None]
    load: Callable[[], Listening]  # the data, without the check months unless this run may see them
    permit: Permit | None = None


@dataclass(frozen=True)
class Experiment:
    name: str
    family: str  # experiments that try to answer the same question. On the tuning months their ideas are counted together
    question: str
    data: str  # a name in data.json
    gate: tuple[str, ...]  # the leads that must pass
    run: Callable[[Room], Outcome]
    settings: dict = field(default_factory=dict)  # everything that was chosen. Another setting is another idea
    tried: int = 1  # variants that this run compares, or that were tried by hand to get here
    months: tuple[str, ...] = ("tune",)  # add "check" when the idea is finished
    least: float = 0.0  # points: a lead of the gate must also be at least as large as this
    repeats: str = ""  # a known result that this only makes again: no new idea
    known: tuple[Known, ...] = ()


def every() -> dict[str, Experiment]:
    found = {}
    for module in sorted(m.name for m in pkgutil.iter_modules(__path__)):
        e = importlib.import_module(f"{__name__}.{module}").EXPERIMENT
        if e.name != module:
            raise ValueError(f"experiments/{module}.py calls its experiment {e.name}")
        found[e.name] = e
    return found
