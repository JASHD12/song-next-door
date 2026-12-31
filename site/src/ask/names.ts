// Names that a wish holds, found in our list. A name that is not in it is never guessed: then the assistant says that it does not have it.
import { bones, fold } from "../fold.ts";
import type { Library } from "../library.ts";
import { baseTitle, WORLD } from "../rank.ts";
import { terms } from "./words.ts";

/** A remix, a cover or the like, by its title */
export const VERSION = /\b(re-?mix|mix|lo-?fi|slowed|reverb|instrumental|karaoke|unplugged|acoustic|reprise|live|version|mashup|cover|sped up|revival|trap|jhankar)\b/i;

const letters = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

/** "R D Burman" and "RD Burman" for "Rahul Dev Burman": the last word is the same, and before it stand only first letters */
function initials(asked: string, name: string): boolean {
  const a = asked.toLowerCase().split(/[\s.]+/).filter(Boolean), n = name.toLowerCase().split(/[\s.]+/).filter(Boolean);
  if (a.length < 2 || n.length < 2 || fold(a.at(-1) ?? "") !== fold(n.at(-1) ?? "")) return false;
  const short = a.slice(0, -1).join("");
  return short.length <= 3 && short === n.slice(0, -1).map((w) => w.charAt(0)).join("");
}

const FAR = 4; // times as well known, so that a title that goes on is meant
const CLEAR = 10; // times as many songs, so that a longer name is meant

interface Known { places: number[]; songs: number }

class Book {
  /** By letters, then by `fold` */
  private readonly exact = new Map<string, Known>();
  private readonly folded = new Map<string, Known>();
  private readonly all: { name: string; words: Set<string>; known: Known }[] = [];

  constructor(names: string[], songs: number[]) {
    names.forEach((name, place) => {
      const n = songs[place] ?? 0;
      if (!n || !name) return;
      for (const [book, key] of [[this.exact, letters(name)], [this.folded, fold(name)]] as const) {
        const had = book.get(key);
        if (had) { had.places.push(place); had.songs += n; } else if (key) book.set(key, { places: [place], songs: n });
      }
      this.all.push({ name, words: new Set(terms(name)), known: { places: [place], songs: n } });
    });
  }

  surely(asked: string): boolean {
    const words = terms(asked);
    // "Honey singh" for Yo Yo Honey Singh. One word alone has to be the first of the name: "singh" and "kumar" are hundreds of people
    if (words.length > 1) return (this.folded.get(fold(asked))?.songs ?? 0) >= 3 || this.all.some((one) => one.known.songs >= 40 && (words.every((w) => one.words.has(w)) || bones(fold(asked)) === bones(fold(one.name))));
    return words.length === 1 && this.all.some((one) => one.known.songs >= 40 && one.words.values().next().value === words[0]);
  }

  /** The surest way first. Several names that fit equally well: the one with most songs */
  find(asked: string): number[] {
    const key = fold(asked), words = terms(asked), frame = bones(key);
    const same = this.exact.get(letters(asked)) ?? this.folded.get(key);
    if (key.length < 3) return same?.places ?? [];
    const most = (fits: (one: { name: string; words: Set<string> }) => boolean) =>
      this.all.reduce<Known | null>((top, one) => ((top?.songs ?? 0) < one.known.songs && fits(one) ? one.known : top), null);
    const part = most((one) => words.length > 0 && words.every((w) => one.words.has(w)));
    // "Arijit" is somebody with one song here, but whoever types it means Arijit Singh
    if (same) return part && part.songs >= CLEAR * same.songs ? part.places : same.places;
    return (part ?? most((one) => initials(asked, one.name))
      ?? (frame.length >= 4 ? most((one) => bones(fold(one.name)) === frame) : null))?.places ?? [];
  }
}

export class Names {
  /** Somebody well known, by the whole name or by the one word that everybody says: "arijit". Nothing is guessed here */
  sings = (name: string): boolean => this.singers.surely(name);
  /** Places of people who mainly compose */
  readonly music: ReadonlySet<number>;
  private readonly singers: Book;
  private readonly composers: Book;
  private readonly films: Book;
  private readonly bases = new Map<string, number[]>();

  constructor(private readonly lib: Library) {
    const { shop, file } = lib;
    this.music = new Set(file.music);
    const by = new Array<number>(file.singers.length).fill(0), of = new Array<number>(file.films.length).fill(0);
    for (let row = 0; row < file.songs.length; row++) {
      const s = shop.song(row);
      for (const k of s.singers) by[k] = (by[k] ?? 0) + 1;
      if (s.film >= 0) of[s.film] = (of[s.film] ?? 0) + 1;
      const base = shop.base(row), had = this.bases.get(base);
      if (had) had.push(row); else this.bases.set(base, [row]);
    }
    this.singers = new Book(file.singers, by);
    this.composers = new Book(file.singers.map((name, k) => (this.music.has(k) ? name : "")), by);
    this.films = new Book(file.films.map(([name]) => name), of);
    const seen = new Map<string, number[]>();
    for (let row = 0; row < shop.shipped; row++) {
      const { film, language, year } = shop.song(row), key = film < 0 || !year || language === WORLD ? "" : `${fold(file.films[film]?.[0] ?? "")} ${language} ${year}`;
      const had = seen.get(key);
      if (key && !had) seen.set(key, [film]); else if (had && !had.includes(film)) had.push(film);
    }
    for (const films of seen.values()) if (films.length > 1) for (const film of films) this.twins.set(film, [...(this.twins.get(film) ?? []), ...films]);
  }

  singer = (name: string): number[] => this.singers.find(name);
  /** Somebody who only sings in our list may have made the music too, but there we would not know it */
  composer = (name: string): number[] => this.composers.find(name);
  /** Two spellings of one film are both meant: Gilli and Ghilli */
  film = (name: string): number[] => { const found = this.films.find(name); return [...new Set(found.flatMap((film) => [film, ...(this.twins.get(film) ?? [])]))]; };
  /** Films whose names sound the same, with songs in the same language and of the same year. "Lagaan" of 2001 and "Lagan" of 2023 are two */
  private readonly twins = new Map<number, number[]>();

  private frames: Map<string, number[]> | null = null;
  /** The title of ours that these words are, but for spelling. "": none */
  exactly = (words: string): string => { const base = baseTitle(words), rows = this.bases.get(base) ?? (base.length >= 14 ? [...this.bases].find(([b]) => b.length > 10 && (b.startsWith(base) || base.startsWith(b)))?.[1] : undefined)
    // Hindi letters write no "a" where Latin ones do: तमन्ना, tamanna
    ?? (/[\u0900-\u097f]/.test(words) && bones(base).length >= 7 ? (this.frames ??= new Map([...this.bases].map(([b, rows]) => [bones(b), rows]))).get(bones(base)) : undefined); return rows?.length ? this.lib.shop.song(rows[0] ?? 0).title : ""; };
  /** Which songs of these singers and films are called so, or have the words in their title: "Pal" is "Pyaar Ke Pal" for KK. Without anybody only the whole title counts */
  titled(words: string, singers: readonly number[], films: readonly number[]): string[] {
    const base = baseTitle(words), { shop } = this.lib, whole = fold(words), out = new Set<string>();
    if (base.length < 2) return [];
    if (!singers.length && !films.length) return this.bases.has(base) ? [base] : [];
    for (let row = 0; row < shop.shipped; row++) {
      const s = shop.song(row);
      if (!(films.includes(s.film) || s.singers.some((k) => singers.includes(k)))) continue;
      const title = terms(s.title).map(fold), n = terms(words).length;
      if (shop.base(row) === base || title.some((_, i) => fold(title.slice(i, i + n).join(" ")) === whole)) out.add(shop.base(row));
    }
    return [...out];
  }
  /** The row of a song. by: a singer or its film, if known. -1: we do not have it. Best known first, and the original before a remix of it */
  song(title: string, by = ""): number {
    const { shop } = this.lib, base = baseTitle(title);
    if (base.length < 2) return -1;
    // Old songs are often listed by their whole first line: a long title that goes on is the same song, and the best known one is meant
    let fits = base.length >= 10 ? [...this.bases].filter(([b]) => b.startsWith(base)).flatMap(([, rows]) => rows) : (this.bases.get(base) ?? []);
    // "Lag Ja Gale" is "Lag Ja Gale Se Phir" of 1964, and hardly anybody means a later song with just these words. One word alone says too little for that
    const known = fits.find((row) => !VERSION.test(shop.song(row).title)) ?? Infinity;
    if (base.length < 10 && /\S\s+\S/.test(title.trim()) && known < Infinity) {
      const begins = (row: number) => terms(shop.song(row).title).some((_, n, all) => fold(all.slice(0, n + 1).join(" ")) === base); // whole words
      const longer = [...this.bases].filter(([b]) => b !== base && b.startsWith(base)).flatMap(([, rows]) => rows).filter((row) => row * FAR < known && begins(row));
      if (longer.length) fits = longer;
    }
    if (!fits.length && base.length >= 6) fits = [...this.bases].filter(([b]) => b.startsWith(base) || (b.length >= base.length * 0.6 && base.startsWith(b))).flatMap(([, rows]) => rows);
    if (!fits.length) {
      // Vowels are where spellings differ most. The page's search finds such titles; here the frame of consonants must be the same too
      const frame = bones(base);
      fits = frame.length < 3 ? [] : this.lib.index.find(title, 20).filter((row) => row < shop.shipped && bones(shop.base(row)) === frame);
    }
    const who = by ? new Set(this.singer(by)) : null, where = by ? new Set(this.film(by)) : null;
    const wanted = VERSION.test(title);
    const rank = (row: number) => {
      const s = shop.song(row);
      return (who && !(s.singers.some((k) => who.has(k)) || where?.has(s.film)) ? 2 : 0) + (VERSION.test(s.title) !== wanted ? 1 : 0);
    };
    return [...fits].sort((a, b) => rank(a) - rank(b) || a - b)[0] ?? -1;
  }
}
