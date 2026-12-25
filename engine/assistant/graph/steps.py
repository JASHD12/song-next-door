"""The tool of the searcher: a question in steps over the music graph. site/src/ask/graph.ts is the same, line by line, and
check/graph.json keeps both equal.

    [{"from": "film", "is": "Rockstar"}, {"to": "composer"}, {"to": "songs"}, {"keep": "voice", "is": "woman"}, {"keep": "years", "before": 2005}]

The first step says where to begin:
  {"from": "film" | "person" | "singer" | "composer" | "lyricist" | "song", "is": name}   a film may add "year"
  {"from": "song", "row": 12}                                                             a row of songs.json
  {"from": "songs"}                                                                       all songs. The next step has to be a keep
Then any of:
  {"to": "songs" | "film" | "singer" | "composer" | "lyricist"}
  {"keep": "years", "before": year, "after": year}       one or both. The years themselves are left out
  {"keep": "language", "is": "Tamil"}
  {"keep": "voice", "is": "woman" | "man"}               one of the singers is one, as Wikidata states it. "only": true: all of them
  {"keep" or "drop": "film" | "singer" | "composer" | "lyricist", "is": name}

A step that is not on this list is refused. Nothing in a step is ever run: names are only compared. What the graph does not
know is counted in "unknown" and never taken for a no. Every answer brings the path that led to it, with source and number.
"""

from __future__ import annotations

from nextsong.search import bones, fold

MOST_STEPS, MOST_TEXT, MOST_SONGS, MOST_MIDDLE, MOST_NAMES = 8, 120, 50, 60, 6
CLEAR = 10  # a name shared by two people means the one with ten times as many songs, else we ask back
ROLES = ("singer", "composer", "lyricist")
FROM = ("film", "person", *ROLES, "song", "songs")
TO = ("songs", "film", *ROLES)
NAMED = ("film", *ROLES)
FIRST_YEAR, LAST_YEAR = 1900, 2100
VOICES = {"woman": 1, "man": 2}
# Places in a row of graph.json
S_FILM, S_FILM_WAY, S_SINGERS, S_SINGERS_WAY, S_COMPOSERS, S_COMPOSERS_WAY, S_LYRICISTS, S_YEAR, S_YEAR_WAY, S_LANGUAGE, S_LANGUAGE_WAY = range(11)
P_NAME, P_VOICE, P_OTHER, P_MEMBERS = range(4)
F_NAME, F_YEAR, F_COMPOSERS, F_OTHER = range(4)
AT = {"singer": S_SINGERS, "composer": S_COMPOSERS, "lyricist": S_LYRICISTS}
BY_WORK = 1  # place in "ways": lyricists are only known from works


class Refused(Exception):
    """why: "bad step", "unknown name", "several", "too many" or "nothing"."""

    def __init__(self, why: str, step: int, say: str, names: list[dict] | None = None) -> None:
        super().__init__(say)
        self.why, self.step, self.say, self.names = why, step, say, names or []


class Music:
    def __init__(self, body: dict, numbers: dict, titles: list[str]) -> None:
        """body: graph.json. numbers: graph-numbers.json. titles: of songs.json, in its order."""
        if not body["data"] == numbers["data"] or not len(body["songs"]) == len(titles):
            raise ValueError("these files belong to different versions of the songs")
        self.ways, self.languages = body["ways"], body["languages"]
        self.people, self.films, self.songs = body["people"], body["films"], body["songs"]
        self.numbers, self.titles = numbers, titles
        self.songs_of = {role: [[] for _ in self.people] for role in ROLES}
        self.film_songs = [[] for _ in self.films]
        self.groups = [[] for _ in self.people]  # the groups that somebody is a member of
        for row, s in enumerate(self.songs):
            if s[S_FILM] >= 0:
                self.film_songs[s[S_FILM]].append(row)
            for role in ROLES:
                for k in s[AT[role]]:
                    self.songs_of[role][k].append(row)
        for k, p in enumerate(self.people):
            for m in p[P_MEMBERS]:
                self.groups[m].append(k)
        self.film_at: dict[str, list[int]] = {}
        self.film_other_at: dict[str, list[int]] = {}
        self.person_at: dict[str, list[int]] = {}
        self.other_at: dict[str, list[int]] = {}
        self.title_at: dict[str, list[int]] = {}
        for i, f in enumerate(self.films):
            self.film_at.setdefault(fold(f[F_NAME]), []).append(i)
            for n in f[F_OTHER]:
                self.film_other_at.setdefault(fold(n), []).append(i)
        for k, p in enumerate(self.people):
            self.person_at.setdefault(fold(p[P_NAME]), []).append(k)
            for n in p[P_OTHER]:
                self.other_at.setdefault(fold(n), []).append(k)
        for row, t in enumerate(titles):
            self.title_at.setdefault(_base(t), []).append(row)

    # ---- What people see of a thing

    def work_of(self, role: str, k: int) -> list[int]:
        """The songs of a person in this role, "person" for any. Those of the groups that the person belongs to count."""
        roles = ROLES if role == "person" else (role,)
        return sorted({row for r in roles for one in (k, *self.groups[k]) for row in self.songs_of[r][one]})

    def _film(self, i: int) -> dict:
        item, group = self.numbers["films"][i]
        out = {"name": self.films[i][F_NAME], "songs": len(self.film_songs[i])}
        if self.films[i][F_YEAR]:
            out["year"] = self.films[i][F_YEAR]
        return out | _numbered({"wikidata": item, "musicbrainz release-group": group})

    def _person(self, k: int) -> dict:
        item, artist = self.numbers["people"][k]
        return {"name": self.people[k][P_NAME], "songs": len(self.work_of("person", k))} | _numbered({"wikidata": item, "musicbrainz artist": artist})

    def _song(self, row: int) -> dict:
        s = self.songs[row]
        out: dict = {"row": row, "title": self.titles[row], "singers": [self.people[k][P_NAME] for k in s[S_SINGERS]]}
        if s[S_FILM] >= 0:
            out["film"] = self.films[s[S_FILM]][F_NAME]
        if s[S_YEAR]:
            out["year"] = s[S_YEAR]
        return out

    def show(self, kind: str, i: int) -> dict:
        return self._song(i) if kind == "songs" else self._film(i) if kind == "film" else self._person(i)

    def name(self, kind: str, i: int) -> str:
        return self.titles[i] if kind == "songs" else self.films[i][F_NAME] if kind == "film" else self.people[i][P_NAME]

    def source(self, row: int, way: int) -> dict:
        """Where a link of a song comes from. The number belongs to the kind of thing that the source names."""
        kind, says = self.ways[way]
        recording, work, group = self.numbers["songs"][row]
        film = self.songs[row][S_FILM]
        number = ""
        if kind == "musicbrainz recording":
            number = recording
        if kind == "musicbrainz work":
            number = work
        if kind == "musicbrainz release-group":
            number = group
        if kind == "wikidata film" and film >= 0:
            number = self.numbers["films"][film][0]
        return {"source": kind, "number": number, "says": says}

    def _link(self, link: tuple) -> dict:
        """(what, kind and place of the one end, kind and place of the other, row or -1, way)."""
        what, kind, i, to, k, row, way = link
        out = {"what": what, "from": self.name(kind, i), "to": str(k) if to == "year" else self.languages[k] if to == "language" else self.name(to, k)}
        if what in ("woman", "man"):
            return out | {"to": what, "source": "wikidata person", "number": self.numbers["people"][i][0], "says": "sex or gender"}
        if row < 0:
            return out | {"source": "wikidata film", "number": self.numbers["films"][i][0], "says": "composer of the film"}
        return out | self.source(row, way)

    # ---- Names

    def _names(self, n: int, step: dict, kind: str) -> list[int]:
        """What a step means by "is". One place, or a clear answer why not."""
        typed = step["is"]
        key = fold(typed)
        if kind == "song":
            fits = self.title_at.get(_base(typed), []) if key else []
            if not fits:
                raise Refused("unknown name", n, f'No song here is called "{typed}".', self._like(kind, key))
            if len(fits) > 1:
                raise Refused("several", n, f'{len(fits)} songs are called "{typed}". Take one by its row.', [self._song(i) for i in fits[:MOST_NAMES]])
            return fits
        if kind == "film":
            fits = (self.film_at.get(key) or self.film_other_at.get(key, [])) if key else []
            if "year" in step:
                fits = [i for i in fits if self.films[i][F_YEAR] == step["year"]]
            if not fits:
                raise Refused("unknown name", n, f'No film here is called "{typed}"' + (f" from {step['year']}." if "year" in step else "."), self._like(kind, key))
            if len(fits) > 1:
                raise Refused("several", n, f'{len(fits)} films are called "{typed}". Add the year.', [self._film(i) for i in fits[:MOST_NAMES]])
            return fits
        fits = [k for k in self.person_at.get(key, []) if self.work_of(kind, k)] if key else []
        fits = fits or ([k for k in dict.fromkeys(self.other_at.get(key, [])) if self.work_of(kind, k)] if key else [])
        if not fits:
            raise Refused("unknown name", n, f'No {kind} here is called "{typed}".', self._like(kind, key))
        fits = sorted(fits, key=lambda k: (-len(self.work_of(kind, k)), k))
        if len(fits) > 1 and len(self.work_of(kind, fits[0])) < CLEAR * len(self.work_of(kind, fits[1])):
            raise Refused("several", n, f'{len(fits)} people are called "{typed}".', [self._person(k) for k in fits[:MOST_NAMES]])
        return fits[:1]

    def _like(self, kind: str, key: str) -> list[dict]:
        """Names that come near: one holds the other, or only the vowels differ."""
        if len(key) < 3:
            return []
        frame = bones(key)
        near = lambda name: (key in name or (len(name) >= 5 and name in key) or bones(name) == frame) and name != ""  # noqa: E731
        if kind == "song":
            return [self._song(rows[0]) for name, rows in self.title_at.items() if near(name)][:MOST_NAMES]
        if kind == "film":
            some = sorted((i for name, at in self.film_at.items() if near(name) for i in at), key=lambda i: (-len(self.film_songs[i]), i))
            return [self._film(i) for i in some[:MOST_NAMES]]
        some = [k for name, at in self.person_at.items() if near(name) for k in at if self.work_of(kind, k)]
        return [self._person(k) for k in sorted(some, key=lambda k: (-len(self.work_of(kind, k)), k))[:MOST_NAMES]]

    # ---- Steps

    def ask(self, steps, most: int = 20) -> dict:
        """Never fails on what a model wrote: a bad step gives {"ok": false, "why": ..., "step": ..., "say": ..., "names": [...]}."""
        try:
            steps = checked(steps, self.languages)
            return self._walk(steps, max(1, min(most, MOST_SONGS)))
        except Refused as no:
            return {"ok": False, "why": no.why, "step": no.step, "say": no.say, "names": no.names}

    def _walk(self, steps: list[dict], most: int) -> dict:
        first = steps[0]
        unknown: dict[str, int] = {}
        if first["from"] == "songs":
            kind, now = "songs", dict.fromkeys(range(len(self.songs)), ())
        elif first["from"] == "song" and "row" in first:
            if first["row"] >= len(self.songs):
                raise Refused("unknown name", 0, f"There is no row {first['row']}.")
            kind, now = "songs", {first["row"]: ()}
        else:
            kind = "songs" if first["from"] == "song" else first["from"]
            now = dict.fromkeys(self._names(0, first, first["from"]), ())
        for n, step in enumerate(steps[1:], 1):
            if "to" in step:
                kind, now = self._to(n, kind, now, step["to"], unknown)
            else:
                if kind != "songs":
                    kind, now = self._to(n, kind, now, "songs", unknown)
                now = self._keep(n, now, step, unknown)
            if not now:
                raise Refused("nothing", n, "Nothing is left after this step." + _beside(unknown))
        found = [self.show(kind, i) | {"path": [self._link(x) for x in now[i]]} for i in list(now)[:most]]
        return {"ok": True, "kind": kind, "count": len(now), "found": found, "unknown": unknown}

    def _to(self, n: int, kind: str, now: dict, to: str, unknown: dict) -> tuple[str, dict]:
        if kind == to:
            return kind, now
        out: dict[int, tuple] = {}
        if to == "songs":
            for i, path in now.items():
                if kind == "film":
                    for row in self.film_songs[i]:
                        out.setdefault(row, (*path, ("film", "songs", row, "film", i, row, self.songs[row][S_FILM_WAY])))
                    continue
                for role in ROLES if kind == "person" else (kind,):
                    way = {"singer": S_SINGERS_WAY, "composer": S_COMPOSERS_WAY}.get(role, 0)
                    for one in (i, *self.groups[i]):
                        for row in self.songs_of[role][one]:
                            out.setdefault(row, (*path, (role, "songs", row, "singer", one, row, self.songs[row][way] if way else BY_WORK)))
            return to, dict(sorted(out.items()))
        if kind != "songs":
            if kind == "film" and to == "composer":  # what Wikidata says of the film comes first, then its songs
                for i, path in now.items():
                    for k in self.films[i][F_COMPOSERS]:
                        out.setdefault(k, (*path, ("composer", "film", i, "singer", k, -1, 0)))
            now = self._to(n, kind, now, "songs", unknown)[1]
        missing = 0
        for row, path in now.items():
            s = self.songs[row]
            if to == "film":
                if s[S_FILM] >= 0:
                    out.setdefault(s[S_FILM], (*path, ("film", "songs", row, "film", s[S_FILM], row, s[S_FILM_WAY])))
                else:
                    missing += 1
                continue
            way = s[S_SINGERS_WAY] if to == "singer" else s[S_COMPOSERS_WAY] if to == "composer" else BY_WORK
            for k in s[AT[to]]:
                out.setdefault(k, (*path, (to, "songs", row, "singer", k, row, way)))
            missing += 0 if s[AT[to]] else 1
        if missing:
            unknown[to] = unknown.get(to, 0) + missing
        if len(out) > MOST_MIDDLE:
            raise Refused("too many", n, f"{len(out)} different ones. Narrow the songs down first.")
        if not out:
            raise Refused("nothing", n, f"No {to} is known for these songs.")
        return to, out

    def _keep(self, n: int, now: dict, step: dict, unknown: dict) -> dict:
        what = step.get("keep") or step["drop"]
        out: dict[int, tuple] = {}
        missing = 0
        if what in NAMED:
            i = self._names(n, step, what)[0]
            have = set(self.film_songs[i] if what == "film" else self.work_of(what, i))
            for row, path in now.items():
                s = self.songs[row]
                empty = s[S_FILM] < 0 if what == "film" else not s[AT[what]]
                if (row in have) == ("keep" in step) and not empty:
                    way = s[S_FILM_WAY] if what == "film" else s[S_SINGERS_WAY] if what == "singer" else s[S_COMPOSERS_WAY] if what == "composer" else BY_WORK
                    out[row] = (*path, (what, "songs", row, "film" if what == "film" else "singer", i, row, way)) if "keep" in step else path
                missing += empty
        elif what == "years":
            for row, path in now.items():
                s = self.songs[row]
                if not s[S_YEAR]:
                    missing += 1
                elif step.get("after", 0) < s[S_YEAR] < step.get("before", LAST_YEAR + 1):
                    out[row] = (*path, ("year", "songs", row, "year", s[S_YEAR], row, s[S_YEAR_WAY]))
        elif what == "language":
            for row, path in now.items():
                s = self.songs[row]
                if s[S_LANGUAGE] < 0:
                    missing += 1
                elif self.languages[s[S_LANGUAGE]] == step["is"]:
                    out[row] = (*path, ("language", "songs", row, "language", s[S_LANGUAGE], row, s[S_LANGUAGE_WAY]))
        else:
            wanted = VOICES[step["is"]]
            for row, path in now.items():
                some = self.songs[row][S_SINGERS]
                fits = [k for k in some if self.people[k][P_VOICE] == wanted]
                other = [k for k in some if self.people[k][P_VOICE] not in (0, wanted)]
                if fits and (not step.get("only") or len(fits) == len(some)):
                    out[row] = (*path, *((step["is"], "singer", k, "singer", k, -1, 0) for k in (fits if step.get("only") else fits[:1])))
                elif (len(fits) + len(other) < len(some) and not (step.get("only") and other)) or not some:
                    missing += 1
        if missing:
            unknown[what] = unknown.get(what, 0) + missing
        return out


def _base(title: str) -> str:
    """The same as base_title in rank.py: "Tum Se Hi - Remix" is a version of "Tum Se Hi"."""
    cut = min((i for i in (title.find(" ("), title.find(" ["), title.find(" - "), title.find(" | ")) if i > 0), default=len(title))
    return fold(title[:cut]) or title


def _numbered(some: dict[str, str]) -> dict[str, str]:
    return {k: v for k, v in some.items() if v}


def _beside(unknown: dict[str, int]) -> str:
    return "".join(f" For {n} songs we do not know: {what}." for what, n in unknown.items())


def _whole(value) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def checked(steps, languages: list[str]) -> list[dict]:
    """Only the steps of the list above, with only their own fields. Everything else is refused, not repaired."""
    if not isinstance(steps, list) or not steps:
        raise Refused("bad step", 0, "Send a list of steps.")
    if len(steps) > MOST_STEPS:
        raise Refused("bad step", MOST_STEPS, f"At most {MOST_STEPS} steps.")
    for n, step in enumerate(steps):
        if not isinstance(step, dict):
            raise Refused("bad step", n, "A step is an object.")
        what = next((w for w in ("from", "to", "keep", "drop") if w in step), "")
        if not what or (what == "from") != (n == 0):
            raise Refused("bad step", n, 'The first step says "from", each later one "to", "keep" or "drop".')
        value, fields = step[what], set(step) - {what}
        allowed = {"from": FROM, "to": TO, "keep": ("years", "language", "voice", *NAMED), "drop": NAMED}[what]
        if not isinstance(value, str) or value not in allowed:
            raise Refused("bad step", n, f'"{what}" can be: {", ".join(allowed)}.')
        if what == "to" or value == "songs":
            needs: list[set[str]] = [set()]
        elif value == "years":
            needs = [{"before"}, {"after"}, {"before", "after"}]
        elif value == "voice":
            needs = [{"is"}, {"is", "only"}]
        elif value == "film":
            needs = [{"is"}, {"is", "year"}]
        elif value == "song":
            needs = [{"is"}, {"row"}]
        else:
            needs = [{"is"}]
        if fields not in needs:
            raise Refused("bad step", n, f'"{value}" goes with: {" or ".join(" and ".join(sorted(x)) or "nothing else" for x in needs)}.')
        if "is" in step and not (isinstance(step["is"], str) and 0 < len(step["is"].strip()) <= MOST_TEXT):
            raise Refused("bad step", n, f'"is" is a text of up to {MOST_TEXT} letters.')
        for year in ("before", "after", "year"):
            if year in step and not (_whole(step[year]) and FIRST_YEAR <= step[year] <= LAST_YEAR):
                raise Refused("bad step", n, f'"{year}" is a year.')
        if "row" in step and not (_whole(step["row"]) and step["row"] >= 0):
            raise Refused("bad step", n, '"row" is a whole number.')
        if "only" in step and not isinstance(step["only"], bool):
            raise Refused("bad step", n, '"only" is true or false.')
        if value == "voice" and step["is"] not in VOICES:
            raise Refused("bad step", n, '"voice" is woman or man.')
        if value == "language" and step["is"] not in languages:
            raise Refused("bad step", n, f"We know these languages: {', '.join(languages)}.")
    if steps[0]["from"] == "songs" and (len(steps) == 1 or "to" in steps[1]):
        raise Refused("bad step", 1, 'After all songs comes a "keep".')
    return steps
