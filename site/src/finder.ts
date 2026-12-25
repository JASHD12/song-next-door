// The song finder: which songs fit a language, some decades, a singer, how well known they are, and no versions, all at once.
// Every question is one entry of QUESTIONS, so a new one, such as moods, needs an entry here and a control in finder.tsx.
import { myPage } from "./address.ts";
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { decadeFor } from "./lists.ts";
import { tidy } from "./mine.ts";
import { isVersion } from "./versions.ts";
import { buttonLanguages, languageName } from "./words.ts";

/** What the visitor has chosen. Everything is "", 0 or false until then */
export interface Wish {
  /** Its code in songs.json */
  language: string;
  /** The first years of the first and of the last decade. Either may be 0: from the beginning, or until today */
  from: number;
  to: number;
  /** The name as we write it */
  singer: string;
  known: "" | "well" | "less";
  /** No remixes and other versions */
  plain: boolean;
}
export const NOTHING: Wish = { language: "", from: 0, to: 0, singer: "", known: "", plain: false };

/** So much of the songs of a language, from the top and from the end of our own order of popularity */
const WELL = 1 / 4;
const LESS = 1 / 2;

/** What does not change while the page is open, worked out when it is first asked for */
interface Facts {
  /** From 0, the best-known song of its language, up to 1. By row */
  place: number[];
  /** Rows of the songs with the same title, read up to the row `read` */
  twins: Map<string, number[]>;
  read: number;
  /** By row: is it a version of another song? Known up to the row `judged` */
  versions: Map<number, boolean>;
  judged: number;
}
const known = new WeakMap<Library, Facts>();
function factsOf(lib: Library): Facts {
  let facts = known.get(lib);
  if (!facts) {
    const { shop } = lib;
    const place: number[] = [];
    const languages = new Map<string, number[]>();
    for (let row = 0; row < shop.shipped; row++) add(languages, shop.song(row).language, row);
    for (const rows of languages.values()) for (const [i, row] of rows.entries()) place[row] = i / rows.length;
    known.set(lib, (facts = { place, twins: new Map(), read: 0, versions: new Map(), judged: 0 }));
  }
  return facts;
}
const add = (all: Map<string, number[]>, key: string, row: number) => { const rows = all.get(key); if (rows) rows.push(row); else all.set(key, [row]); };

/**
 * Finds out which of the next songs are versions of others. true: all are done. On a cheap phone all of them together take a second, so the
 * page does it in small pieces. Whoever asks for songs without versions before that waits for the rest at once.
 */
export function learnVersions(lib: Library, most: number): boolean {
  const facts = factsOf(lib);
  const { shop } = lib;
  for (; most > 0 && facts.read < shop.shipped; most--) add(facts.twins, shop.base(facts.read), facts.read++);
  for (; most > 0 && facts.judged < shop.shipped; most--) version(lib, facts.judged++);
  return facts.judged === shop.shipped;
}

const version = (lib: Library, row: number): boolean => {
  const { twins, versions } = factsOf(lib);
  let is = versions.get(row);
  if (is === undefined) versions.set(row, (is = isVersion(lib, row, (base) => twins.get(base) ?? [])));
  return is;
};

/** One thing that the visitor can choose. name: in the sentence "Without the years 40 songs fit". fits: undefined while nothing is chosen */
interface Question { name: (lib: Library, wish: Wish) => string; none: Partial<Wish>; fits: (lib: Library, wish: Wish) => ((row: number) => boolean) | undefined }
const QUESTIONS: Question[] = [
  {
    name: (lib, { language }) => `the language ${languageName(lib, language)}`,
    none: { language: "" },
    fits: ({ shop }, { language }) => (language ? (row) => shop.song(row).language === language : undefined),
  },
  {
    name: () => "the years",
    none: { from: 0, to: 0 },
    // A song whose year we do not know fits no years
    fits: (lib, { from, to }) => (from || to ? (row) => { const decade = decadeFor(lib, row); return decade > 0 && decade >= from && decade <= (to || Infinity); } : undefined),
  },
  {
    name: (_, { singer }) => singer,
    none: { singer: "" },
    fits: ({ places, shop }, { singer }) => {
      const at = singer ? places.singers.indexOf(singer) : -1;
      return singer ? (row) => shop.song(row).singers.includes(at) : undefined;
    },
  },
  {
    name: (_, { known }) => `“${known === "well" ? "Well known" : "Less known"}”`,
    none: { known: "" },
    // The songs of Apple's charts came after our order was made. They have no place in it
    fits: (lib, { known }) => {
      const { place } = factsOf(lib);
      return known ? (row) => { const at = place[row]; return at !== undefined && (known === "well" ? at < WELL : at >= 1 - LESS); } : undefined;
    },
  },
  {
    name: () => "“No remixes and other versions”",
    none: { plain: false },
    fits: (lib, { plain }) => {
      if (plain) learnVersions(lib, Infinity);
      return plain ? (row) => !version(lib, row) : undefined;
    },
  },
];

/** The rows of all songs that fit, best known first, as in the library. Whoever asks for less known ones gets the least known first: the others stand in the middle, and many know them */
export function found(lib: Library, wish: Wish): number[] {
  const all = QUESTIONS.map(({ fits }) => fits(lib, wish)).filter((fits) => fits !== undefined);
  const rows = lib.shop.songs.map((_, row) => row).filter((row) => all.every((fits) => fits(row)));
  return wish.known === "less" ? rows.reverse() : rows;
}

/**
 * What the two fields for the years say together. Whoever chooses one decade in the first means only that one, and the second makes it longer.
 * Its 0 is "until today". A choice that was longer stays so, as long as its end is not before its beginning.
 */
export function yearsFrom({ from, to }: Wish, next: number): Pick<Wish, "from" | "to"> {
  if (!next) return { from: 0, to: 0 };
  const longer = from !== to && (to === 0 ? from > 0 : to > next);
  return { from: next, to: longer ? to : next };
}

/** A way out when nothing fits. names: what goes. songs: so many fit then */
export interface Way { names: string[]; wish: Wish; songs: number }

/**
 * Which answer rules out most? The one without which most songs fit. If no single one helps, the fewest that do together.
 * There is always a way, because without any answer all songs fit.
 */
export function wayOut(lib: Library, wish: Wish): Way {
  const asked = QUESTIONS.filter(({ fits }) => fits(lib, wish));
  const without = (some: Question[]): Way => {
    const next = some.reduce((wish, { none }) => ({ ...wish, ...none }), wish);
    return { names: some.map(({ name }) => name(lib, wish)), wish: next, songs: found(lib, next).length };
  };
  const some = asked.reduce<Question[][]>((sets, one) => [...sets, ...sets.map((set) => [...set, one])], [[]]);
  for (let size = 1; size < asked.length; size++) {
    const best = some.filter((set) => set.length === size).map(without).sort((a, b) => b.songs - a.songs)[0];
    if (best?.songs) return best;
  }
  return without(asked);
}

/** Has the visitor chosen anything? */
export const chosen = (lib: Library, wish: Wish): boolean => QUESTIONS.some(({ fits }) => fits(lib, wish));

const decade = (text: string | null) => { const year = /^(19|20)\d\d$/.test(text ?? "") ? Number(text) : 0; return year - (year % 10); };

/** The choice as an address, which can be shared. Its words are none of those that lead to other pages: see asked() in address.ts */
export function finderPage({ language, from, to, singer, known, plain }: Wish): string {
  const all = { in: language, from: from && String(from), to: to && String(to + 9), by: singer, known, versions: plain && "no" };
  const words = Object.entries(all).filter(([, word]) => word) as [string, string][];
  return `${myPage("finder")}${words.length ? `&${new URLSearchParams(words)}` : ""}`;
}

/** What an address asks for. It may come from anywhere: what we do not know is left out, and a singer whom we do not have is told. */
export function wishOf(lib: Library, search: string): Wish & { stranger: string } {
  const words = new URLSearchParams(search);
  const [language = "", by = "", known = ""] = ["in", "by", "known"].map((word) => words.get(word) ?? "");
  const [from, to] = [decade(words.get("from")), decade(words.get("to"))];
  const singer = tidy(by, 100);
  const have = lib.places.singers.includes(singer);
  return {
    language: buttonLanguages(lib).some(([code]) => code === language) ? language : "",
    ...(from && to && from > to ? { from: to, to: from } : { from, to }),
    singer: have ? singer : "",
    known: known === "well" || known === "less" ? known : "",
    plain: words.get("versions") === "no",
    stranger: have ? "" : singer,
  };
}

/** The decades to choose from, oldest first: those of which we have more than a song or two */
export function decadesIn(lib: Library, least = 20): number[] {
  const songs = new Map<number, number>();
  for (let row = 0; row < lib.shop.shipped; row++) {
    const at = decadeFor(lib, row);
    songs.set(at, (songs.get(at) ?? 0) + 1);
  }
  return [...songs].filter(([at, count]) => at && count >= least).map(([at]) => at).sort((a, b) => a - b);
}

export interface Singer { name: string; /** Of these so many fit the other answers */ songs: number }

/** Singers and composers with a word that begins like this, those first with most songs that fit the other answers. */
export function singersLike(lib: Library, wish: Wish, text: string, most = 5): Singer[] {
  const asked = fold(text);
  if (!asked) return [];
  const songs = new Map<number, number>();
  for (const row of found(lib, { ...wish, singer: "" })) for (const singer of lib.shop.song(row).singers) songs.set(singer, (songs.get(singer) ?? 0) + 1);
  const all: Singer[] = [];
  const once = new Set<string>();
  for (const [at, name] of lib.places.singers.entries()) {
    if (once.has(name) || !name.split(/\s+/).some((_, i, words) => fold(words.slice(i).join(" ")).startsWith(asked))) continue;
    once.add(name);
    all.push({ name, songs: songs.get(at) ?? 0 });
  }
  return all.sort((a, b) => b.songs - a.songs).slice(0, most);
}
