// Songs that belong together: in one language, of one decade, by one singer, from one film, or lately on Apple's chart.
// Best known first, as in the library.
import { type Asked, bestList, filmList, languageList, type My, singerList } from "./address.ts";
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { baseTitle, type Song, WORLD } from "./rank.ts";
import type { ChartSong } from "./types.ts";
import { buttonLanguages, languageName } from "./words.ts";

/** A link to a list beside this one. turn: to an earlier or a later decade */
export interface Near { text: string; to: string; turn?: "earlier" | "later" }

/** The order of every list but one, in the words of the page */
export const BEST = "best known first";
/** order: what the list says about its order, if it is not BEST. about: one more line under the title */
export interface List { title: string; rows: number[]; order?: string; about?: string; near?: Near[] }

const rowsWith = (lib: Library, fits: (song: Song, row: number) => boolean) => lib.shop.songs.map((_, row) => row).filter((row) => fits(lib.shop.song(row), row));

const decadeOf = (year: number) => year - (year % 10);
/** Nobody sings so many years before the rest of their songs */
const LONG = 12;
const byRow = new WeakMap<Library, number[]>();

/**
 * The decade of every song in songs.json, by row. 0: its year is not known, or can't be right. Films share their names with older ones,
 * and some songs have the year of the older one: "Right Here Right Now" (2005) came with 1963. It shows when we know enough other songs
 * by its singers, and all of them began much later. A tenth of those others may have such a year too.
 */
function decades(lib: Library): number[] {
  const before = byRow.get(lib);
  if (before) return before;
  const songs = lib.shop.songs.slice(0, lib.shop.shipped);
  const years = lib.places.singers.map((): number[] => []);
  for (const { singers, year } of songs) if (year) for (const singer of singers) years[singer]?.push(year);
  const began = years.map((all) => (all.length > 4 ? all.sort((a, b) => a - b)[Math.floor((all.length - 1) / 10) + 1] : undefined));
  const found = songs.map(({ singers, year }) => {
    const others = singers.map((singer) => began[singer]).filter((first) => first !== undefined);
    return others.length && others.every((first) => year + LONG <= first) ? 0 : decadeOf(year);
  });
  byRow.set(lib, found);
  return found;
}

/** The first year of the decade of a song, 0 if we can't tell */
export const decadeFor = (lib: Library, row: number): number => decades(lib)[row] ?? decadeOf(lib.shop.song(row).year);

/** So many songs make a list for a decade */
const LEAST = 20;

/**
 * The decades of a language that have a list of their own, oldest first. Only the songs of songs.json count, so that the start page
 * which the build has drawn stays right when the songs of the chart come.
 */
export function decadesOf(lib: Library, code: string): number[] {
  const songs = new Map<number, number>();
  for (const row of code ? lib.shop.popular(code) : []) {
    const decade = decades(lib)[row];
    if (decade && lib.shop.song(row).language === code) songs.set(decade, (songs.get(decade) ?? 0) + 1);
  }
  return [...songs].filter(([, count]) => count >= LEAST).map(([decade]) => decade).sort((a, b) => a - b);
}

/** A language and its decades, for the start view */
export interface Times { code: string; name: string; decades: number[] }

/** The languages with most songs, if there is more than one decade to choose from. */
export const timesOf = (lib: Library, most = 4): Times[] =>
  buttonLanguages(lib).map(([code, name]) => ({ code, name, decades: decadesOf(lib, code) })).filter(({ decades }) => decades.length > 1).slice(0, most);

const inLanguage = (lib: Library, name: string): List => {
  const [code = ""] = Object.entries(lib.file.languages).find(([code, other]) => code && other === name) ?? [];
  const near = decadesOf(lib, code).map((decade) => ({ text: `${decade}s`, to: bestList(code, decade) }));
  return { title: `${name} songs`, rows: rowsWith(lib, ({ language }) => code !== "" && language === code), ...(near.length ? { near } : {}) };
};

/** The way from here leads to the decades before and after, and to all songs of the language. */
const ofDecade = (lib: Library, code: string, decade: number): List | null => {
  const all = decadesOf(lib, code);
  const at = all.indexOf(decade);
  if (at < 0) return null;
  const name = languageName(lib, code);
  const beside = (other: number | undefined, turn: "earlier" | "later"): Near[] => (other ? [{ text: `${other}s`, to: bestList(code, other), turn }] : []);
  return {
    title: `${name} songs of the ${decade}s`,
    rows: rowsWith(lib, ({ language }, row) => language === code && decadeFor(lib, row) === decade),
    near: [...beside(all[at - 1], "earlier"), { text: `All ${name} songs`, to: languageList(name) }, ...beside(all[at + 1], "later")],
  };
};

const withAbout = (lib: Library, title: string, rows: number[]): List => {
  const about = spanOf(rows.map((row) => lib.shop.song(row)), (code) => languageName(lib, code));
  return { title, rows, ...(about ? { about } : {}) };
};

const bySinger = (lib: Library, name: string): List => {
  const singer = lib.places.singers.indexOf(name);
  return withAbout(lib, `Songs by ${name}`, rowsWith(lib, ({ singers }) => singers.includes(singer)));
};

/** of: the number of one of its songs, because different films may share a name */
const fromFilm = (lib: Library, name: string, of: number): List => {
  const row = lib.shop.rowOf.get(of);
  const film = row === undefined ? -1 : lib.shop.song(row).film;
  return withAbout(lib, `Songs from ${name}`, film >= 0 && lib.places.films[film] === name ? rowsWith(lib, (song) => song.film === film) : []);
};

export const CHART = "Lately on Apple's India chart";
/** So long our server keeps a song that has left the chart: KEEP_SONGS in worker/src/chart.ts */
const DAYS = 60;

/** The list that an address asks for. chart: what chartRows has found. null: there is none. */
export function listOf(lib: Library, asked: Exclude<Asked, { song: number } | { find: string } | { my: My } | { shared: true } | null>, chart: number[] = []): List | null {
  const list = "language" in asked ? inLanguage(lib, asked.language)
    : "best" in asked ? ofDecade(lib, asked.best.language, asked.best.decade)
    : "singer" in asked ? bySinger(lib, asked.singer)
    : "film" in asked ? fromFilm(lib, asked.film, asked.of)
    : { title: CHART, rows: chart, order: "the latest chart first", about: `All of them were on it in the past ${DAYS} days` };
  return list?.rows.length ? list : null;
}

/**
 * The rows of the songs of GET /api/new, in its order: those of the latest chart first. Call it when addChart has added the new ones.
 * Many others we had before, some of them under another number of Apple's. Then the whole title must be the same: that a remix is on the
 * chart says nothing about the song itself.
 */
export function chartRows({ shop, places }: Library, all: ChartSong[]): number[] {
  const chart = all.filter(({ id }) => !shop.moved.has(id)); // it says nothing about our song that once had this number by mistake
  const others = chart.filter(({ id }) => !shop.rowOf.has(id)).map((song) => places.read(song));
  const titled = new Map(others.map(({ title }): [string, number[]] => [baseTitle(title), []]));
  if (others.length) shop.songs.forEach((_, row) => titled.get(shop.base(row))?.push(row));
  const same = (a: Song, b: Song) => fold(a.title) === fold(b.title) && a.singers.some((singer) => b.singers.includes(singer));
  const found = new Map(others.map((song) => [song.id, titled.get(baseTitle(song.title))?.find((row) => same(shop.song(row), song))]));
  return [...new Set(chart.map(({ id }) => shop.rowOf.get(id) ?? found.get(id)).filter((row) => row !== undefined))];
}

/**
 * One song of so many may be from another time or in another language: that is still "mostly". Without this a single old recording, or one
 * wrong year, would stretch the time by decades. And with fewer songs the list itself says it at a glance.
 */
const SPARE = 5;
/** They stand among the languages of songs.json, but are none: classical music and international songs */
const NO_LANGUAGE = new Set(["cl", WORLD]);

/**
 * From when to when most of these songs are, and in which languages: "Mostly from 1992 to 2017, in Tamil and Hindi".
 * Songs whose year or language we do not know count against it, so where we know too little it says nothing.
 */
export function spanOf(songs: Pick<Song, "year" | "language">[], nameOf: (code: string) => string): string {
  if (songs.length < SPARE) return "";
  const need = songs.length - Math.floor(songs.length / SPARE);

  // The shortest time with enough songs in it
  const years = songs.map(({ year }) => year).filter(Boolean).sort((a, b) => a - b);
  let [first, last] = [0, Infinity];
  years.forEach((from, i) => {
    const to = years[i + need - 1];
    if (to !== undefined && to - from < last - first) [first, last] = [from, to];
  });
  const inTime = years.filter((year) => year >= first && year <= last).length;

  // The fewest languages with enough songs in them, the largest first
  const counts = new Map<string, number>();
  for (const { language } of songs) if (nameOf(language) && !NO_LANGUAGE.has(language)) counts.set(language, (counts.get(language) ?? 0) + 1);
  const names: string[] = [];
  let inThem = 0;
  for (const [code, count] of [...counts].sort((a, b) => b[1] - a[1])) {
    if (inThem >= need) break;
    names.push(nameOf(code));
    inThem += count;
  }

  const time = first ? (first === last ? `from ${first}` : `from ${first} to ${last}`) : "";
  const tongues = inThem >= need ? `in ${names.join(", ").replace(/, ([^,]*)$/, " and $1")}` : "";
  const says = [time, tongues].filter(Boolean).join(", ");
  if (says && ((time && inTime < songs.length) || (tongues && inThem < songs.length))) return `Mostly ${says}`;
  return first && first === last ? `All ${says}` : says.replace(/^./, (letter) => letter.toUpperCase());
}

/** Where the names under the title of a song lead: to more songs from its film and by its singers. "" where there are no others. */
export interface More { film: string; singers: string[] }

export function moreOf(lib: Library, row: number): More {
  const { songs } = lib.shop;
  const song = lib.shop.song(row);
  const { films, singers } = lib.places;
  return {
    film: song.film >= 0 && songs.some((s) => s !== song && s.film === song.film) ? filmList(films[song.film] ?? "", song.id) : "",
    singers: song.singers.map((k) => (songs.some((s) => s !== song && s.singers.includes(k)) ? singerList(singers[k] ?? "") : "")),
  };
}
