// Films and singers for the search box. "Arijit Singh" is found by "arij" and by "singh". The songs themselves: search.ts.
import { filmList, singerList } from "./address.ts";
import { bones, fold, pairsOf } from "./fold.ts";
import type { Library } from "./library.ts";
import { languageName } from "./words.ts";

/** kind: "Film" only when that is sure, as everywhere on the page. A composer is no singer. of: Apple's number of one of its songs, because films may share a name */
export interface FilmName { kind: "Film" | "Album"; name: string; of: number; songs: number; /** "" if unknown, or if its songs are from many years */ year: string; /** Only next to another film with the same name */ language: string }
export interface SingerName { kind: "Singer" | "Composer"; name: string; songs: number }
export interface Names { films: FilmName[]; singers: SingerName[] }

/** So many films, and so many singers */
const MOST = 3;
/** A name that was typed to its end counts as if it had so many times its songs: "Don" and "KK" would be lost among all that begins like them, but "Arijit" does not mean the one who has a single song */
const WHOLE = 10;
/** Singers who are written exactly like that and have fewer songs than this do not settle it: "ilayaraja" is not only the one with a single song */
const KNOWN = 5;
/** From so many letters on, a name may also be spelled a little differently. Fewer say too little */
const SURE = 4;
/** How much the letters must have in common then: 1 is all. Hindi letters leave out many vowels, so they have less in common. Tried with 80 ways to misspell a name, and with the titles of the 300 best-known songs, which are not names */
const ALIKE = { latin: 0.6, hindi: 0.4 };

/** whole: the folded name. rows: its songs, the best known first */
interface Name { name: string; whole: string; place: number; rows: number[] }
/** The rest of a name from one of its words on, folded. frame: only its consonants, worked out when it is first asked for. first: from its first word on */
interface Start { text: string; frame: string | undefined; first: boolean; of: Name }

/** How much two folded texts have in common, as in search.ts */
function alike(a: string, b: string): number {
  const [mine, theirs] = [pairsOf(a), pairsOf(b)];
  let shared = 0;
  for (const p of mine) if (theirs.has(p)) shared++;
  return (2 * shared) / (mine.size + theirs.size);
}

/** All names of one kind: films and albums, or singers */
class Shelf {
  private readonly at = new Map<number, Name>();
  /** By the first letter. A search looks through one of them, which takes a fraction of a millisecond */
  private readonly starts = new Map<string, Start[]>();

  add(place: number, name: string, row: number): void {
    const known = this.at.get(place);
    if (known) {
      known.rows.push(row);
      return;
    }
    const words = name.split(/\s+/);
    const texts = words.map((_, i) => fold(i ? words.slice(i).join(" ") : name));
    const made: Name = { name, whole: texts[0] ?? "", place, rows: [row] };
    this.at.set(place, made);
    for (const text of new Set(texts)) {
      const letter = text.charAt(0);
      const start: Start = { text, frame: undefined, first: text === made.whole, of: made };
      const same = this.starts.get(letter);
      if (same) same.push(start);
      else if (letter) this.starts.set(letter, [start]);
    }
  }

  private matching(asked: string, fits: (start: Start) => boolean): Name[] {
    const found = new Set<Name>();
    for (const start of this.starts.get(asked.charAt(0)) ?? []) if (fits(start)) found.add(start.of);
    const weight = ({ whole, rows }: Name) => rows.length * (whole === asked ? WHOLE : 1);
    return [...found].sort((a, b) => weight(b) - weight(a) || (a.rows[0] ?? 0) - (b.rows[0] ?? 0));
  }

  /** Names with a word where this begins, most songs first, then the better known. One letter, which is all that is left of "KK", must be the whole name. */
  begin(asked: string): Name[] {
    return this.matching(asked, ({ text, of }) => (asked.length > 1 ? text.startsWith(asked) : of.whole === asked));
  }

  /** Names that are spelled in a similar way: the same consonants, and most of the other letters too. everywhere: from any word on */
  near(asked: string, least: number, everywhere: boolean): Name[] {
    const frame = bones(asked);
    if (asked.length < SURE || frame.length < 3) return [];
    return this.matching(asked, (start) => (everywhere || start.first) && (start.frame ??= bones(start.text)).startsWith(frame) && alike(asked, start.text.slice(0, asked.length)) >= least);
  }
}

class Shelves {
  readonly films = new Shelf();
  readonly singers = new Shelf();
  /** So many songs have been read */
  private read = 0;

  constructor(private readonly lib: Library) {}

  learn(most: number): boolean {
    const { shop, places } = this.lib;
    for (const end = Math.min(shop.songs.length, this.read + most); this.read < end; this.read++) {
      const song = shop.song(this.read);
      const film = places.films[song.film];
      if (film) this.films.add(song.film, film, this.read);
      for (const k of song.singers) this.singers.add(k, places.singers[k] ?? "", this.read);
    }
    return this.read === shop.songs.length;
  }
}

const known = new WeakMap<Library, Shelves>();

function shelvesOf(lib: Library): Shelves {
  let shelves = known.get(lib);
  if (!shelves) known.set(lib, (shelves = new Shelves(lib)));
  return shelves;
}

/**
 * Reads the names of the next songs. true: of all songs that there are now. A cheap phone needs a tenth of a second for all of
 * them, so the page does it in small pieces before anybody types. findNames reads what is left.
 */
export const learnNames = (lib: Library, most: number): boolean => shelvesOf(lib).learn(most);

/** The year of a film: of more than half of its songs. "" if there is none, as for the best songs of a singer. */
function yearOf(lib: Library, rows: number[]): string {
  const years = new Map<number, number>();
  for (const row of rows) {
    const { year } = lib.shop.song(row);
    const n = (years.get(year) ?? 0) + 1;
    if (year && n * 2 > rows.length) return String(year);
    years.set(year, n);
  }
  return "";
}

/**
 * Up to three films and three singers whose name, or a word of it, begins with this text. At least two letters, as for songs.
 * songs: the rows that the search for songs found. If one of them has a title that begins like this, the text is no misspelled name.
 */
export function findNames(lib: Library, text: string, songs: number[] = []): Names {
  const asked = fold(text);
  const nothing: Names = { films: [], singers: [] };
  // Counted as typed: "KK" is one letter after folding, and a name all the same.
  if (!asked || (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) < 2) return nothing;
  const shelves = shelvesOf(lib);
  shelves.learn(Infinity);
  const { shop, file } = lib;

  // A single is named after its only song, which stands among the songs already. A film of that name has a list of its own, even with one song.
  const sure = (name: Name) => file.films[name.place]?.[1] === 1;
  const says = (name: Name) => name.rows.length > 1 || sure(name) || shop.base(name.rows[0] ?? 0) !== name.whole;
  const films: Name[] = [];
  // Only as many as are shown: a short text begins the names of many films, and most of them would have to be folded for the first time.
  for (const name of shelves.films.begin(asked)) if (films.length < MOST && says(name)) films.push(name);
  const singers = shelves.singers.begin(asked);
  if (!songs.some((row) => shop.base(row).startsWith(asked))) {
    const least = /\p{Script=Devanagari}/u.test(text) ? ALIKE.hindi : ALIKE.latin;
    // Similar ones only when nobody is called like that: whoever has typed "arjun" right does not look for "Arijit".
    const settled = singers.length ? singers.reduce((n, { rows }) => n + rows.length, 0) >= KNOWN : films.length > 0 && asked.length < 2 * SURE;
    if (!settled) singers.push(...shelves.singers.near(asked, least, true).filter((name) => !singers.includes(name)));
    if (!films.length && !singers.length) films.push(...shelves.films.near(asked, least, false).filter(says));
  }
  // Some singers are in our list twice, "Arijit Singh" and "Arijeet Singh". The one with most songs is enough.
  const once: Name[] = [];
  for (const name of singers) if (once.length < MOST && !once.some(({ whole }) => whole === name.whole)) once.push(name);
  const shown = films.slice(0, MOST);
  return {
    films: shown.map((film) => {
      const { id, language } = shop.song(film.rows[0] ?? 0);
      const twin = shown.some((other) => other !== film && other.whole === film.whole);
      return { kind: sure(film) ? "Film" : "Album", name: film.name, of: id, songs: film.rows.length, year: yearOf(lib, film.rows), language: twin ? languageName(lib, language) : "" };
    }),
    singers: once.map(({ name, place, rows }) => ({ kind: file.music.includes(place) ? "Composer" : "Singer", name, songs: rows.length })),
  };
}

/** In the order of the search box. A singer has many more songs than a film, so a film's count ten times. */
export function inOrder({ films, singers }: Names): (FilmName | SingerName)[] {
  const film = Math.max(0, ...films.map(({ songs }) => songs));
  return (singers[0]?.songs ?? 0) > 10 * film ? [...singers, ...films] : [...films, ...singers];
}

/** What the search box says under a name */
export const nameFacts = (n: FilmName | SingerName): string[] => [n.kind, ..."of" in n ? [n.year, n.language] : [], n.songs === 1 ? "1 song" : `${n.songs.toLocaleString("en-IN")} songs`].filter(Boolean);

/** Where the songs of a name are */
export const nameList = (n: FilmName | SingerName): string => ("of" in n ? filmList(n.name, n.of) : singerList(n.name));

/**
 * Where a word begins, without the quotation marks and dashes before it, and what belongs to a word. Nearly all names have only
 * English letters. For them the short patterns say the same, and the first letter typed need not wait for the long ones: a cheap
 * phone needs 10 milliseconds to make them ready.
 */
const PLAIN = /^[\0-\x7f]*$/;
const patterns = (name: string) => (PLAIN.test(name) ? { begins: /(?<=^|[^a-z\d])[a-z\d]/gi, inside: /[a-z\d]/i } : { begins: /(?<=^|[^\p{L}\p{N}\p{M}])[\p{L}\p{N}]/gu, inside: /[\p{L}\p{N}\p{M}]/u });

/** A name in three pieces: before what was typed, what was typed, and the rest. All of it before, if it is only spelled in a similar way. */
export function typedPart(name: string, text: string): [before: string, typed: string, after: string] {
  const asked = fold(text);
  let [from, to] = [0, Infinity];
  const { begins, inside } = patterns(name);
  // From every word on. "rahman" is "R. Rahman" too, so the shortest piece counts.
  if (asked) for (const { index } of name.matchAll(begins)) {
    if (!fold(name.slice(index)).startsWith(asked)) continue;
    // Where the letters are enough, and on to where one more would count: "Sh" of "Shaan" for "s", all of "Preeti" for "priti"
    let end = index + 1;
    while (end < name.length && !fold(name.slice(index, end)).startsWith(asked)) end++;
    const enough = fold(name.slice(index, end));
    while (end < name.length && inside.test(name.charAt(end)) && fold(name.slice(index, end + 1)) === enough) end++;
    if (end - index < to - from) [from, to] = [index, end];
  }
  return to === Infinity ? [name, "", ""] : [name.slice(0, from), name.slice(from, to), name.slice(to)];
}
