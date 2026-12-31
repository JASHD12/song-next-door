// The searcher's tools: filters, word search, search by meaning and "often played with", over the song list that the page has anyway.
// They run in the visitor's browser: opening the list alone takes more than the 10 ms that our server has for a whole answer (docs/AI.md).
import { fold } from "../fold.ts";
import type { Library } from "../library.ts";
import { FANS, type Next, PLAYED, SINGER, WORLD } from "../rank.ts";
import type { Meaning } from "./meaning.ts";
import { Names, VERSION } from "./names.ts";
import { NO_NOTS, type Nots } from "./not.ts";
import OCCASIONS from "./occasions.json" with { type: "json" };
import { empty, FIVE, MOODS, type Plan, type Same, type Step, type Voice } from "./shapes.ts";
import { best, joined, Words } from "./words.ts";

/** ask/<version>/moods.json: for each row places in `tags`. An empty list means that we do not know */
export interface MoodFile {
  data: string; tags: string[]; songs: number[][];
  /** One figure for each row, put in by the build: 1 only women sing, 2 only men, 3 both, 0 we do not know it of everybody. Missing: no search by voice */
  voices?: string;
  /** Rows whose year in songs.json is that of a newer film or album, and the years in which the old voice on it made records. Put in by the build too */
  undated?: [row: number, first: number, last: number][];
}

/** Why a song is there. Each one is checked against our facts before it is given out. engine/evals/facts.py checks the same kinds again */
export type Reason =
  | { is: "language" | "film" | "singers" | "composer" | "title"; of: string }
  | { is: "mood"; of: string }
  /** A day of the year: occasions.json, chosen by hand */
  | { is: "occasion"; of: string }
  | { is: "known"; of: "well" | "less" }
  | { is: "voice"; of: Voice }
  | { is: "years"; of: [number, number] }
  | { is: "same film" | "same singer" | "often played with" | "fans also play"; /** Apple number of the other song */ of: number };

/** The music graph: rows that the steps of a plan lead to, or in plain words why they lead nowhere. missing: a name that it does not have */
export type Graph = (steps: Step[]) => Promise<{ rows: number[] } | { say: string; missing?: string }>;
/** What the music graph knows about composers: people.ts. Loaded only for a wish that needs it */
export interface People {
  who: (name: string) => number | null;
  name: (person: number) => string;
  /** Who made the music of this song. Empty: not known */
  composers: (row: number) => readonly number[];
  madeBy: (person: number) => number[];
}
/** Music by one of these, says the graph */
interface Made { people: ReadonlySet<number>; rows: ReadonlySet<number> }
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
  /** The same in the music graph, place by place. null: it is not loaded, or does not have the name */
  made: (Made | null)[];
  films: Set<number> | null;
  notFilms: Set<number>;
  /** Rows, or -1 */
  like: number;
  title: number;
  /** Songs that the visitor tapped as closer to what is meant */
  near: number[];
  /** Moods that a word of the wish stands for: songs that have them come first, and no other song is shut out */
  prefer: readonly string[];
  /** What the wish does not want and the plan has no field for: such songs stay out. avoid: labels that do not go with "hard" or "faster" */
  nots: Nots;
  avoid: readonly string[];
  /** Such a mood is enough by itself: the others of the plan are only what a model takes along with it, see GOES */
  wide: boolean;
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
  /** The name in a step that we do not have */
  missing?: string;
  /** So many songs would fit, but we do not know the voice of everybody on them. They stay out */
  left?: number;
  /** The steps led nowhere, and only the rest of the plan counted */
  loose?: true;
  /** The wish names no language: those of the best songs without the word for rain or a wedding. Only their songs are put first for it */
  home?: ReadonlySet<string>;
}

/** What a model writes down for a rainy evening or a wedding when it forgets our own mood for it */
export const GOES: Record<string, readonly string[]> = {
  rain: ["romantic", "calm"], wedding: ["happy", "party"], holi: ["happy", "party"], diwali: ["happy", "family", "party"], eid: ["happy", "party"], birthday: ["happy", "party", "funny"], navratri: ["party", "happy", "devotional"],
  ganesh: ["devotional", "party"], janmashtami: ["devotional", "happy", "party"], rakhi: ["family", "happy"], christmas: ["happy", "party"], newyear: ["party", "happy"],
  lullaby: ["calm"], mother: ["family"], home: ["family", "sad", "calm"], friends: ["happy", "travel"], bidaai: ["family", "sad", "calm"],
};
const DECADE = 10; // years: two films of one name and one language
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
  private readonly voices: string;
  private readonly undated: ReadonlyMap<number, [first: number, last: number]>;
  private people: People | null = null;
  private days: Map<string, ReadonlySet<number>> | null = null;

  constructor(
    readonly lib: Library,
    moods: MoodFile,
    private readonly words: Words,
    readonly meaning: Meaning | null,
    /** Loads the lists of next songs of these rows into lib.shop.next: `Files.next` */
    private readonly next: (rows: number[]) => Promise<void>,
    private readonly graph: Graph | null = null,
    readonly searches: ReadonlySet<Search> = new Set(["words", "meaning", "played"]),
    /** Gets the music graph. Without it the composers in our own list have to do */
    private readonly load: (() => Promise<People>) | null = null,
  ) {
    const { version } = lib.file;
    if (moods.data !== version || moods.songs.length !== lib.file.songs.length || (meaning && (meaning.data !== version || meaning.songs !== moods.songs.length))) throw new Error("these files belong to different versions of the songs");
    const here = moods.tags.map((tag) => MOODS.indexOf(tag as (typeof MOODS)[number]));
    this.moodsOf = moods.songs.map((tags) => tags.map((t) => here[t] ?? -1).filter((t) => t >= 0));
    this.names = new Names(lib);
    this.voices = searches.has("graph") && moods.voices?.length === moods.songs.length ? moods.voices : "";
    this.undated = new Map(moods.undated?.map(([row, ...sang]) => [row, sang]));
    const seen = new Map<string, number>();
    for (const [, , , , , language] of lib.file.songs) {
      const n = seen.get(language) ?? 0;
      seen.set(language, n + 1);
      this.place.push([n, 0]);
    }
    lib.file.songs.forEach(([, , , , , language], row) => { const p = this.place[row]; if (p) p[1] = p[0] / (seen.get(language) ?? 1); });
  }

  /** Can we search by voice at all? */
  get hears(): boolean { return this.voices !== ""; }
  voice = (row: number): Voice | "both" | null => (["", "woman", "man", "both"] as const)[Number(this.voices[row] ?? 0)] || null;

  /** The year of the recording, 0 if we do not know it. Everything here asks for the year in this way: that of a newer film would be no true reason */
  year = (row: number): number => (this.undated.has(row) ? 0 : this.lib.shop.song(row).year);

  /** Loads the music graph if this plan asks for a composer and our own list has too little. If it does not come, the search goes on without it */
  async ready(plan: Plan): Promise<void> {
    if (this.people || !this.load || !this.searches.has("graph") || this.enough(this.read(plan, [], null))) return;
    this.people = await this.load().catch(() => null);
  }

  moods = (row: number): string[] => (this.moodsOf[row] ?? []).map((t) => MOODS[t] ?? "");
  wellKnown(row: number): boolean | null {
    const [place, share] = this.place[row] ?? [0, 0];
    return place < WELL_LEAST || share < WELL ? true : share >= LESS ? false : null;
  }

  /** Does our own list know the composers of a wish, and five songs by them that surely fit? Then the graph stays out of it: so the assistant was measured */
  private enough(w: Want): boolean {
    const { shop } = this.lib, { plan: p } = w, asked = p.composers.length + (p.same.includes("composer") && w.like >= 0 ? 1 : 0);
    if (!asked) return true;
    if (w.composers.length < asked) return false;
    const seen = new Set<string>(), start = w.like >= 0 ? shop.base(w.like) : null;
    for (let row = 0; row < shop.shipped && seen.size < FIVE; row++) {
      const base = shop.base(row), open = base !== start && this.meant(row, w, false) && this.open(row, w);
      if (open && !open.length) seen.add(base);
    }
    return seen.size >= FIVE;
  }

  /** Finds the names of a plan in our list, and in the music graph if the list is not enough */
  understand(plan: Plan, near: number[] = [], prefer: readonly string[] = [], nots: Nots = NO_NOTS, avoid: readonly string[] = []): Want {
    const want = this.read(plan, near, null);
    return { ...(this.people && !this.enough(want) ? this.read(plan, near, this.people) : want), prefer, nots, avoid, wide: prefer.some((hint) => plan.moods.every((m) => m === hint || GOES[hint]?.includes(m))) };
  }
  private read(plan: Plan, near: number[], people: People | null): Want {
    const { shop } = this.lib, { music } = this.names, missing: string[] = [], unknown: Same[] = [];
    const sets = (names: string[], find: (name: string) => number[]) => names.flatMap((name) => {
      const got = find(name);
      if (!got.length) missing.push(name);
      return got.length ? [new Set(got)] : [];
    });
    const made: (Made | null)[] = [], composers: Set<number>[] = [];
    const by = (who: readonly number[]): Made | null => (people && who.length ? { people: new Set(who), rows: new Set(who.flatMap(people.madeBy)) } : null);
    for (const name of plan.composers) {
      // Our list knows more ways to write a name, the graph more composers: also those who sing more than they compose
      const [first, ...others] = this.names.composer(name), who = people?.who(first === undefined ? name : (this.lib.places.singers[first] ?? "")) ?? null;
      if (first === undefined && who === null) { missing.push(name); continue; }
      composers.push(new Set(first === undefined ? [] : [first, ...others]));
      made.push(who === null ? null : by([who]));
    }
    // Nobody misses a name that must not come up
    const all = (names: string[], find: (name: string) => number[]) => new Set(names.flatMap(find));
    const films = sets(plan.films, this.names.film);
    const want: Want = {
      plan, near, prefer: [], nots: NO_NOTS, avoid: [], wide: false, missing, unknown, from: plan.from, to: plan.to, oneOf: null,
      singers: sets(plan.singers, this.names.singer), notSingers: all(plan.notSingers, this.names.singer), composers, made,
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
      else if (what === "year" && this.year(want.like)) want.from = want.to = this.year(want.like);
      else if (what === "singer" || what === "composer") {
        const who = start.singers.filter((k) => music.has(k) === (what === "composer"));
        const them = what === "singer" && !who.length ? start.singers : who, more = what === "composer" ? by(people?.composers(want.like) ?? []) : null;
        if (!them.length && !more) unknown.push(what);
        else if (what === "singer") want.oneOf = new Set(them);
        else { want.composers.push(new Set(them)); want.made.push(more); }
      } else unknown.push(what);
    }
    return want;
  }

  /** The list tells films apart by their names alone, and Premam is one film in Malayalam and another in Telugu. So the year has to be the same too, or the language and nearly the time: an old soundtrack is often listed with the year when it came out again */
  oneFilm(a: number, b: number): boolean {
    const { shop } = this.lib, one = shop.song(a), two = shop.song(b), [from, to] = [this.year(a), this.year(b)];
    return one.film >= 0 && one.film === two.film && ((from > 0 && from === to) || (one.language === two.language && !(from && to && Math.abs(from - to) >= DECADE)));
  }

  /** false: it does not fit. Else what our facts leave open, mostly nothing */
  open(row: number, w: Want): Open[] | false {
    return w.plan.voice && this.voice(row) !== w.plan.voice ? false : this.fits(row, w);
  }
  /** The same without the voice */
  private fits(row: number, w: Want): Open[] | false {
    const s = this.lib.shop.song(row), { plan: p } = w, open: Open[] = [];
    const has = (set: Set<number>) => s.singers.some((k) => set.has(k));
    if ((p.clean && s.explicit) || w.nots.songs?.includes(this.lib.shop.base(row))) return false;
    const moods = w.nots.moods.length || w.avoid.length ? this.moods(row) : [];
    if (moods.some((m) => w.nots.moods.includes(m) || w.avoid.includes(m))) return false;
    if (w.films && (!w.films.has(s.film) || (w.like >= 0 && p.same.includes("film") && !this.oneFilm(row, w.like)))) return false;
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
      const year = this.year(row), sang = this.undated.get(row), meets = (first: number, last: number) => last >= w.from && (!w.to || first <= w.to);
      // The wish must meet the year that the card names, or the time of the old voice. engine/evals/facts.py judges the same way
      if (sang && !meets(s.year, s.year) && !meets(...sang)) return false;
      if (!year) {
        if (empty({ ...p, from: 0, to: 0 }) && !w.near.length) return false; // nothing else speaks for it either
        open.push("years");
      }
      else if (year < w.from || (w.to && year > w.to)) return false;
    }
    for (const [from, to] of w.nots.years) {
      const year = this.year(row);
      if (year >= from && year <= to && year) return false;
      if (!year && !open.includes("years")) open.push("years");
    }
    if (w.composers.length && !w.composers.every((set, i) => has(set) || w.made[i]?.rows.has(row))) {
      // Somebody else is named as composer: no. Nobody is: we do not know
      if (s.singers.some((k) => this.names.music.has(k)) || (w.made.some(Boolean) && this.people?.composers(row).length)) return false;
      open.push("composer");
    }
    if (p.known) {
      const well = this.wellKnown(row);
      if (well === null) open.push("known");
      else if (well !== (p.known === "well")) return false;
    }
    if (p.moods.length && !this.moods(row).some((m) => p.moods.includes(m)) && !(w.wide && this.prefers(row, w))) {
      // Its known moods are other ones. A word in the title may still say more than they do, such as "Maa" for a song about mothers
      if (this.moodsOf[row]?.length && !p.words) return false;
      open.push("mood");
    } else if (w.nots.moods.length && !this.moodsOf[row]?.length) open.push("mood"); // it may be just what is not wanted
    return open;
  }

  /** Does a song have this mood, or does it belong to this day? */
  stands(row: number, hint: string): boolean {
    this.days ??= new Map(Object.entries(OCCASIONS).map(([day, songs]) => [day, new Set(songs.map(([title = "", film = ""]) => this.names.song(title, film)))]));
    return this.days.get(hint)?.has(row) ?? this.moods(row).includes(hint);
  }
  prefers = (row: number, w: Want): boolean => w.prefer.some((hint) => this.stands(row, hint));
  /** 2: it has the mood that a word of the wish stands for and one of the plan. 1: only the first. 0: neither */
  first(row: number, w: Want, home?: Found["home"]): number {
    const moods = this.moods(row);
    return !this.prefers(row, w) || (home && !home.has(this.lib.shop.song(row).language) && !w.prefer.some((hint) => hint in OCCASIONS)) ? 0 : !w.plan.moods.length || moods.some((m) => w.plan.moods.includes(m) && !w.prefer.includes(m)) ? 2 : 1;
  }
  /** Do these singers sing in this film at all? */
  sungIn(w: Want): boolean {
    const { shop } = this.lib;
    for (let row = 0; row < shop.shipped; row++) { const s = shop.song(row); if (w.films?.has(s.film) && w.singers.every((set) => s.singers.some((k) => set.has(k)))) return true; }
    return false;
  }

  /** International songs come only when somebody asks for them, and remixes and the like too, or if there is hardly anything else */
  private meant(row: number, w: Want, versions: boolean): boolean {
    const { shop } = this.lib, s = shop.song(row), { plan: p } = w;
    if (s.language === WORLD && !this.prefers(row, w) && !p.languages.includes(WORLD) && !w.singers.length && !w.oneOf && !w.films && !w.composers.length && !(w.like >= 0 && shop.song(w.like).language === WORLD)) return false;
    return versions || !VERSION.test(s.title);
  }

  /**
   * The steps of a plan. The graph never hears of the voice: it knows only its own singers, and a card often names more people than those.
   * So our figures decide about the songs at the end. A voice before further steps can't be decided there, and is refused.
   */
  private async walk(steps: Step[], graph: Graph): Promise<{ rows: number[]; left: number } | { say: string; missing?: string }> {
    const voices = steps.filter((s) => s["keep"] === "voice"), after = steps.slice(steps.findIndex((s) => s["keep"] === "voice"));
    if (voices.some((s) => s["is"] !== "woman" && s["is"] !== "man") || (voices.length && after.some((s) => "to" in s))) return { say: "" };
    const got = await graph(steps.filter((s) => !voices.includes(s)));
    if (!("rows" in got) || !voices.length) return "rows" in got ? { ...got, left: 0 } : got;
    const rows = got.rows.filter((row) => { const v = this.voice(row); return voices.every((s) => v !== null && (v === s["is"] || (v === "both" && s["only"] !== true))); });
    return rows.length ? { rows, left: got.rows.filter((row) => this.voice(row) === null).length } : { say: "" };
  }

  /** All searches, joined by place. vector: the wish as the model sees it, null without the search by meaning */
  async find(w: Want, vector: ArrayLike<number> | null): Promise<Found> {
    const { shop } = this.lib, { plan: p } = w, on = (s: Search) => this.searches.has(s);
    let steps: Set<number> | null = null, loose = false, left = 0, unheard = 0;
    if (p.steps.length && this.graph && on("graph")) {
      const got = await this.walk(p.steps, this.graph);
      if ("rows" in got) [steps, unheard] = [new Set(got.rows), got.left];
      // The rest of the plan may still say enough. If it says nothing, no song is better than any song
      else if (empty({ ...p, steps: [] })) return { rows: [], doubt: new Map(), sure: 0, open: 0, say: got.say, ...(got.missing ? { missing: got.missing } : {}) };
      else loose = true;
    }
    const starts = [...(w.like >= 0 ? [w.like] : []), ...(w.title >= 0 ? [w.title] : []), ...w.near];
    if (starts.length && on("played")) await this.next(starts);

    const known = new Set(starts.map((row) => shop.base(row)));
    const pool = new Map<number, Open[]>();
    const fill = (versions: boolean) => {
      left = 0;
      for (let row = 0; row < shop.shipped; row++) {
        if ((steps && !steps.has(row)) || !this.meant(row, w, versions) || known.has(shop.base(row))) continue;
        const open = this.open(row, w);
        if (open) pool.set(row, open);
        else if (p.voice && this.voice(row) === null && this.fits(row, w)) left++;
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
    // Beside a song to start from, the word of the wish is one search among others. Without one its songs stand first
    if (w.prefer.length && starts.length) lists.push([[...pool.keys()].filter((row) => this.prefers(row, w)).slice(0, PLENTY), 1]);
    // The songs for a day of the year are few, and seldom among the best known
    else if (w.prefer.some((hint) => hint in OCCASIONS)) lists.push([[...pool.keys()].filter((row) => this.prefers(row, w)), 1]);
    left ||= unheard;
    const rows = best(joined(lists)), sure = surely.length;
    const right = rows.filter((row) => !pool.get(row)?.length), maybe = rows.filter((row) => pool.get(row)?.length);
    // A song without a known mood that several searches found stays where it is: the mood is a hint, the rest are facts
    const facts = (row: number) => !(pool.get(row) ?? []).some((o) => o !== "mood");
    const order = p.moods.length ? [...rows.filter(facts), ...rows.filter((r) => !facts(r))] : [...right, ...maybe];
    // "Haldi songs" in English: the word changes the order among the languages that would have come without it, and does not bring those of the whole country
    const usual = w.prefer.length && !starts.length && !p.languages.length ? order.filter((row) => !p.moods.length || this.moods(row).some((m) => p.moods.includes(m))).slice(0, FIVE) : [];
    const home = usual.length ? new Set(usual.map((row) => shop.song(row).language)) : undefined;
    const top = (w.prefer.length && !starts.length ? [...order].sort((a, b) => this.first(b, w, home) - this.first(a, w, home)) : order).slice(0, PLENTY);
    if (w.title >= 0) top.unshift(w.title);
    return { rows: top, doubt: new Map([...pool].filter(([, o]) => o.length)), sure: sure + (w.title >= 0 ? 1 : 0), open: pool.size - sure, say: "", ...(left ? { left } : {}), ...(loose ? { loose } : {}), ...(home ? { home } : {}) };
  }

  /** Who sings on most of these songs, or made their music. Our own list first, and the graph if the list says too little. "": not known */
  async who(rows: readonly number[], what: "singer" | "composer"): Promise<string> {
    const { shop, places } = this.lib, count = new Map<string, number>(), add = (name: string) => { if (name) count.set(name, (count.get(name) ?? 0) + 1); }, top = () => [...count].sort((a, b) => b[1] - a[1])[0];
    for (const row of rows) for (const k of shop.song(row).singers) if (this.names.music.has(k) === (what === "composer")) add(places.singers[k] ?? "");
    if (what === "composer" && (top()?.[1] ?? 0) * 2 < rows.length && this.load && this.searches.has("graph")) {
      this.people ??= await this.load().catch(() => null);
      const { people } = this;
      if (people) { count.clear(); for (const row of rows) for (const person of people.composers(row)) add(people.name(person)); }
    }
    return top()?.[0] ?? "";
  }
  /** The last year of which we have songs, and never one that is still to come */
  newest = (today: number): number => { let last = 0; for (let row = 0; row < this.lib.shop.shipped; row++) { const y = this.year(row); if (y > last && y <= today) last = y; } return last; };
  isHindi = (row: number): boolean => ONE_SPEECH.has(this.lib.shop.song(row).language);
  /** Songs of these languages: do we have any at all? */
  speaks = (languages: readonly string[]): boolean => this.lib.file.songs.some(([, , , , , language], row) => row < this.lib.shop.shipped && languages.includes(language));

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
      else if (this.oneFilm(row, other)) out.push({ is: "same film", of });
      else if (why === SINGER || s.singers.some((k) => from.singers.includes(k))) out.push({ is: "same singer", of });
    }
    who([...w.singers, w.oneOf], "singers");
    who(w.composers, "composer");
    if (!out.some((r) => r.is === "composer")) {
      const k = w.made.flatMap((m) => (m?.rows.has(row) ? (this.people?.composers(row) ?? []).filter((x) => m.people.has(x)) : []))[0];
      // Music by a group that this person belongs to: the group has the name on the song
      const group = k === undefined && w.made.some((m) => m?.rows.has(row)) ? this.people?.composers(row)[0] : k;
      if (group !== undefined) out.push({ is: "composer", of: this.people?.name(group) ?? "" });
    }
    if (p.voice && this.voice(row) === p.voice) out.push({ is: "voice", of: p.voice });
    if (w.films?.has(s.film)) out.push({ is: "film", of: places.films[s.film] ?? "" });
    for (const of of w.prefer) if (of in OCCASIONS && this.stands(row, of)) out.push({ is: "occasion", of });
    for (const of of this.moods(row)) if (p.moods.includes(of) || w.prefer.includes(of)) out.push({ is: "mood", of });
    if (p.languages.includes(s.language)) out.push({ is: "language", of: s.language });
    const year = this.year(row);
    if ((w.from || w.to) && year && year >= w.from && (!w.to || year <= w.to)) out.push({ is: "years", of: [w.from || year, w.to || year] });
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
