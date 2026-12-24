"""Finds each song's Apple number through Apple's free search service. No clip, cover or their address is kept.

Apple allows about 20 calls a minute and answers 403 when it wants a pause.
https://performance-partners.apple.com/search-api
"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from collections.abc import Iterable
from pathlib import Path

from .lines import json_lines
from .search import bones, fold, pairs_of
from .source import AGENT
from .titles import film_name, plain, roles, singers, split_title
from .wikidata import Released

PAUSE = 4.0  # seconds between the starts of two calls
GENRES = {
    "bollywood": "hi", "hindi": "hi", "indian pop": "hi", "tamil": "ta", "telugu": "te", "malayalam": "ml", "kannada": "kn",
    "bengali": "bn", "marathi": "mr", "punjabi": "pa", "punjabi pop": "pa", "gujarati": "gu", "urdu": "ur", "haryanvi": "hr",
    "bhojpuri": "bh", "odia": "or", "assamese": "as", "rajasthani": "ra", "indian classical": "cl", "carnatic classical": "cl",
    "hindustani classical": "cl",
}  # fmt: skip
# Genres that really name a language. "Indian Pop" holds songs in many languages.
CERTAIN = {k: v for k, v in GENRES.items() if k not in ("indian pop", "hindi")}
_WEAK = ("best of", "hits", "jukebox", "collection", "top ", "playlist", "love songs", "karaoke", "essential", "evergreen", "golden")


class Apple:
    """One call at a time, never faster than the pause, with a long wait after a refusal."""

    def __init__(self, log=print) -> None:
        self.last, self.calls, self.log = 0.0, 0, log

    def ask(self, kind: str, **values) -> list[dict]:
        url = f"https://itunes.apple.com/{kind}?" + urllib.parse.urlencode(values | {"country": "IN"})
        for attempt in range(6):
            time.sleep(max(0.0, self.last + PAUSE - time.time()))
            self.last = time.time()
            self.calls += 1
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=90) as reply:
                    return json.loads(reply.read())["results"]
            except urllib.error.HTTPError as e:
                if e.code not in (403, 429, 500, 502, 503, 504):
                    raise
                wait = 60 * (attempt + 1)
                self.log(f"Apple answered {e.code}; waiting {wait} seconds")
                time.sleep(wait)
            except (OSError, ValueError) as e:
                self.log(f"call failed ({e}); trying again")
                time.sleep(10)
        raise OSError("Apple refused six times in a row; try again later")


def short(track: dict) -> dict | None:
    """The few facts needed for matching. Only songs that can be streamed and have a clip."""
    if track.get("wrapperType") != "track" or track.get("kind") != "song":
        return None
    if not track.get("previewUrl") or not track.get("isStreamable", True):
        return None
    return {
        "id": track["trackId"],
        "title": track["trackName"],
        "credit": track["artistName"],
        "album": track.get("collectionName", ""),
        "year": int(track.get("releaseDate", "0000")[:4]),
        "genre": track.get("primaryGenreName", ""),
        "explicit": track.get("trackExplicitness") == "explicit",
        "seconds": round(track.get("trackTimeMillis", 0) / 1000),
        "singer": track.get("artistId", 0),
    }


class Store:
    """Tracks seen so far, one JSON line each, so that the work can be stopped and started again."""

    def __init__(self, file: Path) -> None:
        self.file, self.tracks, self.done = file, {}, set()
        if file.exists():
            for item in json_lines(file):
                if "done" in item:
                    self.done.add(item["done"])
                else:
                    self.tracks[item["id"]] = item

    def add(self, what: str, found: Iterable[dict | None]) -> int:
        new = list({t["id"]: t for t in found if t and t["id"] not in self.tracks}.values())
        with self.file.open("a", encoding="utf8") as f:
            for t in new:
                self.tracks[t["id"]] = t
                f.write(json.dumps(t, ensure_ascii=False) + "\n")
            f.write(json.dumps({"done": what}, ensure_ascii=False) + "\n")
        self.done.add(what)
        return len(new)


def songs_of_singers(apple: Apple, store: Store, numbers: list[int], each: int = 5, log=print) -> None:
    """Up to 200 best known songs of each singer, five singers per call."""
    todo = [n for n in numbers if f"singer {n}" not in store.done]
    for i in range(0, len(todo), each):
        batch = todo[i : i + each]
        found = apple.ask("lookup", id=",".join(map(str, batch)), entity="song", limit=200)
        new = store.add(f"singer {batch[0]}", map(short, found))
        for n in batch[1:]:
            store.add(f"singer {n}", [])
        log(f"singers {min(i + each, len(todo))}/{len(todo)}: {new} new tracks, {len(store.tracks):,} in all")


def numbers_from_credits(tracks: Iterable[dict], wanted: set[str], same: dict[str, str]) -> dict[str, int]:
    """Singers without a known number: Apple gives a track the number of the first name in its credit."""
    count: dict[str, dict[int, int]] = defaultdict(lambda: defaultdict(int))
    for t in tracks:
        names = [same.get(s, s) for s in singers(t["credit"])]
        if names and names[0] in wanted:
            count[names[0]][t["singer"]] += 2 if len(names) == 1 else 1
    out = {}
    for who, found in count.items():
        number = max(found, key=lambda n: found[n])
        if found[number] >= 0.5 * sum(found.values()):
            out[who] = number
    return out


def _close(a: str, b: str) -> float:
    x, y = pairs_of(a), pairs_of(b)
    return 2 * len(x & y) / (len(x) + len(y))


def same_film(a: str, b: str) -> bool:
    """Folded names. 'brahmastra' and 'brahmastrapartonesiva' are the same film."""
    return bool(a and b) and (a.startswith(b) or b.startswith(a)) and min(len(a), len(b)) >= min(4, max(len(a), len(b)))


# Words of a recording that was made later out of the song: another recording, not another spelling. titles.py has the usual ones,
# which also part our own songs. These stand only here, so that the songs of a data set that was made before stay as they are.
_LATER = re.compile(
    r"\b(?:chill\s?(?:wave|out|step)?|synth\s?wave|(?:afro\s)?trap|(?:deep|afro|tech)\s?house|amapiano|(?:uk\s)?garage|drill|flip|mixed|8d|trending|stripped(?:[\s-]down)?"
    r"|a\s?capp?ella|orchestral|piano|guitar|flute|violin|teaser|promo|voice\s?over|re-?visit(?:ed)?|re-?vamped|re-?cut|extended|radio edit|alterations"
    r"|bass boosted|jhankar|new version|vocals only)\b"
)
_LATER_ALBUM = re.compile(r"\bdj mix\b|\binstrumental\b|\bflute\b|\bkaraoke\b|\bchill\s?wave\b|\bmashup\b|\bremix\b")


def later(title: str) -> frozenset[str]:
    """'Poopol Poopol (Chill Trap Beats)' -> chill, trap. What stands before the brackets is the song's name: "Trap" is no version of anything."""
    text = plain(title)
    cut = min([i for i in (text.find(sign) for sign in (" (", " [", " - ", " | ")) if i > 0], default=len(text))
    return frozenset(_LATER.findall(re.sub(r"\bfrom\s+\"[^\"]*\"?", " ", text[cut:])))


class Matcher:
    """Our song -> the best Apple track, or None. Wrong matches are worse than missing ones."""

    def __init__(self, tracks: Iterable[dict], same: dict[str, str]) -> None:
        self.same, self.by_bones = same, defaultdict(list)
        self.years: dict[tuple[str, bool], Counter] = defaultdict(Counter)  # (film or album, surely a film) -> years of its tracks
        for place, t in enumerate(tracks):
            base, version = split_title(t["title"])
            names = {same.get(s, s) for s in singers(t["credit"])}
            film, sure = film_name(t["title"], t["album"])
            f = fold(base)
            self.by_bones[bones(f)].append((t, f, version, names, fold(film), sure, place))
            self.years[fold(film), sure][t["year"]] += 1

    def find(self, song: dict, language: str = "") -> dict | None:
        base, version = split_title(song["title"])
        mine, names, film = fold(base), set(song["singers"]), fold(song["film"])
        made, crew = later(song["title"]), roles()
        ours = {n for n in names if n not in crew}
        seen = [fold(x) for x in song.get("films", ()) if x] + [film] * bool(film)
        best, top = None, 0.0
        for t, f, v, who, movie, sure, place in self.by_bones.get(bones(mine), ()):
            if v != version:
                continue
            like = _close(mine, f) if f != mine else 1.0
            shared = len(names & who)
            if not shared or like < (0.6 if shared > 1 or movie == film else 0.75):
                continue
            # "Mahiya" and "Maahi" share a writer. Another spelling needs a singer who is alone in one of the two credits.
            alone = not names & who <= crew.keys() and (len(ours) < 2 or sum(n not in crew for n in who) < 2)
            if f != mine and shared == 1 and not alone and not same_film(movie, film):
                continue
            new = later(t["title"])
            if new - made or (_LATER_ALBUM.search(plain(t["album"])) and not version and not made):
                continue
            certain = CERTAIN.get(t["genre"].lower(), "")
            score = 2 * like + 0.5 * min(shared, 3) + (1.0 if film and movie == film else 0) + (0.3 if sure else 0)
            score += 0.8 if language and certain == language else -0.8 if language and certain else 0
            if sure and movie and song.get("film_sure") and not any(same_film(movie, x) for x in seen):
                score -= 1.5  # another film's version of the song: "Zingaat" of Sairat is not "Zingaat" of Dhadak
                if shared < len(who):
                    continue
            score -= 0.5 if made != new else 0  # ours is a version, and Apple's title does not say so: only if nothing fits better
            score -= 0.7 if any(w in plain(t["album"]) for w in _WEAK) else 0
            score -= min(place, 100_000) / 1_000_000  # Apple lists better known tracks first
            if score > top:
                best, top = t, score
        return best

    def first_year(self, song: dict, hit: dict) -> int:
        """Old songs are sold again on new albums, so take the earliest year among the same recordings."""
        base, version = split_title(song["title"])
        mine, film = fold(base), fold(song["film"])
        named = {self.same.get(s, s) for s in singers(hit["credit"])} | set(song["singers"])
        years = [hit["year"]]
        for t, f, v, who, movie, _, _ in self.by_bones.get(bones(mine), ()):
            if f == mine and v == version and (len(named & who) > 1 or (named & who and movie == film)):
                years.append(t["year"])
        return min(y for y in years if y > 1900) if any(y > 1900 for y in years) else 0

    def year(self, song: dict, hit: dict, released: Released) -> int:
        """Apple dates single tracks wrongly: one song of "Jab We Met" says 2005, the other six say 2007."""
        own = self.first_year(song, hit)
        if song["film_sure"] and abs(released.year(song["film"], own) - own) <= 1:
            return own  # "Love Aaj Kal" of 2009, although Apple has more songs of the one from 2020
        votes = self.years.get((fold(song["film"]), song["film_sure"]))
        if votes:
            top, n = votes.most_common(1)[0]
            wrong = votes[own] <= n / 2 if song["film_sure"] else n >= 4 and abs(top - own) > 5
            own = top if wrong else own
        return released.year(song["film"], own) or own if song["film_sure"] else own
