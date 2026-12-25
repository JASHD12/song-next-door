// Which songs come next. The same rules as engine/nextsong/rank.py; check/next.json keeps both equal.
// Everything uses whole numbers or a fixed order of adding, so that both agree to the last digit.
import { fold } from "./fold.ts";
import type { Factors, Reason } from "./types.ts";

const FADE = [1, 0.7, 0.49, 0.343, 0.2401]; // newest song of the visit first
export const NEWEST = FADE.length; // so many songs of the visit count
const SKIP = 0.5; // a skipped song halves everything by its main singer or from its film
const MOST = 2; // songs of one film, and of one main singer, in one set of picks
const KEEP = 100;
const UNIT = 1_000_000;
const FACTOR = 1000; // a learned factor of 1 is written as 1000
const FLOOR = 200; // so that a learned clue can lift a song that is little known

export const PLAYED = 0, FILM = 1, SINGER = 2, FANS = 3, POPULAR = 4, GUESS = 5;

/** Stands instead of a language at songs by artists from outside South Asia: "International". */
export const WORLD = "wo";

export interface Song {
  /** Apple song number */
  id: number;
  title: string;
  /** Place in the list of films, or -1 */
  film: number;
  /** Places in the list of singers, main singer first */
  singers: number[];
  year: number;
  language: string;
  explicit: boolean;
}
export type Next = [row: number, score: number, reason: Reason];
export interface Pick { row: number; reason: Reason; /** Row of the song in the visit that brought it, or -1 */ because: number }
export interface Card extends Pick { src: "engine" | "new" | "popular" }

/** "Tum Se Hi (instrumental)" and "Tum Se Hi - Remix" are versions of "Tum Se Hi". */
export function baseTitle(title: string): string {
  const cuts = [" (", " [", " - ", " | "].map((s) => title.indexOf(s)).filter((i) => i > 0);
  return fold(title.slice(0, Math.min(title.length, ...cuts))) || title;
}

/** All songs in memory. Rows are in order of popularity; songs from the chart are added after them. */
export class Shop {
  /** Also by the numbers that songs had before: see `moved` in types.ts */
  readonly rowOf = new Map<number, number>();
  /** Rows from here on are new songs from the chart. */
  readonly shipped: number;
  private readonly bases = new Map<number, string>();
  private readonly byLanguage = new Map<string, number[]>();

  /** next: row -> its best next songs. It may be filled later, file by file. moved: old number -> number now */
  constructor(readonly songs: Song[], readonly next: Map<number, Next[]>, readonly clues?: Factors, readonly moved: ReadonlyMap<number, number> = new Map()) {
    this.shipped = songs.length;
    songs.forEach((s, row) => this.rowOf.set(s.id, row));
    for (const [old, now] of moved) {
      const row = this.rowOf.get(now);
      if (row !== undefined && !this.rowOf.has(old)) this.rowOf.set(old, row);
    }
  }

  song(row: number): Song {
    const s = this.songs[row];
    if (!s) throw new Error(`no song in row ${row}`);
    return s;
  }

  base(row: number): string {
    let b = this.bases.get(row);
    if (b === undefined) this.bases.set(row, (b = baseTitle(this.song(row).title)));
    return b;
  }

  /** Best known songs in a language. A language without songs, such as "Other", gets all Indian songs. */
  popular(language: string): number[] {
    let rows = this.byLanguage.get(language);
    if (!rows) {
      const all = Array.from({ length: this.shipped }, (_, i) => i);
      rows = all.filter((i) => this.song(i).language === language);
      if (!rows.length) rows = all.filter((i) => this.song(i).language !== WORLD);
      this.byLanguage.set(language, rows);
    }
    return rows;
  }

  /** A song from the chart gets its next songs from clues only: same film, shared singers, same language. */
  addNew(song: Song): number {
    const row = this.songs.length;
    this.songs.push(song);
    this.rowOf.set(song.id, row);
    this.next.set(row, fromClues(this, song));
    return row;
  }
}

/** No foreign song follows an Indian one, and the shipped lists keep to that too. After a foreign song every song may come. */
const mayFollow = (a: Song, b: Song): boolean => b.language !== WORLD || a.language === WORLD;

/** What the learned clues say about playing b after a. */
function factor(a: Song, b: Song, f: Factors): number {
  let out = (a.language === b.language ? f.language : FACTOR) / FACTOR;
  if (a.year > 0) out *= (b.year > 0 ? (f.years[Math.min(Math.abs(a.year - b.year), f.years.length - 1)] ?? FACTOR) : f.no_year) / FACTOR;
  return out;
}

/** Each clue shares its weight among its songs by popularity, taken here as 1 / (row + 20). Then the learned factors change the points. */
export function fromClues(shop: Shop, song: Song): Next[] {
  const film: number[] = [];
  const singer: number[] = [];
  for (let r = 0; r < shop.shipped; r++) {
    const s = shop.song(r);
    if (!mayFollow(song, s)) continue;
    if (song.film >= 0 && s.film === song.film) film.push(r);
    if (s.singers.some((x) => song.singers.includes(x))) singer.push(r);
  }
  const clues: [number[], number, Reason][] = [[film, 400_000, FILM], [singer, 400_000, SINGER], [shop.popular(song.language).slice(0, 200), 200_000, POPULAR]];
  const score = new Map<number, number>();
  const why = new Map<number, Reason>();
  for (const [rows, share, reason] of clues) {
    let total = 0;
    for (const r of rows) total += 1 / (r + 20);
    for (const r of rows) {
      score.set(r, (score.get(r) ?? 0) + Math.floor(share / (r + 20) / total + 0.5));
      if (!why.has(r)) why.set(r, reason);
    }
  }
  if (shop.clues) {
    let total = 0;
    for (const r of [...score.keys()].sort((a, b) => a - b)) {
      const up = ((score.get(r) ?? 0) + FLOOR) * factor(song, shop.song(r), shop.clues);
      score.set(r, up);
      total += up;
    }
    for (const [r, up] of score) score.set(r, Math.floor((up / total) * UNIT + 0.5));
  }
  return [...score]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, KEEP)
    .filter(([, points]) => points > 0)
    .map(([r, points]) => [r, points, why.get(r) ?? GUESS]);
}

/**
 * The songs of the visit that bring the next ones, newest last: only their lists are needed. After an Indian song foreign ones do not count,
 * and after a foreign song Indian ones do not: in the test the others did not help (docs/RESULTS.md).
 */
export function counting(shop: Shop, visit: number[]): number[] {
  const newest = visit.at(-1);
  if (newest === undefined) return [];
  const foreign = (row: number) => shop.song(row).language === WORLD;
  const side = foreign(newest);
  return visit.filter((row) => foreign(row) === side).slice(-NEWEST);
}

interface Scored extends Pick { score: number; part: number }

function scores(shop: Shop, visit: number[], skipped: number[]): Scored[] {
  const found = new Map<number, Scored>();
  counting(shop, visit).reverse().forEach((song, k) => {
    for (const [row, points, reason] of shop.next.get(song) ?? []) {
      const part = (FADE[k] ?? 0) * points;
      const old = found.get(row);
      if (!old) found.set(row, { row, score: part, part, reason, because: song });
      else {
        old.score += part;
        // The reason comes from the song that added most.
        if (part > old.part) Object.assign(old, { part, reason, because: song });
      }
    }
  });
  for (const f of found.values()) {
    const s = shop.song(f.row);
    for (const other of skipped) {
      const o = shop.song(other);
      const sameSinger = s.singers.length > 0 && o.singers.length > 0 && s.singers[0] === o.singers[0];
      if ((s.film >= 0 && s.film === o.film) || sameSinger) f.score *= SKIP;
    }
  }
  return [...found.values()].sort((a, b) => b.score - a.score || a.row - b.row);
}

/**
 * The best songs in order: highest score first, equal scores by row, at most two per film and per main singer.
 *
 * visit: songs the visitor chose or liked, newest last. skipped: songs they skipped. shown: songs that were on a card before.
 * None of these comes again, and no other version of them either.
 */
export function picks(shop: Shop, visit: number[], skipped: number[] = [], shown: number[] = [], most = 5): Pick[] {
  const out: Pick[] = [];
  const films = new Map<number, number>();
  const singers = new Map<number, number>();
  const titles = new Set([...visit, ...skipped, ...shown].map((r) => shop.base(r)));
  const take = (row: number, reason: Reason, because: number) => {
    const s = shop.song(row);
    const main = s.singers[0] ?? -1;
    if (titles.has(shop.base(row))) return;
    if ((s.film >= 0 && (films.get(s.film) ?? 0) >= MOST) || (main >= 0 && (singers.get(main) ?? 0) >= MOST)) return;
    films.set(s.film, (films.get(s.film) ?? 0) + 1);
    singers.set(main, (singers.get(main) ?? 0) + 1);
    titles.add(shop.base(row));
    out.push({ row, reason, because });
  };
  for (const f of scores(shop, visit, skipped)) {
    if (out.length === most) return out;
    take(f.row, f.reason, f.because);
  }
  const newest = visit.at(-1);
  if (newest !== undefined) {
    // Too few: popular songs in the language of the newest song.
    for (const row of shop.popular(shop.song(newest).language)) {
      if (out.length === most) break;
      take(row, POPULAR, -1);
    }
  }
  return out;
}

/** A chart song in the language of the newest song: first one that shares a singer with it, else the first in the list. */
function newSong(shop: Shop, newest: number, titles: Set<string>): Pick | null {
  const now = shop.song(newest);
  const fit: number[] = [];
  for (let r = shop.shipped; r < shop.songs.length; r++) if (!titles.has(shop.base(r)) && shop.song(r).language === now.language) fit.push(r);
  const shared = fit.find((r) => shop.song(r).singers.some((s) => now.singers.includes(s)));
  if (shared !== undefined) return { row: shared, reason: SINGER, because: newest };
  return fit[0] === undefined ? null : { row: fit[0], reason: GUESS, because: -1 };
}

/** The five cards before the page shuffles cards 2 to 5. luck is a random number from 0 up to, but not including, 1. */
export function five(shop: Shop, visit: number[], skipped: number[], shown: number[], luck: number): Card[] {
  const newest = visit.at(-1);
  if (newest === undefined) return [];
  const best = picks(shop, visit, skipped, shown, 4);
  const cards: Card[] = best.slice(0, 3).map((p) => ({ ...p, src: "engine" }));
  const titles = new Set([...visit, ...skipped, ...shown, ...cards.map((c) => c.row)].map((r) => shop.base(r)));
  const fourth = newSong(shop, newest, titles);
  if (fourth) cards.push({ ...fourth, src: "new" });
  else if (best[3]) cards.push({ ...best[3], src: "engine" });
  for (const c of cards.slice(3)) titles.add(shop.base(c.row));
  const left = shop.popular(shop.song(newest).language).slice(0, 50).filter((r) => !titles.has(shop.base(r)));
  const spare = left[Math.floor(luck * left.length)];
  if (spare !== undefined) cards.push({ row: spare, reason: POPULAR, because: -1, src: "popular" });
  return cards;
}
