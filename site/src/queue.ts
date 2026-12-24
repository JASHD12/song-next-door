// The queue of full songs: those heard since the dock opened, the one that plays, and those to come. Section 7.10 of HANDOVER.md.
// Plain functions, each of which returns a new queue. Of the songs to come, the visitor's own always stand before our picks.
import type { Pick } from "./rank.ts";

export interface Entry {
  row: number;
  /** Why we chose the song, null if the visitor did */
  pick: Pick | null;
  /** The visitor's own: chosen, or a pick of ours that they put somewhere else. It plays even if our picks do not go on */
  own: boolean;
}

export type Repeat = "off" | "all" | "one";

export interface Queue {
  songs: readonly Entry[];
  /** Place of the song that plays, -1 for none */
  at: number;
  repeat: Repeat;
}

export const EMPTY: Queue = { songs: [], at: -1, repeat: "off" };

const chosen = (row: number): Entry => ({ row, pick: null, own: true });
const upToNow = (q: Queue): Entry[] => q.songs.slice(0, q.at + 1);

export const playing = (q: Queue): Entry | undefined => q.songs[q.at];
export const coming = (q: Queue): Entry[] => q.songs.slice(q.at + 1);
const own = (q: Queue, without = -1): Entry[] => coming(q).filter((e) => e.own && e.row !== without);
const ours = (q: Queue, without = -1): Entry[] => coming(q).filter((e) => !e.own && e.row !== without);

/** The visitor plays a song now. Their own songs to come stay, our picks go: new ones follow this song. */
export const play = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), chosen(row), ...own(q, row)], at: q.at + 1 });

/** Plays a whole list now, in the place of everything that was to come. */
export const playAll = (q: Queue, rows: number[]): Queue => (rows.length ? { ...q, songs: [...upToNow(q), ...rows.map(chosen)], at: q.at + 1 } : q);

export const playNext = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), chosen(row), ...own(q, row), ...ours(q, row)] });

/** After the visitor's own songs, before our picks. */
export const add = (q: Queue, row: number): Queue => ({ ...q, songs: [...upToNow(q), ...own(q, row), chosen(row), ...ours(q, row)] });

/** Our picks, at the end. */
export const lineUp = (q: Queue, picks: Pick[]): Queue => ({ ...q, songs: [...q.songs, ...picks.map((pick) => ({ row: pick.row, pick, own: false }))] });

/** Without our picks. */
export const onlyOwn = (q: Queue): Queue => ({ ...q, songs: [...upToNow(q), ...own(q)] });

/** Takes a song to come out of the queue. i is its place in songs, as below. */
export const remove = (q: Queue, i: number): Queue => (i > q.at ? { ...q, songs: q.songs.filter((_, k) => k !== i) } : q);

/** Moves a song to come one place up. What stands above it, and the song itself, is from then on the visitor's own order. */
export function up(q: Queue, i: number): Queue {
  const [above, song] = [q.songs[i - 1], q.songs[i]];
  if (i - 1 <= q.at || !above || !song) return q;
  const songs = [...q.songs.slice(0, i - 1), song, above, ...q.songs.slice(i + 1)];
  return { ...q, songs: songs.map((e, k) => (k > q.at && k < i ? { ...e, own: true } : e)) };
}

/** Plays a song to come now. The others stay. */
export function jump(q: Queue, i: number): Queue {
  const song = q.songs[i];
  if (i <= q.at || !song) return q;
  return { ...q, songs: [...upToNow(q), { ...song, own: true }, ...remove(q, i).songs.slice(q.at + 1)], at: q.at + 1 };
}

/** The song after this one, or null. "Repeat all" begins again with the first one. */
export const forth = (q: Queue): Queue | null => (q.at + 1 < q.songs.length ? { ...q, at: q.at + 1 } : q.repeat === "all" && q.at >= 0 ? { ...q, at: 0 } : null);

/** The song before, or null. */
export const back = (q: Queue): Queue | null => (q.at > 0 ? { ...q, at: q.at - 1 } : null);

/** Mixes the visitor's own songs to come, once. */
export function shuffle(q: Queue, random: () => number = Math.random): Queue {
  const left = own(q);
  const mixed: Entry[] = [];
  while (left.length) mixed.push(...left.splice(Math.floor(random() * left.length), 1));
  return { ...q, songs: [...upToNow(q), ...mixed, ...ours(q)] };
}

/** While something repeats, our picks have no turn. */
export const repeat = (q: Queue, how: Repeat): Queue => ({ ...(how === "off" ? q : onlyOwn(q)), repeat: how });
