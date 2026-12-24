// songs.json, opened: everything that search, picks and the cards need.
import { addAll, Places } from "./incoming.ts";
import type { Renumber } from "./moved.ts";
import { type Next, Shop, type Song } from "./rank.ts";
import { type Entry, Index } from "./search.ts";
import type { ChartSong, SongFile } from "./types.ts";

export interface Library {
  shop: Shop;
  index: Index;
  places: Places;
  file: SongFile;
  /** Rows that came from the chart of one language, with the code of that language. Other new rows came from the Top 100. */
  charts: Map<number, string>;
  /** Only on the page, see files.ts: what the visitor kept, under today's numbers */
  renumber?: Renumber;
}

const entry = (s: Song, films: string[], singers: string[]): Entry => ({ title: s.title, film: films[s.film] ?? "", singers: s.singers.map((k) => singers[k] ?? "") });

/** Old numbers of songs, and their numbers now. A link, a like or a list from before still finds its song. */
export const movesOf = ({ moved }: Pick<SongFile, "moved">): Map<number, number> => new Map((moved ?? []).map(([old, now]) => [old, now]));

/**
 * next can be filled later, one file at a time, while songs are chosen.
 * rest: called after every 500 songs. On a cheap phone this takes about half a second in all, so give the page a chance
 * to answer taps in between: () => new Promise((done) => setTimeout(done)).
 */
export async function openLibrary(file: SongFile, next: Map<number, Next[]> = new Map(), rest?: () => Promise<void>): Promise<Library> {
  const songs = file.songs.map(([id, title, film, singers, year, language, explicit]) => ({ id, title, film, singers, year, language, explicit: explicit === 1 }));
  const films = file.films.map(([name]) => name);
  const index = new Index();
  for (const [i, s] of songs.entries()) {
    index.add(entry(s, films, file.singers));
    if (rest && i % 500 === 499) await rest();
  }
  index.finish();
  await rest?.();
  return { shop: new Shop(songs, next, file.clues, movesOf(file)), index, places: new Places(films, [...file.singers], file.music), file, charts: new Map() };
}

/** Adds the songs of GET /api/new to search and picks, once. from: the language whose chart they are from, "" for the Top 100. Returns the rows of those that the site did not have yet. */
export function addChart(lib: Library, chart: ChartSong[], from = ""): number[] {
  const rows = addAll(lib.shop, lib.places, chart);
  for (const row of rows) {
    lib.index.add(entry(lib.shop.song(row), lib.places.films, lib.places.singers));
    if (from) lib.charts.set(row, from);
  }
  lib.index.finish();
  return rows;
}
