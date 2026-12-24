"""For step 3 of docs/ML-PLAN.md: how many songs of Apple's language charts does the site have?

Run it in the engine folder, with network, about half a minute: .venv/bin/python -m studies.charts

One call for each list. The lists rank sales in Apple's store, not plays: they are good for finding songs, not for judging
how popular they are. They change every day, so the numbers do too. Nothing is saved.
"""

from __future__ import annotations

import json
import time
import urllib.request
from collections import Counter, defaultdict

from nextsong.incoming import Incoming
from nextsong.rank import base_title
from studies import website

FEED = "https://itunes.apple.com/in/rss/topsongs/limit=100/genre={}/json"
AGENT = "song-data-check/0.1"
PAUSE = 1.0  # seconds between two calls
LANGUAGES = {
    **{"Bollywood": 1263, "Tamil": 1264, "Telugu": 1265, "Malayalam": 100035, "Kannada": 100036, "Marathi": 100037, "Gujarati": 100038},
    **{"Assamese": 100039, "Bhojpuri": 100040, "Haryanvi": 100041, "Odia": 100042, "Rajasthani": 100043, "Punjabi": 100045, "Bengali": 100046},
}
KINDS = {"Devotional": 1267, "Sufi and ghazal": 1268, "Indian classical": 1269}
MANY = 5  # songs that our singers of a missing song need, so that the learned clues have something to go on


def songs_of(genre: int) -> list[Incoming]:
    """Apple's list, best sold first, in the form that the site already reads."""
    asked = urllib.request.Request(FEED.format(genre), headers={"User-Agent": AGENT})
    with urllib.request.urlopen(asked, timeout=25) as reply:
        found = json.load(reply)["feed"].get("entry", [])
    return [
        Incoming(
            id=int(x["id"]["attributes"]["im:id"]),
            title=x["im:name"]["label"],
            credit=x["im:artist"]["label"],
            album=x.get("im:collection", {}).get("im:name", {}).get("label", ""),
            year=int(x.get("im:releaseDate", {}).get("label", "0000")[:4]),
            genre=x["category"]["attributes"]["label"],
            explicit=False,  # the list does not say
        )
        for x in (found if isinstance(found, list) else [found])  # a list with one song is not a list
    ]


def main() -> None:
    shop, places = website()
    ours = len(places.singers)  # singers from here on are new: places.read adds them
    count = Counter(k for song in shop.songs for k in song.singers)
    titled = defaultdict(list)
    for row in range(shop.shipped):
        titled[shop.base(row)].append(row)

    def look(name: str, genre: int) -> list[int]:
        chart = songs_of(genre)
        on_site = known = many = 0
        for x in chart:
            song = places.read(x)
            if x.id in shop.row_of or any(set(song.singers) & set(shop.songs[row].singers) for row in titled.get(base_title(song.title), ())):
                on_site += 1
                continue
            singers = [k for k in song.singers if k < ours]
            known += bool(singers)
            many += sum(count[k] for k in singers if k not in places.music) >= MANY
        line = [len(chart), on_site, len(chart) - on_site, known, many]
        print(f"{name:17s} {line[0]:5d} {line[1]:8d} {line[2]:8d} {line[3]:20d} {line[4]:22d}", flush=True)
        time.sleep(PAUSE)
        return line

    print(f"{'list':17s} songs  on site  missing  missing, singer known  their singers have {MANY}+")
    total = [sum(x) for x in zip(*(look(*one) for one in LANGUAGES.items()), strict=True)]
    print(f"{'14 languages':17s} {total[0]:5d} {total[1]:8d} {total[2]:8d} {total[3]:20d} {total[4]:22d}")
    for one in KINDS.items():
        look(*one)


if __name__ == "__main__":
    main()
