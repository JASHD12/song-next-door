// The queue of full songs: those heard since the dock opened, the one that plays, and those to come. Section 7.10 of HANDOVER.md.
// Plain functions, each of which returns a new queue. Of the songs to come, the visitor's own always stand before our picks.
import type { Pick } from "./rank.ts";

/** A list that the visitor plays as a whole. Its songs hold the same one of these, so that they know each other. */
export interface Source { readonly name: string }

export interface Entry {
  row: number;
  /** Why we chose the song, null if the visitor did */
  pick: Pick | null;
  /** The visitor's own: chosen, or a pick of ours that they put somewhere else. It plays even if our picks do not go on */
  own: boolean;
  /** The list that brought the song, null if it came alone */
  from: Source | null;
}

export type Repeat = "off" | "all" | "one";

export interface Queue {
  songs: readonly Entry[];
  /** Place of the song that plays, -1 for none */
  at: number;
  repeat: Repeat;
}

export const EMPTY: Queue = { songs: [], at: -1, repeat: "off" };
/** So many songs of a list play at most: about 13 hours */
export const MOST = 200;

const chosen = (row: number, from: Source | null = null): Entry => ({ row, pick: null, own: true, from });
const upToNow = (q: Queue): Entry[] => q.songs.slice(0, q.at + 1);

export const playing = (q: Queue): Entry | undefined => q.songs[q.at];
export const coming = (q: Queue): Entry[] => q.songs.slice(q.at + 1);
const own = (q: Queue, without = -1): Entry[] => coming(q).filter((e) => e.own && e.row !== without);
const ours = (q: Queue, without = -1): Entry[] => coming(q).filter((e) => !e.own && e.row !== without);
/** Our picks that were heard already. With "Repeat: all songs" they come again, and only then may a pick of ours stand there */
const again = (q: Queue, without = -1): Entry[] => (q.repeat === "all" ? ours(q, without) : []);
/** What stays when our picks go */
const staying = (q: Queue, without = -1): Entry[] => [...own(q, without), ...again(q, without)];

/** The visitor plays a song now. Their own songs to come stay, our picks go: new ones follow this song. */
export const play = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), chosen(row), ...staying(q, row)], at: q.at + 1 });

/** Plays a whole list now. The songs that the visitor had added themselves go on after it. What is left of a list before it goes. */
export function playAll(q: Queue, rows: readonly number[], name = ""): Queue {
  if (!rows.length) return q;
  const from: Source = { name };
  return { ...q, songs: [...upToNow(q), ...rows.map((row) => chosen(row, from)), ...own(q).filter((e) => !e.from && !rows.includes(e.row))], at: q.at + 1 };
}

export const playNext = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), chosen(row), ...own(q, row), ...ours(q, row)] });

/** After the visitor's own songs, before our picks. */
export const add = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), ...own(q, row), chosen(row), ...ours(q, row)] });

/** Our picks, at the end. */
export const lineUp = (q: Queue, picks: Pick[]): Queue => ({ ...q, songs: [...q.songs, ...picks.map((pick) => ({ row: pick.row, pick, own: false, from: null }))] });

/** Without our picks, except those that repeat. */
export const onlyOwn = (q: Queue): Queue => ({ ...q, songs: [...upToNow(q), ...staying(q)] });

/** Without the visitor's own songs. */
export const clear = (q: Queue): Queue => ({ ...q, songs: [...upToNow(q), ...ours(q)] });

/** What clear() took out comes back, after what the visitor has added since. Our picks go: they were for a queue without these songs. */
export function putBack(q: Queue, songs: readonly Entry[]): Queue {
  const since = own(q);
  return { ...q, songs: [...upToNow(q), ...since, ...songs.filter(({ row }) => !since.some((e) => e.row === row)), ...again(q)] };
}

/** Takes a song to come out of the queue. i is its place in songs, as below. */
export const remove = (q: Queue, i: number): Queue => (i > q.at ? { ...q, songs: q.songs.filter((_, k) => k !== i) } : q);

/** Moves a song to come to another place. What stands above it then, and the song itself, is from then on the visitor's own order. */
function move(q: Queue, i: number, to: number): Queue {
  const song = q.songs[i];
  if (!song || Math.min(i, to) <= q.at || to >= q.songs.length) return q;
  const songs = q.songs.filter((_, k) => k !== i);
  songs.splice(to, 0, song);
  return { ...q, songs: songs.map((e, k) => (k > q.at && k <= to ? { ...e, own: true } : e)) };
}
export const up = (q: Queue, i: number): Queue => move(q, i, i - 1);
export const down = (q: Queue, i: number): Queue => move(q, i, i + 1);

/** Plays a song to come now. The others stay. */
export function jump(q: Queue, i: number): Queue {
  const song = q.songs[i];
  if (i <= q.at || !song) return q;
  return { ...q, songs: [...upToNow(q), { ...song, own: true }, ...remove(q, i).songs.slice(q.at + 1)], at: q.at + 1 };
}

/** Where "Repeat all" begins again: with the newest list, or with the first song if there was none. */
function start({ songs }: Queue): number {
  const list = songs.findLast((e) => e.from)?.from;
  return list ? songs.findIndex((e) => e.from === list) : 0;
}

/** The song after this one, or null. */
export const forth = (q: Queue): Queue | null => (q.at + 1 < q.songs.length ? { ...q, at: q.at + 1 } : q.repeat === "all" && q.at >= 0 ? { ...q, at: start(q) } : null);

/** The song before, or null. */
export const back = (q: Queue): Queue | null => (q.at > 0 ? { ...q, at: q.at - 1 } : null);

/** The same things in an order drawn by chance. */
export function mixed<T>(things: readonly T[], random: () => number = Math.random): T[] {
  const left = [...things];
  const drawn: T[] = [];
  while (left.length) drawn.push(...left.splice(Math.floor(random() * left.length), 1));
  return drawn;
}

/** Mixes the visitor's own songs to come, once. */
export const shuffle = (q: Queue, random?: () => number): Queue => ({ ...q, songs: [...upToNow(q), ...mixed(own(q), random), ...ours(q)] });

/** While something repeats, our picks have no turn. */
export const repeat = (q: Queue, how: Repeat): Queue => ({ ...(how === "off" ? q : onlyOwn(q)), repeat: how });
