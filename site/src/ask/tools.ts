// The searcher's tools: filters, word search, search by meaning and "often played with", over the song list that the page has anyway.
// They run in the visitor's browser: opening the list alone takes more than the 10 ms that our server has for a whole answer (docs/AI.md).
import { fold } from "../fold.ts";
import type { Library } from "../library.ts";
import { FANS, FILM, type Next, PLAYED, SINGER, WORLD } from "../rank.ts";
import type { Meaning } from "./meaning.ts";
import { Names, VERSION } from "./names.ts";
import { FIVE, MOODS, type Plan, type Same, type Step } from "./shapes.ts";
import { best, joined, Words } from "./words.ts";

/** ask/<version>/moods.json: for each row places in `tags`. An empty list means that we do not know */
export interface MoodFile { data: string; tags: string[]; songs: number[][] }

/** Why a song is there. Each one is checked against our facts before it is given out. engine/evals/facts.py checks the same kinds again */
export type Reason =
  | { is: "language" | "film" | "singers" | "composer" | "title"; of: string }
  | { is: "mood"; of: string }
  | { is: "known"; of: "well" | "less" }
  | { is: "years"; of: [number, number] }
  | { is: "same film" | "same singer" | "often played with" | "fans also play"; /** Apple number of the other song */ of: number };

/** The place for the music graph: rows that its steps lead to, or in plain words why they lead nowhere. */
export type Graph = (steps: Step[]) => Promise<{ rows: number[] } | { say: string }>;
/** The kinds of search that are on, so that they can be compared: settings.ts */
export const SEARCHES = ["words", "meaning", "played", "graph"] as const;
export type Search = (typeof SEARCHES)[number];

/** A plan with every name found in our list */
export interface Want {
  plan: Plan;
  from: number;
  to: number;
  /** One set for each name: a song must have somebody of every set */
  singers: Set<number>[];
  /** One of them is enough */
  oneOf: Set<number> | null;
  notSingers: Set<number>;
  composers: Set<number>[];
  films: Set<number> | null;
  notFilms: Set<number>;
  /** Rows, or -1 */
  like: number;
  title: number;
  /** Songs that the visitor tapped as closer to what is meant */
  near: number[];
  /** Names in the wish that our list does not have */
  missing: string[];
  /** What we do not know about the song to start from */
  unknown: Same[];
}

/** Which facts leave open if a song fits */
export type Open = "language" | "years" | "composer" | "known" | "mood";

export interface Found {
  /** Best first. Songs that surely fit stand before the others */
  rows: number[];
  doubt: Map<number, Open[]>;
  /** So many songs fit for sure, and so many may */
  sure: number;
  open: number;
  /** Why nothing was found, if the music graph knows it */
  say: string;
}

const PLENTY = 200; // songs that are handed on
const WELL = 0.1, WELL_LEAST = 100, LESS = 0.25; // of the songs of a language
const ONE_SPEECH = new Set(["hi", "ur"]); // one spoken language, and lists put a singer in the one or the other
// Weights for joining, from docs/ask-results.json: words 1, meaning 1, filters 4, and 0.3 of that when the wish has words that they do not know
const FILTERS = 4, BESIDE = 0.3;

export class Tools {
  readonly names: Names;
  /** Row -> its place in its language, 0 is the best known, and the share of that language that is better known */
  private readonly place: [place: number, share: number][] = [];
  private readonly moodsOf: number[][];

  constructor(
    readonly lib: Library,
    moods: MoodFile,
    private readonly words: Words,
    readonly meaning: Meaning | null,
    /** Loads the lists of next songs of these rows into lib.shop.next: `Files.next` */
    private readonly next: (rows: number[]) => Promise<void>,
    private readonly graph: Graph | null = null,
    readonly searches: ReadonlySet<Search> = new Set(["words", "meaning", "played"]),
  ) {
    const { version } = lib.file;
    if (moods.data !== version || moods.songs.length !== lib.file.songs.length || (meaning && (meaning.data !== version || meaning.songs !== moods.songs.length))) throw new Error("these files belong to different versions of the songs");
    const here = moods.tags.map((tag) => MOODS.indexOf(tag as (typeof MOODS)[number]));
    this.moodsOf = moods.songs.map((tags) => tags.map((t) => here[t] ?? -1).filter((t) => t >= 0));
    this.names = new Names(lib);
    const seen = new Map<string, number>();
    for (const [, , , , , language] of lib.file.songs) {
      const n = seen.get(language) ?? 0;
      seen.set(language, n + 1);
      this.place.push([n, 0]);
    }
    lib.file.songs.forEach(([, , , , , language], row) => { const p = this.place[row]; if (p) p[1] = p[0] / (seen.get(language) ?? 1); });
  }

  moods = (row: number): string[] => (this.moodsOf[row] ?? []).map((t) => MOODS[t] ?? "");
  wellKnown(row: number): boolean | null {
    const [place, share] = this.place[row] ?? [0, 0];
    return place < WELL_LEAST || share < WELL ? true : share >= LESS ? false : null;
  }

  /** Finds the names of a plan in our list */
  understand(plan: Plan, near: number[] = []): Want {
    const { shop } = this.lib, { music } = this.names, missing: string[] = [], unknown: Same[] = [];
    const sets = (names: string[], find: (name: string) => number[]) => names.flatMap((name) => {
      const got = find(name);
      if (!got.length) missing.push(name);
      return got.length ? [new Set(got)] : [];
    });
    // Nobody misses a name that must not come up
    const all = (names: string[], find: (name: string) => number[]) => new Set(names.flatMap(find));
    const films = sets(plan.films, this.names.film);
    const want: Want = {
      plan, near, missing, unknown, from: plan.from, to: plan.to, oneOf: null,
      singers: sets(plan.singers, this.names.singer), notSingers: all(plan.notSingers, this.names.singer), composers: sets(plan.composers, this.names.composer),
      films: films.length ? new Set(films.flatMap((s) => [...s])) : null, notFilms: all(plan.notFilms, this.names.film),
      like: plan.like ? this.names.song(plan.like, plan.by) : -1, title: plan.title ? this.names.song(plan.title, plan.by) : -1,
    };
    // "Songs of that film" and "the film of that song": models write the name into both fields. If we have it as one of them, that is what was meant
    const twin = plan.like ? missing.findIndex((n) => plan.films.includes(n) && fold(n) === fold(plan.like)) : -1;
    if (twin >= 0 && want.like >= 0) missing.splice(twin, 1);
    if (plan.like && want.like < 0 && !(want.films && plan.films.some((f) => fold(f) === fold(plan.like)))) missing.push(plan.like);
    if (plan.title && want.title < 0) missing.push(plan.title);
    if (want.like < 0) return want;
    const start = shop.song(want.like);
    for (const what of plan.same) {
      if (what === "film" && start.film >= 0) want.films = new Set([start.film]);
      else if (what === "year" && start.year) want.from = want.to = start.year;
      else if (what === "singer" || what === "composer") {
        const who = start.singers.filter((k) => music.has(k) === (what === "composer"));
        const people = what === "singer" && !who.length ? start.singers : who;
        if (!people.length) unknown.push(what);
        else if (what === "singer") want.oneOf = new Set(people);
        else want.composers.push(new Set(people));
      } else unknown.push(what);
    }
    return want;
  }

  /** false: it does not fit. Else what our facts leave open, mostly nothing */
  open(row: number, w: Want): Open[] | false {
    const s = this.lib.shop.song(row), { plan: p } = w, open: Open[] = [];
    const has = (set: Set<number>) => s.singers.some((k) => set.has(k));
    if (p.clean && s.explicit) return false;
    if (w.films && !w.films.has(s.film)) return false;
    if (w.notFilms.has(s.film) || has(w.notSingers)) return false;
    if (!w.singers.every(has) || (w.oneOf && !has(w.oneOf))) return false;
    if (p.languages.length && !p.languages.includes(s.language)) {
      if (s.language && !(ONE_SPEECH.has(s.language) && p.languages.some((l) => ONE_SPEECH.has(l)))) return false;
      open.push("language");
    }
    if (p.notLanguages.length) {
      if (p.notLanguages.includes(s.language)) return false;
      if (!s.language || (ONE_SPEECH.has(s.language) && p.notLanguages.some((l) => ONE_SPEECH.has(l)))) open.push("language");
    }
    if (w.from || w.to) {
      if (!s.year) open.push("years");
      else if (s.year < w.from || (w.to && s.year > w.to)) return false;
    }
    if (w.composers.length && !w.composers.every(has)) {
      // Somebody else is named as composer: no. Nobody is: we do not know
      if (s.singers.some((k) => this.names.music.has(k))) return false;
      open.push("composer");
    }
    if (p.known) {
      const well = this.wellKnown(row);
      if (well === null) open.push("known");
      else if (well !== (p.known === "well")) return false;
    }
    if (p.moods.length && !this.moods(row).some((m) => p.moods.includes(m))) {
      // Its known moods are other ones. A word in the title may still say more than they do, such as "Maa" for a song about mothers
      if (this.moodsOf[row]?.length && !p.words) return false;
      open.push("mood");
    }
    return open;
  }

  /** International songs come only when somebody asks for them, and remixes and the like too, or if there is hardly anything else */
  private meant(row: number, w: Want, versions: boolean): boolean {
    const { shop } = this.lib, s = shop.song(row), { plan: p } = w;
    if (s.language === WORLD && !p.languages.includes(WORLD) && !w.singers.length && !w.oneOf && !w.films && !w.composers.length && !(w.like >= 0 && shop.song(w.like).language === WORLD)) return false;
    return versions || !VERSION.test(s.title);
  }

  /** All searches, joined by place. vector: the wish as the model sees it, null without the search by meaning */
  async find(w: Want, vector: ArrayLike<number> | null): Promise<Found> {
    const { shop } = this.lib, { plan: p } = w, on = (s: Search) => this.searches.has(s);
    let steps: Set<number> | null = null;
    if (p.steps.length && this.graph && on("graph")) {
      const got = await this.graph(p.steps);
      if ("say" in got) return { rows: [], doubt: new Map(), sure: 0, open: 0, say: got.say };
      steps = new Set(got.rows);
    }
    const starts = [...(w.like >= 0 ? [w.like] : []), ...(w.title >= 0 ? [w.title] : []), ...w.near];
    if (starts.length && on("played")) await this.next(starts);

    const known = new Set(starts.map((row) => shop.base(row)));
    const pool = new Map<number, Open[]>();
    const fill = (versions: boolean) => {
      for (let row = 0; row < shop.shipped; row++) {
        if ((steps && !steps.has(row)) || !this.meant(row, w, versions) || known.has(shop.base(row))) continue;
        const open = this.open(row, w);
        if (open) pool.set(row, open);
      }
    };
    fill(!p.original && VERSION.test(p.words));
    if (pool.size < FIVE && !p.original) fill(true);
    const inside = (rows: number[]) => rows.filter((row) => pool.has(row));
    const lists: [number[], number][] = [];
    if (p.moods.length) {
      const count = new Map<number, number>();
      for (const row of pool.keys()) {
        const n = this.moods(row).filter((m) => p.moods.includes(m)).length;
        if (n) count.set(row, n);
      }
      lists.push([best(count, PLENTY), FILTERS * (p.words ? BESIDE : 1)]);
    }
    // Among songs that fit equally well the best known come first. Who asks for a mood or for "like …" wants more than that
    const surely = [...pool].filter(([, o]) => !o.length).map(([row]) => row), perhaps = [...pool].filter(([, o]) => o.length).map(([row]) => row);
    lists.push([[...surely, ...perhaps].slice(0, PLENTY), p.moods.length || p.taste || (w.like >= 0 && !p.same.length) || w.near.length ? 0.2 : FILTERS]);
    if (p.words && on("words")) lists.push([inside(best(this.words.find(p.words))).slice(0, PLENTY), p.taste ? 1 : FILTERS]);
    if (on("played")) for (const row of starts) lists.push([inside((shop.next.get(row) ?? []).map(([r]) => r)), p.same.length ? 1 : FILTERS]);
    if (this.meaning && on("meaning")) {
      const byMeaning = (v: ArrayLike<number>, weight: number) => {
        const near = this.meaning?.near(v);
        if (near) lists.push([[...pool.keys()].sort((a, b) => (near[b] ?? 0) - (near[a] ?? 0) || a - b).slice(0, PLENTY), weight]);
      };
      if (vector && (p.taste || p.moods.length || p.words)) byMeaning(vector, 1);
      for (const row of starts) byMeaning(this.meaning.of(row), 1);
    }
    const rows = best(joined(lists)), sure = surely.length;
    const right = rows.filter((row) => !pool.get(row)?.length), maybe = rows.filter((row) => pool.get(row)?.length);
    // A song without a known mood that several searches found stays where it is: the mood is a hint, the rest are facts
    const facts = (row: number) => !(pool.get(row) ?? []).some((o) => o !== "mood");
    const order = p.moods.length ? [...rows.filter(facts), ...rows.filter((r) => !facts(r))] : [...right, ...maybe];
    const top = order.slice(0, PLENTY);
    if (w.title >= 0) top.unshift(w.title);
    return { rows: top, doubt: new Map([...pool].filter(([, o]) => o.length)), sure: sure + (w.title >= 0 ? 1 : 0), open: pool.size - sure, say: "" };
  }

  /** What is true about a song and has to do with the wish, the strongest first. Never empty */
  reasons(row: number, w: Want): Reason[] {
    const { shop, places, file } = this.lib, s = shop.song(row), { plan: p } = w, out: Reason[] = [];
    const who = (sets: (Set<number> | null)[], is: "singers" | "composer") => {
      for (const set of sets) {
        const k = s.singers.find((x) => set?.has(x));
        if (k !== undefined) out.push({ is, of: places.singers[k] ?? "" });
      }
    };
    if (row === w.title) out.push({ is: "title", of: s.title.split(/[^\p{L}\p{M}\p{N}]+/u).find(Boolean) ?? "" });
    for (const other of [w.like, w.title, ...w.near]) {
      if (other < 0 || other === row) continue;
      const why = (shop.next.get(other) ?? []).find(([r]: Next) => r === row)?.[2], from = shop.song(other), of = from.id;
      if (why === PLAYED) out.push({ is: "often played with", of });
      else if (why === FANS) out.push({ is: "fans also play", of });
      else if (why === FILM || (s.film >= 0 && s.film === from.film)) out.push({ is: "same film", of });
      else if (why === SINGER || s.singers.some((k) => from.singers.includes(k))) out.push({ is: "same singer", of });
    }
    who([...w.singers, w.oneOf], "singers");
    who(w.composers, "composer");
    if (w.films?.has(s.film)) out.push({ is: "film", of: places.films[s.film] ?? "" });
    for (const of of this.moods(row)) if (p.moods.includes(of)) out.push({ is: "mood", of });
    if (p.languages.includes(s.language)) out.push({ is: "language", of: s.language });
    if ((w.from || w.to) && s.year && s.year >= w.from && (!w.to || s.year <= w.to)) out.push({ is: "years", of: [w.from || s.year, w.to || s.year] });
    if (p.known && this.wellKnown(row) === (p.known === "well")) out.push({ is: "known", of: p.known });
    if (!out.length) {
      const mood = this.moods(row)[0];
      if (mood) out.push({ is: "mood", of: mood });
      else if (this.wellKnown(row)) out.push({ is: "known", of: "well" });
      else if (s.language && file.languages[s.language]) out.push({ is: "language", of: s.language });
    }
    return out;
  }
}

/** Word search over the song list. rest: called every now and then, so that the page can answer taps, see openLibrary */
export async function openWords(lib: Library, rest?: () => Promise<void>): Promise<Words> {
  const words = new Words(), { file } = lib;
  for (const [i, [, title, film, singers]] of file.songs.entries()) {
    words.add({ title, film: film < 0 ? "" : (file.films[film]?.[0] ?? ""), names: singers.map((k) => file.singers[k] ?? "") });
    if (rest && i % 500 === 499) await rest();
  }
  return words.finish();
}
