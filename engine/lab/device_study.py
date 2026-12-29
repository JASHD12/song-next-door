"""What experiments/device.py and federated.py share: who teaches, who is asked, and the comparison with today's picks."""

from __future__ import annotations

from dataclasses import dataclass
from functools import cached_property

import numpy as np

from nextsong.trial import per_listener, spread

from . import device_data, device_model
from .device_data import Everything, Moments, Traits
from .device_model import Plays


def packed(m: Moments, t: Traits) -> dict[int, Plays]:
    return {int(who): device_model.pack(m.where(m.listener == who), t) for who in np.unique(m.listener)}


@dataclass
class Turn:
    """One group of strangers. inner: the settings were chosen with this: learn from the early months, ask about the late ones."""

    all_: Everything
    k: int
    leave: tuple[str, ...] = ()
    inner: bool = False
    foreign: bool | None = None  # only moments after an international song, or only the others

    def of(self, group: int, other: int) -> Moments:
        """The learning moments of a group, by an engine that knew neither this group nor the other one."""
        m = self.all_.pairs[min(group, other), max(group, other)]
        return self._side(m.where(self.all_.fold[m.listener] == group))

    def _side(self, m: Moments) -> Moments:
        return m if self.foreign is None else m.where(m.foreign == self.foreign)

    def _traits(self, now: np.ndarray) -> Traits:
        return device_data.traits(self.all_.facts, now, self.all_.turns[self.k].reach_before, device_data.sound_values(), self.leave)

    @cached_property
    def traits(self) -> Traits:
        return self._traits(self.all_.turns[self.k].reach_before)

    @cached_property
    def start(self) -> np.ndarray:
        return device_model.start_of(self.traits)

    def early(self, m: Moments) -> Moments:
        return m.where(~m.late) if self.inner else m

    @cached_property
    def learners(self) -> list[Plays]:
        """In an order by chance, so that the first hundred are any hundred."""
        found = [x for g in range(5) if g != self.k for x in packed(self.early(self.of(g, self.k)), self.traits).values()]
        return [found[i] for i in np.random.default_rng(self.k).permutation(len(found))]

    @cached_property
    def own(self) -> dict[int, Plays]:
        return packed(self.early(self.of(self.k, (self.k + 1) % 5)), self.traits)

    @cached_property
    def test(self) -> Moments:
        if not self.inner:
            return self._side(self.all_.turns[self.k].strangers)
        m = self.of(self.k, (self.k + 1) % 5)
        return m.where(m.late)

    @cached_property
    def test_traits(self) -> Traits:
        return self.traits if self.inner else self._traits(self.all_.turns[self.k].reach)

    def right(self, shared: np.ndarray, ridge: float | None = None) -> np.ndarray:
        """Which moments are right with the shared numbers, or after each device went on from them with its own plays."""
        w, page = shared, self.all_.turns[self.k].page
        if ridge is not None:
            who, at = np.unique(self.test.listener, return_inverse=True)
            w = np.stack([device_model.learn([self.own[x]], shared, ridge) if x in self.own else shared for x in who.tolist()])[at]
        return device_model.right(self.test, page, self.test_traits, w)


FEW = 20  # fewer listeners say nothing, as in gates.ranges


@dataclass
class Sheet:
    """All turns together: for each way which moments were right."""

    moments: Moments
    right: dict[str, np.ndarray]
    taught: np.ndarray | None = None  # for each moment: had this person's device anything to learn from

    def parts(self) -> dict[str, np.ndarray]:
        out = self._parts()
        if self.taught is not None:
            out |= {f"{name}: with earlier plays": keep & self.taught for name, keep in out.items()}
        return out

    def _parts(self) -> dict[str, np.ndarray]:
        m = self.moments
        return {
            "Indian": ~m.foreign,
            "Indian: album changes": ~m.foreign & ~m.same_film,
            "Indian: never played before": ~m.foreign & ~m.known,
            "Indian: played before": ~m.foreign & m.known,
            "international": m.foreign,
            "international: album changes": m.foreign & ~m.same_film,
        }

    def lead(self, way: str, against: str, part: str) -> np.ndarray:
        return per_listener(self.right[way].astype(float) - self.right[against], self.moments, self.parts()[part])[1]

    def leads(self, part: str, against: str) -> dict[str, np.ndarray]:
        """Of every way, for the ranges in the result file. Nothing if there are too few listeners."""
        found = {f"{part}: {w} over {against}": self.lead(w, against, part) for w in self.right if w != against}
        return {k: v for k, v in found.items() if len(v) >= FEW}

    def numbers(self, against: str, parts: list[str] | None = None) -> dict:
        out: dict = {}
        for part in parts or self.parts():
            keep = self.parts()[part]
            one = {"moments": int(keep.sum()), "listeners": len(per_listener(np.zeros(len(keep)), self.moments, keep)[0])}
            if one["listeners"] < FEW:
                out[part] = one
                continue
            for way, value in self.right.items():
                one[way] = {"right": round(100 * float(per_listener(value.astype(float), self.moments, keep)[1].mean()), 2)}
                if way != against:
                    one[way] |= dict(zip(("lead", "low", "high"), (round(100 * x, 2) + 0.0 for x in spread(self.lead(way, against, part))), strict=True))
            out[part] = one
        return out


def sheet(turns: list[Turn], ways: list[dict[str, np.ndarray]]) -> Sheet:
    return Sheet(device_data.together([t.test for t in turns]), {name: np.concatenate([w[name] for w in ways]) for name in ways[0]})
