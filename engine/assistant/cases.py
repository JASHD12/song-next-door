"""Wishes made from data, to compare searches before people have written real ones. Templates and a fixed seed, no language model.

Three kinds, each in English, Hinglish and Hindi letters (names and titles stay in Latin letters):
  title   one song that somebody has in mind, half of the time with a slip of the finger. Right: that song.
  facts   "Tamil songs by X from the 2010s". Right: what the website's own facts say, so a filter must win here by construction.
  mood    "sad Punjabi songs". Nobody judged these. Instead: of the songs that people really play around the ten found ones,
          how many carry the mood? The mood of a found song itself never counts, nor do songs of its film or its singers.
          A found song in another language or decade counts as zero.

Half of the wishes are for choosing settings, the other half for the numbers that are published. A song, or a mood in one
language, is in one half only.

What this cannot show: how people really write, if a mood is right (a model named the moods, plays only confirm that such
songs belong together), and if somebody likes the songs. That needs the golden set and people.
"""

from __future__ import annotations

import random
import re
from collections import defaultdict
from collections.abc import Callable
from dataclasses import dataclass

from nextsong.examples import spoiled
from nextsong.incoming import Places
from nextsong.label import Tag
from nextsong.rank import Shop

from .wish import LANGUAGES

SEED = 20261225
TITLES, FACTS, MOODS = 200, 100, 100  # wishes of each kind in each half
LEAST = 8  # songs that a mood needs in one language
HALVES = ("tune", "check")
WAYS = ("en", "hinglish", "hi")
_NAMES = {code: words.split() for code, words in LANGUAGES.items()}
_HINDI = re.compile(r"[\u0900-\u097f]")

TITLE = {
    "en": ("{title}", "{title} by {singer}", "play {title} {singer}", "the song {title} from {film}"),
    "hinglish": ("{title} wala gaana", "{singer} ka {title}", "{film} ka gaana {title}"),
    "hi": ("{title} गाना", "{singer} का गाना {title}", "{film} का गाना {title}"),
}
FACT = {
    "en": ("{language} songs by {singer} from the {tens}s", "{singer} songs from {film}", "songs from the film {film}", "{language} songs by {singer}"),
    "hinglish": ("{singer} ke {language} gaane {short} ke dashak ke", "{film} ke gaane", "{singer} ke {language} gaane"),
    "hi": ("{singer} के {language} गाने {short} के दशक के", "{film} के गाने", "{singer} के {language} गाने"),
}
MOOD = {
    "en": ("{mood} {language} songs", "I want some {mood} {language} songs", "{mood} {language} songs from the {tens}s"),
    "hinglish": ("{mood} {language} gaane", "mujhe {mood} wale {language} gaane chahiye", "{short} ke dashak ke {mood} {language} gaane"),
    "hi": ("{mood} {language} गाने", "मुझे {mood} वाले {language} गाने चाहिए", "{short} के दशक के {mood} {language} गाने"),
}


@dataclass(frozen=True)
class Case:
    kind: str
    way: str
    half: str
    typed: str
    right: frozenset[int] = frozenset()
    mood: str = ""


def _language(code: str, way: str) -> str:
    fits = [w for w in _NAMES[code] if bool(_HINDI.search(w)) == (way == "hi")]
    return fits[0].capitalize() if way == "en" else fits[0]


def _half(*what) -> str:
    return random.Random(f"{SEED} {what}").choice(HALVES)


def _fill(templates: dict, way: str, rng: random.Random, facts: dict) -> str:
    fits = [t for t in templates[way] if all(facts.get(name) for name in re.findall(r"{(\w+)}", t))]
    return rng.choice(fits).format(**facts) if fits else ""


def _titles(shop: Shop, places: Places, rng: random.Random) -> list[Case]:
    """As many from each third of the list, so that well-known songs do not decide alone."""
    third, out = shop.shipped // 3, []
    left = dict.fromkeys(((h, k) for h in HALVES for k in range(3)), 0)
    rows = list(range(third * 3))
    rng.shuffle(rows)
    for row in rows:
        s, half, box = shop.songs[row], _half("title", row), row // third
        if not s.singers or left[half, box] >= (TITLES + 2 - box) // 3:
            continue
        way = WAYS[left[half, box] % 3]
        facts = {"title": s.title, "singer": places.singers[s.singers[0]], "film": places.films[s.film] if s.film >= 0 else ""}
        if rng.random() < 0.5:
            facts["title"] = spoiled(s.title, rng)
        typed = _fill(TITLE, way, rng, facts)
        right = frozenset(r for r in range(shop.shipped) if shop.base(r) == shop.base(row) and {*s.singers} & {*shop.songs[r].singers})
        left[half, box] += 1
        out.append(Case("title", way, half, typed, right))
    return out


def _facts(shop: Shop, places: Places, rng: random.Random) -> list[Case]:
    out, count, seen = [], dict.fromkeys(HALVES, 0), set()
    rows = list(range(shop.shipped))
    rng.shuffle(rows)
    for row in rows:
        s, half = shop.songs[row], _half("facts", row)
        if count[half] >= FACTS or not s.singers or s.language not in _NAMES:
            continue
        way = WAYS[count[half] % 3]
        tens = s.year // 10 * 10
        facts = {"singer": places.singers[s.singers[0]], "film": places.films[s.film] if s.film >= 0 else ""}
        facts |= {"language": _language(s.language, way), "tens": tens or "", "short": (tens % 100 if 1930 <= tens < 2000 else tens) or ""}
        template = rng.choice([t for t in FACT[way] if all(facts.get(n) for n in re.findall(r"{(\w+)}", t))])
        typed = template.format(**facts)
        if typed in seen:
            continue
        seen.add(typed)
        fits: list[Callable] = []
        if "{singer}" in template:
            fits.append(lambda o, s=s: s.singers[0] in o.singers)
        if "{film}" in template:
            fits.append(lambda o, s=s: o.film == s.film)
        if "{language}" in template:
            fits.append(lambda o, s=s: o.language == s.language)
        if "{tens}" in template or "{short}" in template:
            fits.append(lambda o, tens=tens: o.year // 10 * 10 == tens)
        right = frozenset(r for r in range(shop.shipped) if all(f(shop.songs[r]) for f in fits))
        if len(right) >= 3:
            count[half] += 1
            out.append(Case("facts", way, half, typed, right))
    return out


def _moods(shop: Shop, moods: dict[int, list[str]], tags: list[Tag], rng: random.Random) -> list[Case]:
    boxes: dict[tuple, list[int]] = defaultdict(list)
    for row, some in sorted(moods.items()):
        s = shop.songs[row]
        for t in some:
            if s.language in _NAMES:
                boxes[t, s.language, 0].append(row)
                if s.year:
                    boxes[t, s.language, s.year // 10 * 10].append(row)
    words = {t.name: {"en": t.english, "hinglish": t.hinglish, "hi": t.hindi} for t in tags}
    all_boxes = [(b, way) for b, rows in sorted(boxes.items()) if len(rows) >= LEAST for way in WAYS]
    rng.shuffle(all_boxes)
    out, count = [], dict.fromkeys(HALVES, 0)
    for (mood, code, tens), way in all_boxes:
        half = _half("mood", mood, code)
        if count[half] >= MOODS or mood not in words:
            continue
        count[half] += 1
        facts = {"mood": rng.choice(words[mood][way]), "language": _language(code, way), "tens": tens, "short": tens % 100 if tens < 2000 else tens}
        fits = [t for t in MOOD[way] if ("{tens}" in t or "{short}" in t) == bool(tens)]
        out.append(Case("mood", way, half, rng.choice(fits).format(**facts), _in_box(shop, code, tens), mood))
    return out


def _in_box(shop: Shop, code: str, tens: int) -> frozenset[int]:
    return frozenset(r for r in range(shop.shipped) if shop.songs[r].language == code and (not tens or shop.songs[r].year // 10 * 10 == tens))


def cases(shop: Shop, places: Places, moods: dict[int, list[str]], tags: list[Tag]) -> list[Case]:
    rng = random.Random(SEED)
    return [*_titles(shop, places, rng), *_facts(shop, places, rng), *_moods(shop, moods, tags, rng)]
