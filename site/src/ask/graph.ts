// The music graph: a question in steps over songs, films, people, years and languages. The same as
// engine/assistant/graph/steps.py, line by line; check/graph.json keeps both equal. That file explains the steps.
// Nothing in a step is ever run: names are only compared, and a step that is not on the list is refused.
// It runs in the visitor's browser and comes only when a wish needs it: ask/people.ts.
import { bones, fold } from "../fold.ts";
import { type GraphFile, keysOf, type NumberFile } from "./graph-file.ts";
import { baseTitle } from "../rank.ts";

export type Role = "singer" | "composer" | "lyricist";
type Kind = "songs" | "film" | "person" | Role;
type Named = "film" | Role;
export type Step =
  | { from: "film"; is: string; year?: number }
  | { from: "person" | Role; is: string }
  | { from: "song"; is: string }
  | { from: "song"; row: number }
  | { from: "songs" }
  | { to: "songs" | Named }
  | { keep: "years"; before?: number; after?: number }
  | { keep: "language"; is: string }
  | { keep: "voice"; is: "woman" | "man"; only?: boolean }
  | { keep: Named; is: string; year?: number }
  | { drop: Named; is: string; year?: number };

export interface PathLink {
  what: string;
  from: string;
  to: string;
  source: string;
  number: string;
  says: string;
}
export type Shown = Record<string, unknown>;
export type Why = "bad step" | "unknown name" | "several" | "too many" | "nothing";
export type Answer =
  | { ok: true; kind: Kind; count: number; found: (Shown & { path: PathLink[] })[]; unknown: Record<string, number> }
  | { ok: false; why: Why; step: number; say: string; names: Shown[] };

const MOST_STEPS = 8, MOST_TEXT = 120, MOST_SONGS = 50, MOST_MIDDLE = 60, MOST_NAMES = 6;
const CLEAR = 10; // a name shared by two people means the one with ten times as many songs, else we ask back
const ROLES: readonly Role[] = ["singer", "composer", "lyricist"];
const NAMED = ["film", ...ROLES];
const ALLOWED = { from: ["film", "person", ...ROLES, "song", "songs"], to: ["songs", ...NAMED], keep: ["years", "language", "voice", ...NAMED], drop: NAMED };
const FIRST_YEAR = 1900, LAST_YEAR = 2100;
const VOICES: Record<string, number> = { woman: 1, man: 2 };
const FILM = 0, FILM_WAY = 1, SINGERS = 2, SINGERS_WAY = 3, COMPOSERS = 4, COMPOSERS_WAY = 5, LYRICISTS = 6, YEAR = 7, YEAR_WAY = 8, LANGUAGE = 9, LANGUAGE_WAY = 10;
const AT = { singer: SINGERS, composer: COMPOSERS, lyricist: LYRICISTS } as const;
const BY_WORK = 1; // place in "ways": lyricists are only known from works

/** what, kind and place of the one end, kind and place of the other, row or -1, way */
type Link = [what: string, kind: Kind, i: number, to: Kind | "year" | "language", k: number, row: number, way: number];
type Now = Map<number, Link[]>;
type Loose = Record<string, unknown>;

class Refused extends Error {
  constructor(readonly why: Why, readonly step: number, readonly say: string, readonly names: Shown[] = []) {
    super(say);
  }
}

const add = <K, V>(map: Map<K, V[]>, key: K, value: V) => {
  const at = map.get(key);
  if (at) at.push(value);
  else map.set(key, [value]);
};
const setNew = <K, V>(map: Map<K, V>, key: K, value: () => V) => {
  if (!map.has(key)) map.set(key, value());
};
const byNumber = (a: number, b: number) => a - b;
const count = (unknown: Record<string, number>, what: string, missing: number) => {
  if (missing) unknown[what] = (unknown[what] ?? 0) + missing;
};
const numbered = (some: Record<string, string>) => Object.fromEntries(Object.entries(some).filter(([, v]) => v));
const beside = (unknown: Record<string, number>) =>
  Object.entries(unknown).map(([what, n]) => ` For ${n} songs we do not know: ${what}.`).join("");

export class Music {
  private readonly songsOf: Record<Role, number[][]>;
  private readonly filmSongs: number[][];
  /** The groups that somebody is a member of */
  private readonly groups: number[][];
  private readonly filmAt = new Map<string, number[]>();
  private readonly filmOtherAt = new Map<string, number[]>();
  private readonly personAt = new Map<string, number[]>();
  private readonly otherAt = new Map<string, number[]>();
  private titled: Map<string, number[]> | null = null;
  /** `ask` gives several namesakes back. `rows` has nobody to choose, so it takes the one with most songs, as names.ts does */
  private asksBack = true;

  /** numbers: null if nobody asks for a path: they are the larger file. titles: of songs.json, in its order. keys: the folded names, if the build has made them */
  constructor(private readonly body: GraphFile, private readonly numbers: NumberFile | null, private readonly titles: string[], keys = keysOf(body)) {
    if ((numbers && body.data !== numbers.data) || body.songs.length !== titles.length || keys.people.length !== body.people.length || keys.films.length !== body.films.length) throw new Error("these files belong to different versions of the songs");
    const empty = () => body.people.map((): number[] => []);
    this.songsOf = { singer: empty(), composer: empty(), lyricist: empty() };
    this.filmSongs = body.films.map(() => []);
    this.groups = empty();
    body.songs.forEach((s, row) => {
      if (s[FILM] >= 0) this.filmSongs[s[FILM]]!.push(row);
      for (const role of ROLES) for (const k of s[AT[role]]) this.songsOf[role][k]!.push(row);
    });
    body.people.forEach(([, , , members], k) => members.forEach((m) => this.groups[m]!.push(k)));
    keys.films.forEach((name, i) => add(this.filmAt, name, i));
    keys.otherFilms.forEach((other, i) => { for (const n of other) add(this.filmOtherAt, n, i); });
    keys.people.forEach((name, k) => add(this.personAt, name, k));
    keys.otherPeople.forEach((other, k) => { for (const n of other) add(this.otherAt, n, k); });
  }

  /** Only a step that begins with the name of a song needs it */
  private get titleAt(): Map<string, number[]> {
    if (!this.titled) {
      const all = (this.titled = new Map<string, number[]>());
      this.titles.forEach((t, row) => add(all, baseTitle(t), row));
    }
    return this.titled;
  }

  // ---- For the search of the assistant: site/src/ask/people.ts

  /** Who has this name in this role. null: nobody */
  who(role: Role, name: string): number | null {
    this.asksBack = false;
    try {
      return this.find(0, { is: name }, role);
    } catch (no) {
      if (no instanceof Refused) return null;
      throw no;
    } finally {
      this.asksBack = true;
    }
  }
  name = (k: number): string => this.body.people[k]?.[0] ?? "";
  /** Places of the people who made the music, none if that is not known */
  composers = (row: number): readonly number[] => this.body.songs[row]?.[COMPOSERS] ?? [];
  /** All rows with music by them, also by the groups that they belong to */
  madeBy = (k: number): number[] => this.workOf("composer", k);

  /** Rows that the steps lead to, all of them, without the paths. unknown: as in `ask` */
  rows(steps: unknown): { ok: true; rows: number[]; unknown: Record<string, number> } | { ok: false; why: Why; /** the name that is not known */ name: string } {
    this.asksBack = false;
    try {
      const some = checked(steps, this.body.languages), at = this.run(some);
      const now = at.kind === "songs" ? at.now : this.to(some.length, at.kind, at.now, "songs", at.unknown)[1];
      return { ok: true, rows: [...now.keys()], unknown: at.unknown };
    } catch (no) {
      if (!(no instanceof Refused)) throw no;
      const is = no.why === "unknown name" && Array.isArray(steps) ? (steps[no.step] as Loose | undefined)?.["is"] : "";
      return { ok: false, why: no.why, name: typeof is === "string" ? is : "" };
    } finally {
      this.asksBack = true;
    }
  }

  // ---- What people see of a thing

  /** The songs of a person in this role, "person" for any. Those of the groups that the person belongs to count. */
  private workOf(role: Kind, k: number): number[] {
    const roles = role === "person" ? ROLES : [role as Role];
    return [...new Set(roles.flatMap((r) => [k, ...this.groups[k]!].flatMap((one) => this.songsOf[r][one]!)))].sort(byNumber);
  }

  private film(i: number): Shown {
    const [item, group] = this.numbers?.films[i] ?? ["", ""];
    const [name, year] = this.body.films[i]!;
    return { name, songs: this.filmSongs[i]!.length, ...(year ? { year } : {}), ...numbered({ wikidata: item, "musicbrainz release-group": group }) };
  }

  private person(k: number): Shown {
    const [item, artist] = this.numbers?.people[k] ?? ["", ""];
    return { name: this.body.people[k]![0], songs: this.workOf("person", k).length, ...numbered({ wikidata: item, "musicbrainz artist": artist }) };
  }

  private song(row: number): Shown {
    const s = this.body.songs[row]!;
    const out: Shown = { row, title: this.titles[row], singers: s[SINGERS].map((k) => this.body.people[k]![0]) };
    if (s[FILM] >= 0) out["film"] = this.body.films[s[FILM]]![0];
    if (s[YEAR]) out["year"] = s[YEAR];
    return out;
  }

  private show = (kind: Kind, i: number): Shown => (kind === "songs" ? this.song(i) : kind === "film" ? this.film(i) : this.person(i));

  private nameOf = (kind: string, i: number): string =>
    kind === "songs" ? this.titles[i]! : kind === "film" ? this.body.films[i]![0] : this.body.people[i]![0];

  /** Where a link of a song comes from. The number belongs to the kind of thing that the source names. */
  private source(row: number, way: number) {
    const [source, says] = this.body.ways[way]!;
    const [recording, work, group] = this.numbers?.songs[row] ?? ["", "", ""];
    const film = this.body.songs[row]![FILM];
    let number = "";
    if (source === "musicbrainz recording") number = recording;
    if (source === "musicbrainz work") number = work;
    if (source === "musicbrainz release-group") number = group;
    if (source === "wikidata film" && film >= 0) number = this.numbers?.films[film]?.[0] ?? "";
    return { source, number, says };
  }

  private link([what, kind, i, to, k, row, way]: Link): PathLink {
    const out = { what, from: this.nameOf(kind, i), to: to === "year" ? String(k) : to === "language" ? this.body.languages[k]! : this.nameOf(to, k) };
    if (what === "woman" || what === "man") return { ...out, to: what, source: "wikidata person", number: this.numbers?.people[i]?.[0] ?? "", says: "sex or gender" };
    if (row < 0) return { ...out, source: "wikidata film", number: this.numbers?.films[i]?.[0] ?? "", says: "composer of the film" };
    return { ...out, ...this.source(row, way) };
  }

  // ---- Names

  /** What a step means by "is". One place, or a clear answer why not. */
  private find(n: number, step: Loose, kind: Kind | "song"): number {
    const typed = step["is"] as string;
    const key = fold(typed);
    if (kind === "song") {
      const fits = key ? (this.titleAt.get(baseTitle(typed)) ?? []) : [];
      if (!fits.length) throw new Refused("unknown name", n, `No song here is called "${typed}".`, this.like(kind, key));
      if (fits.length > 1) throw new Refused("several", n, `${fits.length} songs are called "${typed}". Take one by its row.`, fits.slice(0, MOST_NAMES).map((i) => this.song(i)));
      return fits[0]!;
    }
    if (kind === "film") {
      let fits = key ? (this.filmAt.get(key) ?? this.filmOtherAt.get(key) ?? []) : [];
      if ("year" in step) fits = fits.filter((i) => this.body.films[i]![1] === step["year"]);
      if (!fits.length) throw new Refused("unknown name", n, `No film here is called "${typed}"` + ("year" in step ? ` from ${step["year"]}.` : "."), this.like(kind, key));
      if (fits.length > 1 && !this.asksBack) return fits.reduce((a, b) => (this.filmSongs[b]!.length > this.filmSongs[a]!.length ? b : a));
      if (fits.length > 1) throw new Refused("several", n, `${fits.length} films are called "${typed}". Add the year.`, fits.slice(0, MOST_NAMES).map((i) => this.film(i)));
      return fits[0]!;
    }
    const size = (k: number) => this.workOf(kind, k).length;
    let fits = key ? (this.personAt.get(key) ?? []).filter(size) : [];
    if (!fits.length && key) fits = [...new Set(this.otherAt.get(key) ?? [])].filter(size);
    if (!fits.length) throw new Refused("unknown name", n, `No ${kind} here is called "${typed}".`, this.like(kind, key));
    fits = [...fits].sort((a, b) => size(b) - size(a) || a - b);
    if (fits.length > 1 && this.asksBack && size(fits[0]!) < CLEAR * size(fits[1]!)) throw new Refused("several", n, `${fits.length} people are called "${typed}".`, fits.slice(0, MOST_NAMES).map((k) => this.person(k)));
    return fits[0]!;
  }

  /** Names that come near: one holds the other, or only the vowels differ. */
  private like(kind: Kind | "song", key: string): Shown[] {
    if (key.length < 3) return [];
    const frame = bones(key);
    const near = (map: Map<string, number[]>) =>
      [...map].filter(([name]) => (name.includes(key) || (name.length >= 5 && key.includes(name)) || bones(name) === frame) && name !== "");
    if (kind === "song") return near(this.titleAt).slice(0, MOST_NAMES).map(([, rows]) => this.song(rows[0]!));
    if (kind === "film") {
      const some = near(this.filmAt).flatMap(([, at]) => at).sort((a, b) => this.filmSongs[b]!.length - this.filmSongs[a]!.length || a - b);
      return some.slice(0, MOST_NAMES).map((i) => this.film(i));
    }
    const some = near(this.personAt).flatMap(([, at]) => at).map((k) => [this.workOf(kind, k).length, k] as const).filter(([size]) => size);
    return some.sort(([a, i], [b, k]) => b - a || i - k).slice(0, MOST_NAMES).map(([, k]) => this.person(k));
  }

  // ---- Steps

  /** Never fails on what a model wrote: a bad step gives { ok: false, why, step, say, names }. */
  ask(steps: unknown, most = 20): Answer {
    try {
      return this.walk(checked(steps, this.body.languages), Math.max(1, Math.min(most, MOST_SONGS)));
    } catch (no) {
      if (no instanceof Refused) return { ok: false, why: no.why, step: no.step, say: no.say, names: no.names };
      throw no;
    }
  }

  private walk(steps: Loose[], most: number): Answer {
    const { kind, now, unknown } = this.run(steps);
    const found = [...now].slice(0, most).map(([i, path]) => ({ ...this.show(kind, i), path: path.map((x) => this.link(x)) }));
    return { ok: true, kind, count: now.size, found, unknown };
  }

  private run(steps: Loose[]): { kind: Kind; now: Now; unknown: Record<string, number> } {
    const first = steps[0]!;
    const unknown: Record<string, number> = {};
    let kind: Kind;
    let now: Now;
    if (first["from"] === "songs") {
      kind = "songs";
      now = new Map(this.body.songs.map((_, row) => [row, []]));
    } else if (first["from"] === "song" && "row" in first) {
      const row = first["row"] as number;
      if (row >= this.body.songs.length) throw new Refused("unknown name", 0, `There is no row ${row}.`);
      kind = "songs";
      now = new Map([[row, []]]);
    } else {
      const from = first["from"] as Kind | "song";
      kind = from === "song" ? "songs" : from;
      now = new Map([[this.find(0, first, from), []]]);
    }
    for (let n = 1; n < steps.length; n++) {
      const step = steps[n]!;
      if ("to" in step) [kind, now] = this.to(n, kind, now, step["to"] as "songs" | Named, unknown);
      else {
        if (kind !== "songs") [kind, now] = this.to(n, kind, now, "songs", unknown);
        now = this.keep(n, now, step, unknown);
      }
      if (!now.size) throw new Refused("nothing", n, "Nothing is left after this step." + beside(unknown));
    }
    return { kind, now, unknown };
  }

  private to(n: number, kind: Kind, now: Now, to: "songs" | Named, unknown: Record<string, number>): [Kind, Now] {
    if (kind === to) return [kind, now];
    const out: Now = new Map();
    const { songs, films } = this.body;
    if (to === "songs") {
      for (const [i, path] of now) {
        if (kind === "film") {
          for (const row of this.filmSongs[i]!) setNew(out, row, () => [...path, ["film", "songs", row, "film", i, row, songs[row]![FILM_WAY]]]);
          continue;
        }
        for (const role of kind === "person" ? ROLES : [kind as Role]) {
          for (const one of [i, ...this.groups[i]!]) {
            for (const row of this.songsOf[role][one]!) setNew(out, row, () => [...path, [role, "songs", row, "singer", one, row, this.wayOf(role, row)]]);
          }
        }
      }
      return [to, new Map([...out].sort(([a], [b]) => a - b))];
    }
    if (kind !== "songs") {
      // What Wikidata says of the film comes first, then its songs.
      if (kind === "film" && to === "composer") {
        for (const [i, path] of now) for (const k of films[i]![2]) setNew(out, k, () => [...path, ["composer", "film", i, "singer", k, -1, 0]]);
      }
      now = this.to(n, kind, now, "songs", unknown)[1];
    }
    let missing = 0;
    for (const [row, path] of now) {
      const s = songs[row]!;
      if (to === "film") {
        if (s[FILM] >= 0) setNew(out, s[FILM], () => [...path, ["film", "songs", row, "film", s[FILM], row, s[FILM_WAY]]]);
        else missing++;
        continue;
      }
      for (const k of s[AT[to]]) setNew(out, k, () => [...path, [to, "songs", row, "singer", k, row, this.wayOf(to, row)]]);
      if (!s[AT[to]].length) missing++;
    }
    count(unknown, to, missing);
    if (out.size > MOST_MIDDLE) throw new Refused("too many", n, `${out.size} different ones. Narrow the songs down first.`);
    if (!out.size) throw new Refused("nothing", n, `No ${to} is known for these songs.`);
    return [to, out];
  }

  private wayOf(what: Named, row: number): number {
    const s = this.body.songs[row]!;
    return what === "film" ? s[FILM_WAY] : what === "singer" ? s[SINGERS_WAY] : what === "composer" ? s[COMPOSERS_WAY] : BY_WORK;
  }

  private keep(n: number, now: Now, step: Loose, unknown: Record<string, number>): Now {
    const what = (step["keep"] ?? step["drop"]) as string;
    const { songs, people, languages } = this.body;
    const out: Now = new Map();
    let missing = 0;
    if (NAMED.includes(what)) {
      const named = what as Named;
      const i = this.find(n, step, named);
      const have = new Set(named === "film" ? this.filmSongs[i]! : this.workOf(named, i));
      for (const [row, path] of now) {
        const s = songs[row]!;
        const empty = named === "film" ? s[FILM] < 0 : !s[AT[named]].length;
        if (have.has(row) === "keep" in step && !empty) {
          out.set(row, "keep" in step ? [...path, [named, "songs", row, named === "film" ? "film" : "singer", i, row, this.wayOf(named, row)]] : path);
        }
        if (empty) missing++;
      }
    } else if (what === "years") {
      const after = (step["after"] as number | undefined) ?? 0, before = (step["before"] as number | undefined) ?? LAST_YEAR + 1;
      for (const [row, path] of now) {
        const s = songs[row]!;
        if (!s[YEAR]) missing++;
        else if (after < s[YEAR] && s[YEAR] < before) out.set(row, [...path, ["year", "songs", row, "year", s[YEAR], row, s[YEAR_WAY]]]);
      }
    } else if (what === "language") {
      for (const [row, path] of now) {
        const s = songs[row]!;
        if (s[LANGUAGE] < 0) missing++;
        else if (languages[s[LANGUAGE]] === step["is"]) out.set(row, [...path, ["language", "songs", row, "language", s[LANGUAGE], row, s[LANGUAGE_WAY]]]);
      }
    } else {
      const is = step["is"] as string, only = Boolean(step["only"]);
      const wanted = VOICES[is]!;
      for (const [row, path] of now) {
        const some = songs[row]![SINGERS];
        const fits = some.filter((k) => people[k]![1] === wanted);
        const other = some.filter((k) => people[k]![1] !== 0 && people[k]![1] !== wanted);
        if (fits.length && (!only || fits.length === some.length)) {
          out.set(row, [...path, ...(only ? fits : fits.slice(0, 1)).map((k): Link => [is, "singer", k, "singer", k, -1, 0])]);
        } else if ((fits.length + other.length < some.length && !(only && other.length)) || !some.length) missing++;
      }
    }
    count(unknown, what, missing);
    return out;
  }
}

/** Only the steps of the list, with only their own fields. Everything else is refused, not repaired. */
function checked(steps: unknown, languages: string[]): Loose[] {
  if (!Array.isArray(steps) || !steps.length) throw new Refused("bad step", 0, "Send a list of steps.");
  if (steps.length > MOST_STEPS) throw new Refused("bad step", MOST_STEPS, `At most ${MOST_STEPS} steps.`);
  steps.forEach((step: unknown, n) => {
    const bad = (say: string) => new Refused("bad step", n, say);
    if (typeof step !== "object" || step === null || Array.isArray(step)) throw bad("A step is an object.");
    const s = step as Loose;
    const what = (["from", "to", "keep", "drop"] as const).find((w) => Object.hasOwn(s, w));
    if (!what || (what === "from") !== (n === 0)) throw bad('The first step says "from", each later one "to", "keep" or "drop".');
    const value = s[what];
    const allowed: readonly string[] = ALLOWED[what];
    if (typeof value !== "string" || !allowed.includes(value)) throw bad(`"${what}" can be: ${allowed.join(", ")}.`);
    const fields = Object.keys(s).filter((k) => k !== what).sort().join(" and ") || "nothing else";
    const needs =
      what === "to" || value === "songs" ? ["nothing else"]
      : value === "years" ? ["before", "after", "after and before"]
      : value === "voice" ? ["is", "is and only"]
      : value === "film" ? ["is", "is and year"]
      : value === "song" ? ["is", "row"]
      : ["is"];
    if (!needs.includes(fields)) throw bad(`"${value}" goes with: ${needs.join(" or ")}.`);
    const is = s["is"];
    if ("is" in s && !(typeof is === "string" && is.trim() && [...is.trim()].length <= MOST_TEXT)) throw bad(`"is" is a text of up to ${MOST_TEXT} letters.`);
    for (const year of ["before", "after", "year"]) {
      const y = s[year];
      if (year in s && !(Number.isInteger(y) && FIRST_YEAR <= (y as number) && (y as number) <= LAST_YEAR)) throw bad(`"${year}" is a year.`);
    }
    if ("row" in s && !(Number.isInteger(s["row"]) && (s["row"] as number) >= 0)) throw bad('"row" is a whole number.');
    if ("only" in s && typeof s["only"] !== "boolean") throw bad('"only" is true or false.');
    if (value === "voice" && !Object.hasOwn(VOICES, is as string)) throw bad('"voice" is woman or man.');
    if (value === "language" && !languages.includes(is as string)) throw bad(`We know these languages: ${languages.join(", ")}.`);
  });
  const all = steps as Loose[];
  if (all[0]!["from"] === "songs" && (all.length === 1 || "to" in all[1]!)) throw new Refused("bad step", 1, 'After all songs comes a "keep".');
  return all;
}
