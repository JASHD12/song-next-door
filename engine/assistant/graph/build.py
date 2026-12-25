"""Joins the answers of fetch.py with our songs. Every link gets the way it was found, and the ways are ordered by how
often they agree with the best one (`agreement`, printed by the step `build` and written to docs/RESULTS.md).

Three rules:
- Nothing from Apple. Films, years and languages come from the facts of `label.open_facts`, not from songs.json.
- Nothing is guessed. A film with two composers does not say who made a song, so the song gets none from there.
- "Woman" and "man" are what Wikidata states. Nothing is ever read from a name.
"""

from __future__ import annotations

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
    ("wikidata film", "a composer of the film who is credited on the recording"),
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
)
WORK, WRITER, ONLY, ONE_OF, SOUNDTRACK, LISTED, CREDIT, FILES, SHOWN, RELEASED, ALBUM, SUNG, SPOKEN, OURS = range(1, 15)
WOMAN, MAN = {"Q6581072", "Q1052281"}, {"Q6581097", "Q2449503"}
JOBS = {"Q36834", "Q1198887", "Q1415090", "Q2643890"}  # composer, music director, film score composer, vocal composer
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

    def get(self, mb: str = "", item: str = "", name: str = "") -> int:
        if mb and not item:
            fits = self.items.get(mb) or []
            item = fits[0] if len(fits) == 1 else ""
        if item and not mb:
            fits = (self.about.get(item) or {}).get("mb", [])
            mb = fits[0] if len(fits) == 1 else ""
        keys = [k for k in (mb, item) if k] or ["name " + fold(name)]
        k = next((self.at[x] for x in keys if x in self.at), None)
        if k is None:
            facts = self.about.get(item) or {}
            said = set(facts.get("p21", ()))
            voice = "w" if said and said <= WOMAN else "m" if said and said <= MAN else ""
            shown = name or next(iter(facts.get("name", ())), "")
            k = len(self.all)
            self.all.append(Person(shown, mb, item, voice, [n for n in (*facts.get("name", ()), *facts.get("other", ())) if fold(n)]))
        for x in keys:
            self.at.setdefault(x, k)
        return k

    def composes(self, k: int) -> bool:
        p = self.all[k]
        return bool(JOBS & set((self.about.get(p.item) or {}).get("job", ()))) or roles().get(plain(p.name)) == "music"


class Films:
    def __init__(self, got: dict) -> None:
        self.year: dict[str, int] = {}
        self.name: dict[str, str] = {}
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
                    self.by_name[fold(x)].add(item)
                if what in self.parts and x.startswith("Q"):
                    self.parts[what][item].append(x)
                if what == "group":
                    self.group[x] = item
        self.by_name = {k: {i for i in v if i in self.name} for k, v in self.by_name.items()}

    def find(self, name: str, year: int, languages: set[str], people: set[str]) -> str:
        """The item of a film with this name, or "" if it is not clear which one. year: of the first release that we know.

        A shared composer settles it. Otherwise the film must fit in language and year, and be the only one that does.
        """
        fits = sorted(self.by_name.get(fold(name), ()))
        near = [i for i in fits if not year or -1 <= year - self.year[i] <= 2]
        sure = [i for i in fits if people & set(self.parts["composer"].get(i, ()))]
        if len(sure) > 1:
            sure = [i for i in sure if i in near]
        if len(sure) == 1:
            return sure[0]
        speaks = {i: {SPOKEN_ITEMS.get(x, x) for x in self.parts["language"].get(i, ())} for i in fits}
        ok = [i for i in fits if not languages or not speaks[i] or _close(speaks[i], languages)]
        # With another composer than the credited one it may still be the film, if the year says so too.
        ok = [i for i in ok if i in near] if year else ok
        return ok[0] if len(ok) == 1 and (year or len(fits) == 1) else ""


def _close(a: set[str], b: set[str]) -> bool:
    """Hindi and Urdu films name either."""
    both = {"Hindi", "Urdu"}
    return bool(a & b) or bool(a & both and b & both)


def _year(date: str) -> int:
    return int(date[:4]) if date[:4].isdigit() else 0


def _same_song(fact: dict, rec: dict) -> bool:
    ours = {fold(n) for n in fact.get("singers", ())}
    theirs = {fold(n) for _, *names in rec["credit"] for n in names}
    a, b = base_title(fact["title"]), base_title(rec["title"])
    return bool(ours & theirs) or a == b


def albums(recs: list[tuple[str, dict]]) -> list[tuple[str, str, int, list]]:
    """Soundtracks that hold the recordings: number, film name, year, credit. The earliest first; collections stay out."""
    out = {}
    for _, r in recs:
        for number, g in r["groups"].items():
            if "Soundtrack" in g["kinds"] and "Compilation" not in g["kinds"] and not COLLECTION.search(plain(g["title"])):
                out[number] = (number, film_name("", g["title"])[0], _year(g["date"]), g["credit"])
    return sorted(out.values(), key=lambda g: (g[2] or 9999, g[0]))


def released(recs: list[tuple[str, dict]]) -> int:
    """The first year, unless the first release is a collection: then the song is older than that."""
    first = min((r["date"] for _, r in recs if _year(r["date"])), default="")
    kinds = [g["kinds"] for _, r in recs for g in r["groups"].values() if g["date"] and g["date"][:4] == first[:4]]
    return _year(first) if first and any("Compilation" not in k for k in kinds) else 0


def _work(works: list[dict]) -> tuple[str, list[str], list[str], list[str], set[str]]:
    """Number, composers, lyricists, writers (as MusicBrainz numbers) and languages of the works of one recording."""
    said: dict[str, list[str]] = defaultdict(list)
    for w in works:
        for what, mb, _ in w["people"]:
            if mb not in said[what] and mb not in NOBODY:
                said[what].append(mb)
    spoken = {LANGUAGE.get(x, x) for w in works for x in w["languages"] if x not in ("zxx", "mul", "und", "mis", "qaa")}
    return works[0]["id"] if works else "", said["composer"], said["lyricist"], said["writer"], spoken


def groups(people: People, some: list[int]) -> list[int]:
    """Vishal Dadlani and Shekhar Ravjiani together are "Vishal-Shekhar", if that group is known here."""
    out = list(some)
    for k, p in enumerate(people.all):
        if len(p.members) > 1 and set(p.members) <= set(out):
            out = [k, *(x for x in out if x not in p.members)]
    return list(dict.fromkeys(out))


def build(facts: list[dict], box: dict[str, dict], order: tuple[int, ...] = ()) -> Graph:
    order = order or (WORK, ONE_OF, LISTED, ONLY, SOUNDTRACK, WRITER)
    films_, people = Films(box["films"]), People(box["items"], box["people"])
    recs_of, names = [], {}
    for f in facts:
        recs = [(i, r) for i in f.get("mbids", ()) if (r := box["recordings"].get(i) or box["moved"].get(i))]
        recs += [(i, r) for i, r in (box["named"].get(f"{f['title']}|{next(iter(f.get('singers', ())), '')}") or {}).items()] if not recs else []
        recs = [(r.get("id", i), r) for i, r in recs if _same_song(f, r)]
        recs_of.append(recs)
        for _, r in recs:
            names |= {mb: name for mb, name, _ in r["credit"]}
            for g in r["groups"].values():
                names |= {mb: name for mb, name, _ in g["credit"]}
    for some in box["works"].values():
        names |= {mb: name for w in some or () for _, mb, name in w["people"]}
    who = lambda mb: people.get(mb=mb, name=names.get(mb, ""))  # noqa: E731
    # A credited name leads to one artist nearly always. Where a song has no recording, the name alone may use that.
    by_name: dict[str, Counter] = defaultdict(Counter)
    for recs in recs_of:
        for _, r in recs:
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
    out = Graph(people.all, [], [])
    film_at: dict[str, int] = {}
    for f, recs in zip(facts, recs_of, strict=True):
        out.songs.append(_song(f, recs, films_, people, who, by_name, box, film_at, out, order))
    return out


def _song(f, recs, films_: Films, people: People, who, by_name, box, film_at, out: Graph, order) -> Link:
    link = Link()
    row = len(out.songs)
    works = next((w for i, _ in recs if (w := box["works"].get(i))), [])
    link.work, composers, lyricists, writers, spoken = _work(works)
    link.recording = next((i for i, _ in recs if box["works"].get(i)), recs[0][0] if recs else "")
    credited = list(dict.fromkeys(mb for _, r in recs for mb, *_ in r["credit"] if mb not in NOBODY))
    # Language
    if f.get("language"):
        link.language, link.language_way = f["language"], OURS
    elif len(spoken) == 1:
        link.language, link.language_way = next(iter(spoken)), SUNG
    # Film: the name that listeners' files give, and soundtracks of the recordings. If both say the same, the soundtrack has a number.
    found, first = albums(recs), released(recs)
    known = {people.all[who(mb)].item for mb in (*composers, *credited)} - {""}
    speaks = {link.language} - {"", "Classical", "Other"}
    said, tries = f.get("film", ""), []
    if said:
        tries += [(n, name, y, credit) for n, name, y, credit in found if fold(name) == fold(said)] or [("", said, f.get("year") or first, [])]
    tries += [t for t in found if not said]
    item = number = name = ""
    for number, name, year, credit in tries:
        makers = known | ({people.all[who(mb)].item for mb, *_ in credit if mb not in NOBODY} - {""})
        item = films_.group.get(number) or films_.find(name, year, speaks, makers) if not f.get("foreign") else films_.group.get(number, "")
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
            shown = films_.name.get(item) or (
                said if said and fold(said) == fold(name) else next((g["title"] for _, r in recs for n, g in r["groups"].items() if n == number), said)
            )
            out.films.append(Film(film_name_shown(shown), year, item, number, makers))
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
    # Composer
    film_makers = out.films[link.film].composers if link.film >= 0 else []
    here = [who(mb) for mb in credited]
    credit = next((g[3] for g in found if g[0] == link.group), []) if link.group else []
    makers = [k for k in dict.fromkeys(who(mb) for mb, *_ in credit if mb not in NOBODY) if people.composes(k)]
    ways = {
        WORK: groups(people, [who(mb) for mb in composers]),
        WRITER: groups(people, [who(mb) for mb in writers]),
        ONLY: film_makers if len(film_makers) == 1 else [],
        ONE_OF: [k for k in film_makers if k in here or set(people.all[k].members) & set(here)] if len(film_makers) > 1 else [],
        SOUNDTRACK: groups(people, makers) if len(groups(people, makers)) == 1 else [],
        LISTED: [k for k in here if roles().get(plain(people.all[k].name)) == "music"],
    }
    out.ways[row] = {way: tuple(some) for way, some in ways.items() if some} | {"film year": link.year if link.year_way == SHOWN else 0, "first": first}
    for way in order:
        if ways[way]:
            link.composers, link.composers_way = ways[way], way
            break
    link.lyricists = [who(mb) for mb in lyricists]
    # Singers: the names of the site, with their numbers from the credits. Who made the music or the words is no singer, unless alone.
    alias = {fold(n): mb for _, r in recs for mb, *some in reversed(r["credit"]) for n in some}
    singers = []
    for n in f.get("singers", ()):
        mb = alias.get(fold(n), "")
        if not mb and (some := by_name.get(fold(n))):
            best, many = some.most_common(1)[0]
            mb = best if many >= 0.9 * sum(some.values()) else ""
        k = who(mb) if mb else people.get(name=n)
        if mb:
            people.all[k].name = n  # as the site writes it
        singers.append((k, n, fold(n) in alias))
    crew = {*link.composers, *link.lyricists}
    voices = [s for s in singers if s[0] not in crew and roles().get(plain(s[1])) not in ("music", "words")] or singers
    link.singers = list(dict.fromkeys(k for k, *_ in voices))
    link.singers_way = CREDIT if voices and all(s[2] for s in voices) else FILES
    return link


def film_name_shown(name: str) -> str:
    """ "Rockstar (Original Motion Picture Soundtrack)" -> "Rockstar", in the letters of the source."""
    short = film_name("", name)[0]
    at = plain(name).find(short)
    return name[at : at + len(short)] if short and at >= 0 and len(plain(name)) == len(name) else name


def agreement(g: Graph) -> dict[int, tuple[int, int, int]]:
    """way -> songs where the work names a composer too, how many of them agree in full, and in at least one person."""
    out = {}
    for way in (WRITER, ONLY, ONE_OF, SOUNDTRACK, LISTED):
        both = [(set(w[WORK]), set(w[way])) for w in g.ways.values() if WORK in w and way in w]
        out[way] = len(both), sum(a == b for a, b in both), sum(bool(a & b) for a, b in both)
    return out
