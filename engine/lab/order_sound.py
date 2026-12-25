"""Do real listeners go on to a song of a similar tempo, or of a key that fits? If not, sound has no place in order.py.

python -m lab.order_sound writes its part of docs/lab-sound.json. It uses the choices of order_learn.py from before May
2026, and of them only those where the sound of the playing song, of the song that came next and of another one that was
left is known. Years, language, film and singer are learned at the same time, so that they do not hide behind the tempo.
A price above 0 means that listeners go there less often. The ranges come from drawing listeners again and again. The same
is done with tempos and keys that were dealt out anew.
"""

from __future__ import annotations

import json

import numpy as np

from nextsong import language as lang
from nextsong import songs
from nextsong.evaluate import TUNE
from nextsong.films import film_groups
from nextsong.lines import json_lines
from nextsong.trial import groups

from .order import TABLES
from .order_data import OUT
from .order_exam import LEAST, MOST, PLAIN, facts_of
from .order_learn import choices, fit, visits
from .sound import RESULT, VALUES, by_recording, for_songs
from .sound_fetch import SOUND, recordings

MONTHS = 36
AGAIN = 200
ANSWERS = {"tempo": ("up to 4% apart", "4 to 10%", "10 to 20%", "more"), "key": ("same or near", "another")}


def known_choices(found: list[tuple[int, list[int]]], known: set[int]) -> tuple[np.ndarray, ...]:
    """The choices whose playing song, answer and at least one other song are known. Songs that are not known are taken out."""
    turn, a, b, yes = choices(found)
    ok = np.isin(a, list(known)) & np.isin(b, list(known))
    count = np.bincount(turn[ok], minlength=turn.max() + 1)
    right = np.bincount(turn[ok & yes], minlength=turn.max() + 1)
    ok &= (count >= 2)[turn] & (right == 1)[turn]
    who = np.repeat([w for w, v in found], [max(len(v) - 2, 0) for _, v in found])
    _, new = np.unique(turn[ok], return_inverse=True)
    return new, a[ok], b[ok], yes[ok], who[turn[ok]]


def prices(columns: np.ndarray, turn: np.ndarray, yes: np.ndarray, who: np.ndarray, again: int) -> np.ndarray:
    """[value, low, high] for each column."""
    first = fit(columns, turn, yes)
    order = np.argsort(who, kind="stable")
    people, start = np.unique(who[order], return_index=True)
    rows = np.split(order, start[1:])
    rng, drawn = np.random.default_rng(1), []
    for _ in range(again):
        some = [rows[i] for i in rng.integers(0, len(people), len(people))]
        at = np.concatenate(some)
        block = np.repeat(np.arange(len(some)), [len(x) for x in some])
        key = block * (turn.max() + 1) + turn[at]
        _, new = np.unique(key, return_inverse=True)
        sort = np.argsort(new, kind="stable")
        drawn.append(fit(columns[at[sort]], new[sort], yes[at[sort]]))
    low, high = np.quantile(drawn, (0.025, 0.975), axis=0)
    return -np.stack([first, high, low], axis=1)


def main(log=print) -> None:
    plays, facts = songs.read(OUT)
    rows = recordings()
    low = by_recording(json_lines(SOUND / "low.jsonl"), VALUES)
    tempo, key = for_songs(rows, low, "tempo"), for_songs(rows, low, "key")
    sound = {r: (tempo[r], int(key[r])) for r in tempo if r in key}
    talk = np.array([lang.CODES.index(f.get("sure_language", "")) for f in facts])
    film = film_groups(facts)
    ours = groups(int(plays.listener.max()) + 1) == 0  # never the final test group
    found = visits(plays.where(ours[plays.listener]), TUNE - MONTHS, TUNE, LEAST, MOST, 200)
    turn, a, b, yes, who = known_choices(found, set(sound))
    log(f"{turn.max() + 1:,} choices of {len(np.unique(who)):,} listeners")
    out: dict = {"choices": int(turn.max()) + 1, "listeners": len(np.unique(who))}
    at = sorted(sound)
    mixed = dict(zip(at, [sound[at[i]] for i in np.random.default_rng(6).permutation(len(at))], strict=True))
    names = [(q, k) for q in (*PLAIN, "tempo", "key") for k in range(1, TABLES[q])]
    for title, some in (("real", sound), ("dealt out anew", mixed)):
        asked = facts_of(facts, talk, film, some).questions(a, b, (*PLAIN, "tempo", "key"))
        columns = np.stack([asked[q] == k for q, k in names], axis=1).astype(np.float64)
        found_ = prices(columns, turn, yes, who, AGAIN)
        out[title] = {f"{q}: {ANSWERS[q][k]}": [round(float(x), 3) + 0.0 for x in p] for (q, k), p in zip(names, found_, strict=True) if q in ANSWERS and k < len(ANSWERS[q])}
        for name, p in out[title].items():
            log(f"  {title:16s} {name:24s} price {p[0]:+.3f} ({p[1]:+.3f} to {p[2]:+.3f})")
    body = json.loads(RESULT.read_text())
    RESULT.write_text(json.dumps(body | {"next_song": out}, indent=1) + "\n")


if __name__ == "__main__":
    main()
