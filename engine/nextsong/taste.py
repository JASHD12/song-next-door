"""A sheet for people who know the songs: do the picks fit? The songs are drawn at random, so nobody chose the ones that look good."""

from __future__ import annotations

import random

from .incoming import Places
from .rank import Shop, picks

# language, how many songs to judge, how many spare ones, drawn from so many best-known songs
SHEETS = (("hi", "Hindi", 20, 6, 400), ("pa", "Punjabi", 10, 3, 150), ("ta", "Tamil", 10, 3, 150), ("te", "Telugu", 10, 3, 100))
HEAD = """# Taste test

Do the picks fit? Only people who know the songs can say. The songs below were drawn at random from the best-known ones, so that
nobody could choose the ones that look good. Made from data version {version}.

**How to do it, about 30 minutes for the Hindi part**
1. Skip a song that you do not know and take a spare one from the end of its list.
2. Judge the five picks after each song. **f** = fits, I would like to hear it next. **o** = okay. **s** = strange, I would wonder why.
   Listen for half a minute in your music app if you do not know a pick.
3. Write five letters per song, for example `1 ffofs`.

**Result.** With 20 songs there are 100 picks. The test is passed if at least 60 fit and at most 5 are strange. With 10 songs: at
least 30 of 50 fit and at most 3 are strange. If a language fails, tell the agent which picks were strange, and leave the button for that
language off the start view until it is better.
"""


def draw(shop: Shop, places: Places, seed: int = 2026) -> list[dict]:
    """The songs of each language and the five picks after each. A song is [Apple number, title, who and when]."""

    def song(row: int) -> list:
        s = shop.songs[row]
        film = places.films[s.film] if s.film >= 0 else ""
        voices = [places.singers[k] for k in s.singers if k not in places.music] or [places.singers[k] for k in s.singers]
        about = (", ".join(voices[:3]), film if film != s.title else "", str(s.year or ""))
        return [s.id, s.title, " · ".join(x for x in about if x)]

    rng, out = random.Random(seed), []
    for code, language, songs, spare, known in SHEETS:
        rows = [r for r, s in enumerate(shop.songs[: shop.shipped]) if s.language == code][:known]
        chosen = rng.sample(rows, min(songs + spare, len(rows)))
        out.append({"language": language, "songs": songs, "list": [{"song": song(r), "picks": [song(p.row) for p in picks(shop, [r])]} for r in chosen]})
    return out


def sheet(shop: Shop, places: Places, version: str) -> str:
    out = [HEAD.format(version=version)]
    for part in draw(shop, places):
        out.append(f"\n## {part['language']}: {part['songs']} songs\n")
        for n, one in enumerate(part["list"], 1):
            if n == part["songs"] + 1:
                out.append(f"\n### Spare songs, {part['language']}\n")
            out.append(f"\n**{n}. {one['song'][1]}** ({one['song'][2]}): `_ _ _ _ _`\n")
            out += [f"- {title} ({about})" for _, title, about in one["picks"]]
    return "\n".join(out) + "\n"
