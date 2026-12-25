"""Which sound facts of AcousticBrainz can be used for our songs? Needs lab.sound_fetch first.

python -m lab.sound writes docs/lab-sound.json: how many songs have any, and three tests for each value.

1. The same song twice. Two recording numbers of one song (another album, another file) should give the same value.
2. Played together, as in assistant/moods.py. Around a song with much of something, are more of the songs that people play
   like that than around a look-alike? Same film or singer does not count. "Much" and "little" mean the upper and lower
   third among songs of the same language and decade, because old recordings are quieter and languages differ in style.
3. For the ready-made moods: do they agree with the moods that two language models gave (moods.json)? Measured as the chance
   that a song with the mood gets a higher value than a song with other moods. 50% is a coin.

The rules were written before the first run, and stand in RULES. A value that fails is not used.
"""

from __future__ import annotations

import json
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import asdict

import numpy as np
from scipy.stats import rankdata

from assistant.moods import Neighbours
from nextsong.lines import json_lines
from nextsong.rank import Shop

from .order import keys_fit, tempo_apart
from .sound_fetch import CLASSES, FACTS, HOME, SOUND, recordings

RESULT = HOME / "lab-sound" / "docs" / "lab-sound.json"
MOODS = HOME / "lab-sound" / "ask" / "30afcf84fc" / "moods.json"
RULES = {
    "enough_songs": 40,  # percent of our songs. With fewer the facts are for those songs only, or dropped
    "same_tempo": 80,  # percent of song pairs within 4 percent, for "slow" and "fast". With double and half: enough for steps between songs
    "same_key": 70,  # percent of pairs with the very same key
    "same_value": 0.5,  # the lower end of the range of the rank correlation between two recordings
    "together": 1.0,  # the lower end of "times more often" for the upper and for the lower third
    "same_mood": 0.6,  # the lower end of the range of the agreement with our own moods
}
VALUES = ("tempo", "onset_rate", "replay_gain", "average_loudness", "dynamic_complexity", "danceability")
OURS = {"mood_sad": ("sad", "heartbreak"), "mood_happy": ("happy",), "mood_party": ("party",), "mood_relaxed": ("calm",), "danceability": ("party",)}
KEYS = {k: i for i, k in enumerate(("C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"))} | {"D#": 3, "G#": 8, "A#": 10}
AGAIN = 2000


def key_of(x: dict) -> int:
    k = KEYS.get(x.get("key_key", ""), -1)
    return k if k < 0 or x.get("key_scale") == "major" else k + 12


def by_recording(files: list[dict], names: tuple[str, ...]) -> dict[str, dict[str, float]]:
    """The middle value of all files of each recording. The key is the one that most files name."""
    some: dict[str, list[dict]] = defaultdict(list)
    for x in files:
        some[x["id"]].append(x | ({"tempo": x["bpm"], "key": key_of(x)} if "bpm" in x else {}))
    out = {}
    for i, xs in some.items():
        values = {n: float(np.median(v)) for n in names if (v := [x[n] for x in xs if isinstance(x.get(n), float | int)])}
        keys = Counter(x["key"] for x in xs if x.get("key", -1) >= 0)
        if keys:
            values["key"] = keys.most_common(1)[0][0]
        if values:
            out[i] = values
    return out


def coverage(songs: list[dict], there: set[str]) -> dict[str, list[int]]:
    """language -> [songs, with a recording number, with sound facts]"""
    out: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0])
    for f in songs:
        name = "International" if f.get("foreign") else f.get("language", "Language not in the open facts")
        for k in (name, "All"):
            out[k][0] += 1
            out[k][1] += bool(f["mbids"])
            out[k][2] += any(m in there for m in f["mbids"])
    return dict(sorted(out.items(), key=lambda x: (x[0] != "All", -x[1][0])))


def spread(values: np.ndarray, of: Callable[[np.ndarray], float]) -> list[float]:
    """[value, low, high] when the rows are drawn again and again."""
    rng = np.random.default_rng(1)
    drawn = [of(values[rng.integers(0, len(values), len(values))]) for _ in range(AGAIN)]
    return [round(float(x), 3) for x in (of(values), *np.nanquantile(drawn, (0.025, 0.975)))]


def alike(rows: np.ndarray) -> float:
    """Rank correlation of two columns, each pair in both directions, because neither recording is the first one."""
    a, b = np.r_[rows[:, 0], rows[:, 1]], np.r_[rows[:, 1], rows[:, 0]]
    return float(np.corrcoef(rankdata(a), rankdata(b))[0, 1])


def twice(songs: list[dict], values: dict[str, dict[str, float]], name: str) -> np.ndarray:
    """The two best-known recordings of each song that both have the value."""
    out = []
    for f in songs:
        found = [values[m][name] for m in f["mbids"] if name in values.get(m, {})][:2]
        if len(found) == 2:
            out.append(found)
    return np.array(out, float)


def same_song(songs: list[dict], values: dict[str, dict[str, float]], names: tuple[str, ...]) -> dict[str, dict]:
    out: dict[str, dict] = {}
    luck = np.random.default_rng(4)
    for name in names:
        rows = twice(songs, values, name)
        if len(rows) < 20:
            continue
        one: dict = {"songs": len(rows), "alike": spread(rows, alike)}
        if name == "tempo":
            for what, r in (("", rows), ("_by_luck", np.stack([rows[:, 0], luck.permutation(rows[:, 1])], axis=1))):
                off = 100 * np.abs(np.log(r[:, 0] / r[:, 1]))
                one["same" + what] = spread(np.where(off < 4, 100.0, 0), np.mean)
                one["same_or_double" + what] = spread(np.where(tempo_apart(r[:, 0], r[:, 1]) < 4, 100.0, 0), np.mean)
        out[name] = one
    rows = twice(songs, values, "key").astype(int)
    if len(rows) >= 20:
        mixed = np.stack([rows[:, 0], luck.permutation(rows[:, 1])], axis=1)
        out["key"] = {"songs": len(rows)}
        for what, r in (("", rows), ("_by_luck", mixed)):
            out["key"]["same" + what] = spread(np.where(r[:, 0] == r[:, 1], 100.0, 0), np.mean)
            out["key"]["same_or_near" + what] = spread(np.array([100.0 * (keys_fit(int(a), int(b)) == 0) for a, b in r]), np.mean)
    return out


def thirds(shop: Shop, value: dict[int, float]) -> tuple[set[int], set[int]]:
    """(rows with much, rows with little), among songs of the same language and decade."""
    boxes: dict[tuple, list[int]] = defaultdict(list)
    for r in sorted(value):
        boxes[shop.songs[r].language, shop.songs[r].year // 10].append(r)
    much, little = set(), set()
    for rows in boxes.values():
        if len(rows) >= 6:
            rows.sort(key=lambda r: (value[r], r))
            n = len(rows) // 3
            little |= set(rows[:n])
            much |= set(rows[-n:])
    return much, little


def together(shop: Shop, value: dict[int, float]) -> dict[str, dict]:
    around = Neighbours(shop, set(value))
    return {k: asdict(around.judge(rows)) for k, rows in zip(("much", "little"), thirds(shop, value), strict=True)}


def by_luck(shop: Shop, value: dict[int, float], times: int = 20) -> list[int]:
    """[how many invented values pass test 2, how many there were]: the values are dealt out anew."""
    rng, rows = np.random.default_rng(2), sorted(value)
    passed = 0
    for _ in range(times):
        fake = dict(zip(rows, rng.permutation([value[r] for r in rows]).tolist(), strict=True))
        passed += all(v["low"] > RULES["together"] for v in together(shop, fake).values())
    return [passed, times]


def higher(rows: np.ndarray) -> float:
    """rows: (value, has the mood). The chance that a song with the mood has the higher value, in ties a half."""
    yes = rows[:, 1] > 0
    n, m = yes.sum(), (~yes).sum()
    if not n or not m:
        return np.nan
    return float((rankdata(rows[:, 0])[yes].sum() - n * (n + 1) / 2) / (n * m))


def with_moods(value: dict[int, float], moods: dict[int, set[str]], ours: tuple[str, ...]) -> dict:
    rows = np.array([(v, bool(moods[r] & set(ours))) for r, v in sorted(value.items()) if moods.get(r)], float)
    return {"songs": len(rows), "with_the_mood": int(rows[:, 1].sum()), "agrees": spread(rows, higher)}


def for_songs(songs: list[dict], values: dict[str, dict[str, float]], name: str) -> dict[int, float]:
    """row -> the middle value of its recordings. The key comes from the best-known recording."""
    out = {}
    for f in songs:
        found = [values[m][name] for m in f["mbids"] if name in values.get(m, {})]
        if found:
            out[f["row"]] = found[0] if name == "key" else float(np.median(found))
    return out


def main(log=print) -> dict:
    from studies import website

    songs = recordings()
    counts = {x["id"]: x["count"] for x in json_lines(SOUND / "counts.jsonl")}
    there = {i for i, n in counts.items() if n}
    capped = {f["row"]: f.get("mbids", []) for f in json_lines(FACTS)}
    table = coverage(songs, there)
    five = sum(any(m in there for m in capped[f["row"]]) for f in songs)
    out: dict = {"rules": RULES, "coverage": table, "songs_with_facts_by_the_first_five_numbers": five, "recordings_there": len(there), "recordings_asked": len(counts)}
    for k, (n, m, x) in table.items():
        log(f"{k:32s} {n:6,} songs {m:6,} with a number {x:5,} with sound facts {100 * x / n:5.1f}%")
    shop, _ = website()
    low = by_recording(json_lines(SOUND / "low.jsonl"), VALUES)
    out["same_song"], out["together"] = same_song(songs, low, VALUES), {}
    values = {name: for_songs(songs, low, name) for name in VALUES}
    for name, value in values.items():
        out["together"][name] = {"songs": len(value)} | together(shop, value)
    out["together_by_luck"] = by_luck(shop, values["tempo"])
    high = by_recording(json_lines(SOUND / "high.jsonl"), tuple(CLASSES))
    body = json.loads(MOODS.read_text())
    moods = {r: {body["tags"][t] for t in some} for r, some in enumerate(body["songs"]) if some}
    out["moods"] = {}
    same = same_song(songs, high, tuple(CLASSES))
    for name in CLASSES:
        value = for_songs(songs, high, name)
        one = {"songs": len(value), "same_song": same.get(name), "together": together(shop, value)}
        out["moods"][name] = one | ({"ours": with_moods(value, moods, OURS[name])} if name in OURS else {})
    # Can a measured value stand for "slow" or "lively"? The same question to our own moods.
    out["values_and_moods"] = {name: {m: with_moods(values[name], moods, (m,)) for m in ("party", "calm", "sad")} for name in VALUES}
    RESULT.write_text(json.dumps(out, indent=1) + "\n")
    for part in ("same_song", "together", "together_by_luck", "moods", "values_and_moods"):
        log(f"\n{part}")
        for k, v in out[part].items() if isinstance(out[part], dict) else [("", out[part])]:
            log(f"  {k:20s} {json.dumps(v)}")
    return out


if __name__ == "__main__":
    main()
