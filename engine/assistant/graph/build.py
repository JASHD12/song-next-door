"""Joins the answers of fetch.py with our songs. Every link gets the way it was found, and the ways are ordered by how
often they agree with the best one (`agreement`, printed by the step `build` and written to docs/RESULTS.md).

Three rules:
- Nothing from Apple. Films, years and languages come from the facts of `label.open_facts`, not from songs.json.
- Nothing is guessed. A film with two composers does not say who made a song, so the song gets none from there.
- "Woman" and "man" are what Wikidata states. Nothing is ever read from a name.
"""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass, field

from nextsong.rank import base_title
from nextsong.search import fold
from nextsong.songs import COLLECTION
from nextsong.titles import film_name, plain, roles

# How a link was found. The place in the list is the number in the file. The name of a source, then what it says.
WAYS = (
    ("", ""),
    ("musicbrainz work", "the work names its composer or lyricist"),
    ("musicbrainz work", "the work names a writer, without saying of music or words"),
    ("wikidata film", "the only composer of the film"),
    ("wikidata film", "a composer of the film who is also credited for the song"),
    ("musicbrainz release-group", "the soundtrack is credited to this composer"),
    ("musicbrainz recording", "credited on the recording, and in our list of composers"),
    ("musicbrainz recording", "credited on the recording"),
    ("listenbrainz", "named in listeners' files"),
    ("wikidata film", "first shown"),
    ("musicbrainz recording", "first release that is known"),
    ("musicbrainz release-group", "the recording is on this soundtrack"),
    ("musicbrainz work", "language of the words"),
    ("wikidata film", "language of the film"),
    ("song next door", "our own list of songs and singers by language"),
    ("listenbrainz", "named in listeners' files, and in our list of composers"),
    ("musicbrainz work", "the work of another recording with this title and these singers"),
)
WORK, WRITER, ONLY, ONE_OF, SOUNDTRACK, LISTED, CREDIT, FILES, SHOWN, RELEASED, ALBUM, SUNG, SPOKEN, OURS, NAMED, OTHER_WORK = range(1, 17)
WOMAN, MAN = {"Q6581072", "Q1052281"}, {"Q6581097", "Q2449503"}
# singer, playback singer, singer-songwriter, musician, rapper, recording artist, opera singer
SINGS = {"Q177220", "Q1755412", "Q488205", "Q639669", "Q2252262", "Q55960555", "Q2865819"}
JOBS = {"Q36834", "Q1198887", "Q1415090", "Q2643890"}  # composer, music director, film score composer, vocal composer
WRITES = {"Q822146", "Q753110", "Q49757", "Q183945", "Q28389"}  # lyricist, songwriter, poet, record producer, screenwriter
NOBODY = {"89ad4ac3-39f7-470e-963a-56509c546377", "125ec42a-7229-4250-afc5-e057484327fe"}  # "Various Artists", "[unknown]"
LANGUAGE = {
    "hin": "Hindi", "tam": "Tamil", "pan": "Punjabi", "tel": "Telugu", "mal": "Malayalam", "urd": "Urdu", "ben": "Bengali", "kan": "Kannada",
    "bgc": "Haryanvi", "mar": "Marathi", "eng": "English", "bho": "Bhojpuri", "guj": "Gujarati", "ori": "Odia", "asm": "Assamese", "raj": "Rajasthani",
    "san": "Sanskrit", "spa": "Spanish", "kor": "Korean", "fra": "French", "jpn": "Japanese", "por": "Portuguese", "ita": "Italian", "deu": "German",
    "ara": "Arabic", "tur": "Turkish", "rus": "Russian", "cmn": "Mandarin", "swe": "Swedish", "fas": "Persian", "nep": "Nepali", "sin": "Sinhala",
}  # fmt: skip
SPOKEN_ITEMS = {
    "Q1568": "Hindi", "Q11051": "Hindi", "Q5885": "Tamil", "Q58635": "Punjabi", "Q8097": "Telugu", "Q36236": "Malayalam", "Q1617": "Urdu", "Q9610": "Bengali",
    "Q33673": "Kannada", "Q33410": "Haryanvi", "Q1571": "Marathi", "Q1860": "English", "Q33268": "Bhojpuri", "Q5137": "Gujarati", "Q33810": "Odia",
    "Q29401": "Assamese", "Q13196": "Rajasthani",
}  # fmt: skip
OTHER_NAMES = 6


@dataclass
class Person:
    name: str
    mb: str = ""
    item: str = ""
    voice: str = ""  # "w" or "m", as Wikidata states it
    other: list[str] = field(default_factory=list)
    members: list[int] = field(default_factory=list)


@dataclass
class Film:
    name: str
    year: int = 0
    item: str = ""
    group: str = ""  # its soundtrack at MusicBrainz
    composers: list[int] = field(default_factory=list)
    songs: set[int] = field(default_factory=set)
    key: str = ""
    other: list[str] = field(default_factory=list)


@dataclass
class Link:
    film: int = -1
    film_way: int = 0
    singers: list[int] = field(default_factory=list)
    singers_way: int = 0
    composers: list[int] = field(default_factory=list)
    composers_way: int = 0
    lyricists: list[int] = field(default_factory=list)
    year: int = 0
    year_way: int = 0
    language: str = ""
    language_way: int = 0
    recording: str = ""
    work: str = ""
    group: str = ""


@dataclass
class Graph:
    people: list[Person]
    films: list[Film]
    songs: list[Link]
    ways: dict[int, dict[str, tuple]] = field(default_factory=dict)  # row -> way -> what it says, to compare the ways


class People:
    """One entry for each person, whatever number or name we meet first."""

    def __init__(self, items: dict, about: dict) -> None:
        self.items, self.about, self.all = items, about, []
        self.at: dict[str, int] = {}
        self.named: dict[str, list[int]] = defaultdict(list)
        self.groups: list[int] = []  # places of those with two members or more

    def get(self, mb: str = "", item: str = "", name: str = "") -> int:
        if mb and not item:
            fits = self.items.get(mb) or []
            item = fits[0] if len(fits) == 1 else ""
        if item and not mb:
            fits = (self.about.get(item) or {}).get("mb", [])
            mb = fits[0] if len(fits) == 1 else ""
        facts = self.about.get(item) or {}
        shown = name or next(iter(facts.get("name", ())), "")
        keys = [k for k in (mb, item) if k] or ["name " + fold(shown)]
        k = next((self.at[x] for x in keys if x in self.at), None)
        if k is None:
            k = self._half(mb, item, shown)
        if k is None:
            k = len(self.all)
            self.all.append(Person(shown))
            self.named[fold(shown)].append(k)
        p = self.all[k]
        p.mb = p.mb or mb
        if item and not p.item:
            said = set(facts.get("p21", ()))
            p.item, p.voice = item, "w" if said and said <= WOMAN else "m" if said and said <= MAN else ""
            p.other = [n for n in (*facts.get("name", ()), *facts.get("other", ())) if fold(n)]
        for x in keys:
            self.at.setdefault(x, k)
        return k

    def _half(self, mb: str, item: str, name: str) -> int | None:
        """MusicBrainz and Wikidata do not always name each other's number. Somebody who has only the one here, and somebody of
        the same name who has only the other, are taken for one person if Wikidata says that this person makes music."""
        fits = []
        for k in self.named.get(fold(name), ()) if fold(name) else ():
            p = self.all[k]
            jobs = set((self.about.get(item or p.item) or {}).get("job", ()))
            group = bool((self.about.get(item or p.item) or {}).get("member"))
            if not (mb and p.mb) and not (item and p.item) and (not (item or p.item) or group or jobs & (JOBS | SINGS | WRITES)):
                fits.append(k)
        return fits[0] if len(fits) == 1 else None

    def composes(self, k: int) -> bool:
        p = self.all[k]
        return bool(JOBS & set((self.about.get(p.item) or {}).get("job", ()))) or roles().get(plain(p.name)) == "music"

    def sings(self, k: int) -> bool:
        return bool(SINGS & set((self.about.get(self.all[k].item) or {}).get("job", ())))

    def only_writes(self, k: int) -> bool:
        """Wikidata knows this person's jobs, and singing is none of them."""
        jobs = set((self.about.get(self.all[k].item) or {}).get("job", ()))
        return bool(jobs & (JOBS | WRITES)) and not jobs & SINGS


class Films:
    def __init__(self, got: dict, more: dict) -> None:
        """got: all films of our countries. more: name -> films and series that have it, for names that got lacks."""
        self.year: dict[str, int] = {}
        self.name: dict[str, str] = {}
        self.other: dict[str, set[str]] = defaultdict(set)
        self.by_name: dict[str, set[str]] = defaultdict(set)
        self.parts: dict[str, dict[str, list[str]]] = {"composer": defaultdict(list), "lyricist": defaultdict(list), "language": defaultdict(list)}
        self.group: dict[str, str] = {}
        for key, rows in got.items():
            what = key.split()[0]
            for r in rows:
                item, x = r["film"], r["x"]
                if what == "name":
                    self.name[item] = x
                    self.year[item] = min(int(r["year"]), self.year.get(item, 9999))
                if what in ("name", "other") and fold(x):
                    self.other[item].add(x)
                    self.by_name[fold(x)].add(item)
                if what in self.parts and x.startswith("Q"):
                    self.parts[what][item].append(x)
                if what == "group":
                    self.group[x] = item
        for name, some in more.items():
            for r in some or ():
                item = r["film"]
                if item not in self.name:
                    self.name[item], self.year[item] = name, int(r["year"] or 0)
                    self.parts["composer"][item] += [x for x in r["composer"] if "Q" in x]
                    self.parts["language"][item] += r["language"]
                self.by_name[fold(name)].add(item)
                self.other[item].add(name)
        self.by_name = {k: {i for i in v if i in self.name} for k, v in self.by_name.items()}

    def find(self, name: str, years: list[int], languages: set[str], people: set[str]) -> str:
        """The item of a film with this name, or "" if it is not clear which one. years: of the first releases that we know.

        A shared composer settles it. Otherwise the year must fit, and the language if several films are left. Songs come
        out up to a year before their film and hardly more than two years later on a soundtrack.
        """
        fits = sorted(self.by_name.get(fold(name), ()))
        sure = [i for i in fits if people & set(self.parts["composer"].get(i, ()))]
        if len(sure) == 1:
            return sure[0]
        spoken = {i: {SPOKEN_ITEMS.get(x, x) for x in self.parts["language"].get(i, ())} for i in fits}
        speaks = [i for i in fits if not languages or not spoken[i] or _close(spoken[i], languages)]
        for year in filter(None, years):
            near = [i for i in sure or fits if -1 <= year - self.year[i] <= 2]
            if len(near) == 1 and (near[0] in speaks or abs(year - self.year[near[0]]) <= 1):  # a dubbed film speaks another language
                return near[0]
            near = [i for i in near if i in speaks]
            near = [i for i in near if self.year[i] == year] if len(near) > 1 else near
            same = [i for i in near if self.name[i].lower() == name.lower()]
            if len(near) == 1 or len(same) == 1:
                return (near if len(near) == 1 else same)[0]
        # One film of that name, and nothing against it: its date or the song's is not known.
        return fits[0] if len(fits) == 1 and fits == speaks and not (any(years) and self.year[fits[0]]) else ""


def _close(a: set[str], b: set[str]) -> bool:
    """Hindi and Urdu films name either."""
    both = {"Hindi", "Urdu"}
    return bool(a & b) or bool(a & both and b & both)


def nobody(mb: str, name: str) -> bool:
    """ "[traditional]", "[unknown]" and the like are entries of MusicBrainz, but nobody's name."""
    return mb in NOBODY or name.startswith("[")


def _year(date: str) -> int:
    return int(date[:4]) if date[:4].isdigit() else 0


def _same_song(fact: dict, rec: dict) -> bool:
    ours = {fold(n) for n in fact.get("singers", ())}
    theirs = {fold(n) for _, *names in rec["credit"] for n in names}
    a, b = base_title(fact["title"]), base_title(rec["title"])
    return bool(ours & theirs) or a == b


def _all_sing(fact: dict, rec: dict) -> bool:
    theirs = {fold(n) for _, *names in rec["credit"] for n in names}
    return {fold(n) for n in fact.get("singers", ()) if roles().get(plain(n)) not in ("music", "words")} <= theirs


def albums(recs: list[dict]) -> list[tuple[str, str, int, list]]:
    """Soundtracks that hold the recordings: number, film name, year, credit. The earliest first; collections stay out."""
    out = {}
    for r in recs:
        for number, g in r["groups"].items():
            if "Soundtrack" in g["kinds"] and "Compilation" not in g["kinds"] and not COLLECTION.search(plain(g["title"])):
                out[number] = (number, film_name_shown(g["title"]), _year(g["date"]), g["credit"])
    return sorted(out.values(), key=lambda g: (g[2] or 9999, g[0]))


def released(recs: list[dict]) -> int:
    """The first year, unless the first release is a collection: then the song is older than that."""
    first = min((r["date"] for r in recs if _year(r["date"])), default="")
    kinds = [g["kinds"] for r in recs for g in r["groups"].values() if g["date"] and g["date"][:4] == first[:4]]
    return _year(first) if first and any("Compilation" not in k for k in kinds) else 0


def _work(works: list[dict]) -> tuple[str, list[str], list[str], list[str], set[str]]:
    """Number, composers, lyricists, writers (as MusicBrainz numbers) and languages of the works of one recording."""
    said: dict[str, list[str]] = defaultdict(list)
    for w in works:
        for what, mb, name in w["people"]:
            if mb not in said[what] and not nobody(mb, name):
                said[what].append(mb)
    spoken = {LANGUAGE.get(x, x) for w in works for x in w["languages"] if x not in ("zxx", "mul", "und", "mis", "qaa")}
    return works[0]["id"] if works else "", said["composer"], said["lyricist"], said["writer"], spoken


def groups(people: People, some: list[int]) -> list[int]:
    """Vishal Dadlani and Shekhar Ravjiani together are "Vishal-Shekhar", if that group is known here."""
    out = list(some)
    for k in people.groups if len(some) > 1 else ():
        members = people.all[k].members
        if set(members) <= set(out):
            out = [k, *(x for x in out if x not in members)]
    return list(dict.fromkeys(out))


def related(people: People, a: list[int], b: list[int]) -> list[int]:
    """Those of a who are also in b, or whose group or member is. Of a group and its member the group is named."""
    out = []
    for k in a:
        for x in b:
            if k == x or x in people.all[k].members:
                out.append(k)
            elif k in people.all[x].members:
                out.append(x)
    return list(dict.fromkeys(out))


SHORT = 4  # letters that a short form of a film's name has at least
CREDITS = (WORK, ONE_OF, LISTED, NAMED)  # these say something about the very song, the others only about its film


def who_composed(people: People, ways: dict[int, list[int]], elsewhere: set[int]) -> dict[int, list[int]]:
    """The ways that are left when they are held against each other, the best one first.

    elsewhere: people of whom we know that they made another song of the same film. A film or a soundtrack that names one
    composer while somebody else made some of its songs says nothing about the other songs. And who is credited for a song may
    just sing it: our list has many who do both. So with another composer of the film that credit does not count.
    """
    ways = {w: some for w, some in ways.items() if some}
    for w in (ONLY, SOUNDTRACK):
        if w in ways and any(not related(people, [k], ways[w]) for k in elsewhere):
            del ways[w]
    of_film = [*ways.get(ONLY, ()), *ways.get(SOUNDTRACK, ())]
    if OTHER_WORK in ways:  # it may be another song with the same name: then somebody else is named for ours
        about = [k for w in (ONE_OF, LISTED, NAMED) for k in ways.get(w, ())] or of_film
        if about and not related(people, ways[OTHER_WORK], about):
            del ways[OTHER_WORK]
    two = ONLY in ways and SOUNDTRACK in ways and bool(related(people, ways[ONLY], ways[SOUNDTRACK]))
    for w in (LISTED, NAMED):
        if w in ways and of_film:
            ways[w] = related(people, ways[w], of_film) or [k for k in ways[w] if not two and not people.sings(k)]
            if not ways[w]:
                del ways[w]
    said = [*ways.get(LISTED, ()), *ways.get(NAMED, ())]
    if ONLY in ways and SOUNDTRACK in ways and not two:  # they differ: then the one that the song's credit confirms, or neither
        for w in (ONLY, SOUNDTRACK):
            if not related(people, ways[w], said):
                ways.pop(w)
    every = list(dict.fromkeys(k for some in ways.values() for k in some))
    group_of = {m: k for k in every for m in people.all[k].members}  # one source names the group, another a member
    return {w: list(dict.fromkeys(group_of.get(k, k) for k in ways[w])) for w in (WORK, ONE_OF, OTHER_WORK, LISTED, NAMED, ONLY, WRITER, SOUNDTRACK) if w in ways}


def build(facts: list[dict], box: dict[str, dict]) -> Graph:
    films_, people = Films(box["films"], box["more_films"]), People(box["items"], box["people"])
    recs_of, others, names = [], [], {}
    for f in facts:
        recs = [r for i in f.get("mbids", ()) if (r := box["recordings"].get(i)) and _same_song(f, r)]
        # Other recordings with the same title by the same singer. They help with the work and the first year, and stand in if we have no number.
        other = [r for r in (box["named"].get(f"{f['title']}|{next(iter(f.get('singers', ())), '')}") or {}).values() if r["id"] not in {x["id"] for x in recs} and _all_sing(f, r)]
        recs_of.append(recs or other)
        others.append(other if recs else [])
        for r in (*recs, *other):
            names |= {mb: name for mb, name, _ in r["credit"]}
            for g in r["groups"].values():
                names |= {mb: name for mb, name, _ in g["credit"]}
    for some in box["works"].values():
        names |= {mb: name for w in some or () for _, mb, name in w["people"]}
    who = lambda mb: people.get(mb=mb, name=names.get(mb, ""))  # noqa: E731
    # A credited name leads to one artist nearly always. Where a song has no recording, the name alone may use that.
    by_name: dict[str, Counter] = defaultdict(Counter)
    for recs in recs_of:
        for r in recs:
            for mb, *some in r["credit"]:
                for n in {fold(x) for x in some}:
                    by_name[n][mb] += 1
    # Groups are met before their members are looked for.
    for mb in sorted(m for m in names if m not in NOBODY):
        item = (box["items"].get(mb) or [""])[0]
        if (box["people"].get(item) or {}).get("member"):
            who(mb)
    for item in sorted({x for some in films_.parts["composer"].values() for x in some}):
        if (box["people"].get(item) or {}).get("member"):
            people.get(item=item)
    for p in list(people.all):
        p.members = [people.get(item=m) for m in sorted(set((box["people"].get(p.item) or {}).get("member", ())))]
    people.groups = [k for k, p in enumerate(people.all) if len(p.members) > 1]
    out = Graph(people.all, [], [])
    made: dict[str, dict[int, set[int]]] = defaultdict(lambda: defaultdict(set))  # film -> composer -> rows where that is known
    for _ in range(2):  # a soundtrack whose film is clear by one song is clear for its other songs too, and so is who else composed for a film
        out.films, out.songs, out.ways, film_at = [], [], {}, {}
        for f, recs, other in zip(facts, recs_of, others, strict=True):
            out.songs.append(_song(f, recs, other, films_, people, who, by_name, box, film_at, out, made))
        meant: dict[str, set[str]] = defaultdict(set)
        for row, s in enumerate(out.songs):
            if s.composers_way in CREDITS and s.film >= 0:
                for k in s.composers:
                    made[out.films[s.film].key][k].add(row)
            if s.group and s.film >= 0:
                meant[s.group].add(out.films[s.film].item)
        for number, some in meant.items():
            if len(some - {""}) == 1:
                films_.group.setdefault(number, next(iter(some - {""})))
    _name_films(out, films_, facts, recs_of)
    return out


def _name_films(out: Graph, films_: Films, facts: list[dict], recs_of: list[list[dict]]) -> None:
    """A film is shown under the name that listeners' files and soundtracks use most, if Wikidata knows that name too: "Amar Prem",
    which is "Immortal Love" there. The film can be asked for by its other names, and by a short form that is used often."""
    for film in out.films:
        used: Counter = Counter()
        for row in film.songs:
            used.update([facts[row]["film"]] if "film" in facts[row] else [])
            used.update(film_name_shown(g["title"]) for r in recs_of[row] for g in r["groups"].values() if "Soundtrack" in g["kinds"])
        count: Counter = Counter()
        for n, many in used.items():
            count[fold(n)] += many
        known = {fold(n): n for n in sorted(films_.other.get(film.item, ()), reverse=True)} | {fold(film.name): film.name}
        best = max(sorted(count), key=lambda n: count[n], default="")
        other = {n: known[n] for n in sorted(known, key=lambda n: (-count[n], n))}
        if best in known and count[best] > count[fold(film.name)]:
            film.name = max(sorted(n for n in used if fold(n) == best), key=lambda n: used[n])
        elif len(best) >= SHORT and count[best] >= 3 and fold(film.name).startswith(best):
            other = {best: next(n for n in sorted(used) if fold(n) == best)} | other
        other.pop(fold(film.name), None)
        film.other = [n for k, n in other.items() if k][:OTHER_NAMES]


def _song(f, recs, other, films_: Films, people: People, who, by_name, box, film_at, out: Graph, made) -> Link:
    link = Link()
    row = len(out.songs)
    by_work = next((r for r in (*recs, *other) if box["works"].get(r["id"])), None)
    works = box["works"][by_work["id"]] if by_work else []
    own = by_work in recs
    link.work, composers, lyricists, writers, spoken = _work(works)
    link.recording = recs[0]["id"] if recs else ""
    credited = list(dict.fromkeys(mb for r in recs for mb, *_ in r["credit"] if mb not in NOBODY))
    # Language
    if f.get("language"):
        link.language, link.language_way = f["language"], OURS
    elif len(spoken) == 1:
        link.language, link.language_way = next(iter(spoken)), SUNG
    # Film: the name that listeners' files give, and soundtracks of the recordings. If both say the same, the soundtrack has a number.
    found, first = albums(recs), released([*recs, *other])
    known = {people.all[who(mb)].item for mb in (*composers, *credited)} - {""}
    speaks = {link.language} - {"", "Classical", "Other"}
    said, tries = f.get("film", ""), []
    if said:
        tries += [(n, name, y, credit) for n, name, y, credit in found if fold(name) == fold(said)] or [("", said, f.get("year") or first, [])]
    tries += [t for t in found if not said]
    item = number = name = ""
    for number, name, year, credit in tries:
        makers = known | ({people.all[who(mb)].item for mb, *_ in credit if mb not in NOBODY} - {""})
        item = films_.group.get(number) or films_.find(name, [year, first], speaks, makers) if not f.get("foreign") else films_.group.get(number, "")
        if item:
            break
    if not item and tries:
        number, name, *_ = tries[0]
    if name:
        year = films_.year.get(item, 0)
        key = item or number or f"{fold(name)} {f.get('language', '')}"
        if key not in film_at:
            film_at[key] = len(out.films)
            makers = groups(people, [people.get(item=x) for x in films_.parts["composer"].get(item, ())])
            shown = films_.name.get(item) or (said if said and fold(said) == fold(name) else next((g["title"] for r in recs for n, g in r["groups"].items() if n == number), said))
            out.films.append(Film(film_name_shown(shown), year, item, number, makers, key=key))
        link.film = film_at[key]
        link.film_way = ALBUM if number else FILES
        link.group = number
        film = out.films[link.film]
        film.group = film.group or number
        film.songs.add(row)
        if year:
            link.year, link.year_way = year, SHOWN
        spoken_there = {SPOKEN_ITEMS[x] for x in films_.parts["language"].get(item, ()) if x in SPOKEN_ITEMS}
        if not link.language and len(spoken_there) == 1:
            link.language, link.language_way = next(iter(spoken_there)), SPOKEN
    if not link.year and first:
        link.year, link.year_way = first, RELEASED
    # Singers: the names of the site, with their numbers from the credits. Who made the music or the words is no singer, unless alone.
    alias = {fold(n): mb for r in recs for mb, *some in reversed(r["credit"]) for n in some}
    singers = []
    for n in f.get("singers", ()):
        mb = alias.get(fold(n), "")
        if not mb and (some := by_name.get(fold(n))):
            best, many = some.most_common(1)[0]
            mb = best if many >= 0.9 * sum(some.values()) else ""
        k = who(mb) if mb else people.get(name=n)
        if mb:
            p = people.all[k]
            if fold(n) == fold(p.name):
                p.name = n  # as the site writes it
            elif all(fold(n) != fold(x) for x in p.other):
                p.other.append(n)
        singers.append((k, n, fold(n) in alias))
    # Composer
    film_makers = out.films[link.film].composers if link.film >= 0 else []
    here = list({*(who(mb) for mb in credited), *(k for k, *_ in singers)})
    # Another version may have another composer. The recording with most of our names says who is credited.
    ours = {fold(n) for n in f.get("singers", ())}
    best = max((r["credit"] for r in recs), key=lambda credit: len({fold(n) for _, *some in credit for n in some} & ours), default=[])
    credit = next((g[3] for g in found if g[0] == link.group), []) if link.group else []
    makers = [k for k in dict.fromkeys(who(mb) for mb, *_ in credit if mb not in NOBODY) if people.composes(k)]
    ways = {
        (WORK if own else OTHER_WORK): groups(people, [who(mb) for mb in composers]),
        WRITER: groups(people, [who(mb) for mb in writers]),
        ONLY: film_makers if len(film_makers) == 1 else [],
        ONE_OF: groups(people, related(people, film_makers, here)),
        SOUNDTRACK: groups(people, makers) if len(groups(people, makers)) == 1 else [],
        LISTED: [who(mb) for mb, name, shown in best if "music" in (roles().get(plain(name)), roles().get(plain(shown)))],
        NAMED: list(dict.fromkeys(k for k, n, _ in singers if roles().get(plain(n)) == "music")),
    }
    elsewhere = {k for k, rows in made[out.films[link.film].key].items() if rows - {row}} if link.film >= 0 else set()
    left = who_composed(people, ways, elsewhere)
    out.ways[row] = {way: tuple(some) for way, some in left.items()} | {"film year": link.year if link.year_way == SHOWN else 0, "first": first}
    link.composers_way, link.composers = next(iter(left.items()), (0, []))
    if not own and composers and OTHER_WORK not in left:  # the work of another song after all
        link.work, lyricists = "", []
        if link.language_way == SUNG:
            link.language, link.language_way = "", 0
    if link.composers_way == SOUNDTRACK:  # right for three songs in four only, see docs/RESULTS.md. It helps to weigh the others
        link.composers_way, link.composers = 0, []
    link.lyricists = [who(mb) for mb in lyricists]
    crew = {*link.composers, *link.lyricists}
    voices = [s for s in singers if s[0] not in crew and roles().get(plain(s[1])) not in ("music", "words") and not people.only_writes(s[0])] or singers
    link.singers = list(dict.fromkeys(k for k, *_ in voices))
    link.singers_way = CREDIT if voices and all(s[2] for s in voices) else FILES
    return link


_MUSIC_FROM = re.compile(r"\s*[:(\[–-]\s*(?:the\s+)?(?:original\s+)?(?:music|songs)\s+(?:from|inspired)\b.*$", re.I)


def film_name_shown(name: str) -> str:
    """'Rockstar (Original Motion Picture Soundtrack)' -> 'Rockstar', in the letters of the source."""
    name = _MUSIC_FROM.sub("", name) or name
    short = film_name("", name)[0]
    at = plain(name).find(short)
    return name[at : at + len(short)] if short and at >= 0 and len(plain(name)) == len(name) else name


def agreement(g: Graph) -> dict[int, tuple[int, int, int]]:
    """way -> songs where the work names a composer too, how many of them agree in full, and in at least one person."""
    out = {}
    for way in (ONE_OF, LISTED, NAMED, ONLY, WRITER, SOUNDTRACK):
        # Only where this way would have been taken if there were no work
        first = lambda w: next((x for x in w if isinstance(x, int) and x != WORK), 0)  # noqa: E731
        both = [(set(w[WORK]), set(w[way])) for w in g.ways.values() if WORK in w and first(w) == way]
        out[way] = len(both), sum(a == b for a, b in both), sum(bool(a & b) for a, b in both)
    return out


def years_agree(g: Graph) -> dict[str, int]:
    """Songs with a film year and a first release: how far apart are they? It shows how good the years of the other songs are."""
    out = Counter()
    for w in g.ways.values():
        if w["film year"] and w["first"]:
            apart = w["first"] - w["film year"]
            out["songs"] += 1
            out["within a year" if abs(apart) <= 1 else "later" if apart > 0 else "earlier"] += 1
            if w["film year"] < 1990:
                out["before 1990"] += 1
                out["before 1990, within a year"] += abs(apart) <= 1
    return dict(out)
