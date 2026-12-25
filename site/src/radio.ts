// A radio: songs without end that stay near one song, a singer or a film. They are our picks (rank.ts), but weighed with the songs of
// the seed however long it plays. What it plays next: radio-next.ts, which comes with the dock.
import type { Asked } from "./address.ts";
import type { Library } from "./library.ts";
import { listOf } from "./lists.ts";

/** Where a radio begins, written as in an address: songs by Apple's number, films together with one of their songs */
export type Seed = Extract<Asked, { song: number } | { singer: string } | { film: string }>;

export interface Radio {
  /** The song, the singer or the film, as "Up next" calls it */
  name: string;
  /** The rows of the seed: the one song, or all songs by the singer or from the film, best known first */
  songs: number[];
  /** Place of the singer in the list of singers, -1 if the seed is something else */
  singer: number;
  /** Place of the film in the list of films, -1 if the seed is something else */
  film: number;
}

/** What has happened since the radio began. Rows, newest last */
export interface Course {
  /** The queue since then: songs that were heard, the one that plays, and those to come */
  songs: number[];
  liked: number[];
  /** Passed over soon after they had begun, or skipped on a card */
  skipped: number[];
  /** Must not come: heard or skipped before the radio began, or taken out of "Up next" */
  gone: number[];
}

/** A radio that is on */
export interface OnAir extends Radio, Omit<Course, "songs"> {
  /** Place of its first song in the queue */
  from: number;
  /** When it began, in milliseconds */
  since: number;
}

/** Chance decides among so many of the best. Otherwise a radio would be the same every time */
export const DRAWN = 3;
/** null: we do not have this song, singer or film. */
export function radioOf(lib: Library, seed: Seed): Radio | null {
  const { places, shop } = lib;
  if ("song" in seed) {
    const row = shop.rowOf.get(seed.song);
    return row === undefined ? null : { name: shop.song(row).title, songs: [row], singer: -1, film: -1 };
  }
  const songs = listOf(lib, seed)?.rows;
  if (!songs) return null;
  if ("singer" in seed) return { name: seed.singer, songs, singer: places.singers.indexOf(seed.singer), film: -1 };
  return { name: seed.film, songs, singer: -1, film: songs[0] === undefined ? -1 : shop.song(songs[0]).film };
}

/** One of the first few, which are the best. */
export const drawn = <T>(best: readonly T[], random: () => number = Math.random): T | undefined => best[Math.floor(random() * Math.min(DRAWN, best.length))];
