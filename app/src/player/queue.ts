// The queue of the player: which songs, in which order, and which one is on. Plain functions: each gives back a new queue and changes nothing.
import type { Key, Player } from "../contracts.ts";

export type Repeat = Player["repeat"];

/** One song in the queue. Two entries can be the same song: one that was heard, and the same one added again. So entries are told apart by what they are, not by their key */
export interface Entry { readonly key: Key }

export interface Queue {
  /** In the order in which they are played. Those before `at` were heard, or passed over */
  readonly songs: readonly Entry[];
  /** The place of the song that is on */
  readonly at: number;
  /** The same entries in the order of their list. Shuffle leads back to it */
  readonly list: readonly Entry[];
  readonly shuffled: boolean;
}

export const EMPTY: Queue = { songs: [], at: 0, list: [], shuffled: false };

/** The songs that come after the one that is on */
export const coming = (queue: Queue): readonly Entry[] => queue.songs.slice(queue.at + 1);

function mixed<T>(songs: readonly T[], random: () => number): T[] {
  const left = [...songs];
  return songs.map(() => left.splice(Math.floor(random() * left.length), 1)[0] as T);
}

/** A new queue out of a list, and `first` is on. The songs before it stay: "previous" leads to them, and "repeat all" comes back to them */
export function begin(keys: readonly Key[], first: Key | undefined, shuffled: boolean, random: () => number): Queue {
  const list = keys.map((key): Entry => ({ key }));
  const place = first === undefined ? -1 : keys.indexOf(first);
  if (!shuffled) return { songs: list, at: Math.max(0, place), list, shuffled };
  const on = list[place];
  return { songs: on ? [on, ...mixed(list.filter((entry) => entry !== on), random)] : mixed(list, random), at: 0, list, shuffled };
}

/** On: mixes what comes after the song that is on, each song once. Off: back to the order of the list, from that song on */
export function shuffle(queue: Queue, on: boolean, random: () => number): Queue {
  const { songs, at, list } = queue;
  if (on === queue.shuffled) return queue;
  if (on) return { ...queue, songs: [...songs.slice(0, at + 1), ...mixed(coming(queue), random)], shuffled: true };
  const now = songs[at];
  return { songs: list, at: now ? list.indexOf(now) : 0, list, shuffled: false };
}

/** The place of the next song, null at the end. around: after the last one comes the first */
export const following = ({ songs, at }: Queue, around: boolean): number | null => (at + 1 < songs.length ? at + 1 : around && songs.length ? 0 : null);

/** The place of the song before, null at the beginning */
export const before = ({ songs, at }: Queue, around: boolean): number | null => (at > 0 ? at - 1 : around && songs.length ? songs.length - 1 : null);

/** Among the songs to come each one stands only once. So a song that is already there moves */
function add(queue: Queue, key: Key, to: (songs: readonly Entry[], now: Entry) => readonly Entry[]): Queue {
  const now = queue.songs[queue.at];
  if (!now) return begin([key], key, queue.shuffled, () => 0);
  const twice = new Set(coming(queue).filter((entry) => entry.key === key));
  const rest = (songs: readonly Entry[]) => songs.filter((entry) => !twice.has(entry));
  const list = rest(queue.list);
  const songs = rest(queue.songs);
  const entry: Entry = { key };
  const put = (all: readonly Entry[]) => { const place = to(all, now).length; return [...all.slice(0, place), entry, ...all.slice(place)]; };
  return { ...queue, songs: put(songs), list: put(list) };
}

/** "Play next" */
export const playNext = (queue: Queue, key: Key): Queue => add(queue, key, (songs, now) => songs.slice(0, songs.indexOf(now) + 1));
/** "Add to queue" */
export const addToQueue = (queue: Queue, key: Key): Queue => add(queue, key, (songs) => songs);

/** place: 0 is the song that comes next */
export function takeOut(queue: Queue, place: number): Queue {
  const out = coming(queue)[place];
  if (!out) return queue;
  const rest = (songs: readonly Entry[]) => songs.filter((entry) => entry !== out);
  return { ...queue, songs: rest(queue.songs), list: rest(queue.list) };
}

/** Both places as in takeOut. What the listener has put in order is the order of the list from now on, except while the songs are mixed */
export function move(queue: Queue, from: number, to: number): Queue {
  const after = [...coming(queue)];
  const [entry] = Number.isInteger(from) && from >= 0 ? after.splice(from, 1) : [];
  if (!entry || !Number.isInteger(to) || to < 0 || to > after.length) return queue;
  after.splice(to, 0, entry);
  const songs = [...queue.songs.slice(0, queue.at + 1), ...after];
  return { ...queue, songs, list: queue.shuffled ? queue.list : songs };
}

/** Without the songs that have left the catalogue. If the one that is on has left, the one after it is on */
export function only(queue: Queue, stays: (key: Key) => boolean): Queue {
  const rest = (songs: readonly Entry[]) => songs.filter((entry) => stays(entry.key));
  const songs = rest(queue.songs);
  if (songs.length === queue.songs.length) return queue;
  return { ...queue, songs, list: rest(queue.list), at: Math.max(0, Math.min(rest(queue.songs.slice(0, queue.at)).length, songs.length - 1)) };
}

/** What the setting `player` holds */
export interface Kept { queue: Queue; repeat: Repeat; /** How far the song was, in seconds */ seconds: number }

export function toText({ queue, repeat, seconds }: Kept): string {
  const places = new Map(queue.songs.map((entry, place) => [entry, place]));
  return JSON.stringify({ songs: queue.songs.map((entry) => entry.key), at: queue.at, seconds: Math.floor(seconds), list: queue.list.map((entry) => places.get(entry)), shuffled: queue.shuffled, repeat });
}

const isPlace = (value: unknown, songs: unknown[]): value is number => Number.isInteger(value) && Number(value) >= 0 && Number(value) < songs.length;

/** null: this is not a queue of ours */
export function fromText(text: string): Kept | null {
  try {
    const { songs, at, seconds, list, shuffled, repeat } = Object(JSON.parse(text)) as Record<string, unknown>;
    if (!Array.isArray(songs) || !songs.every((key): key is Key => typeof key === "string" && /^o:[a-z\d]{10}$/.test(key)) || !isPlace(at, songs)) return null;
    const entries = songs.map((key): Entry => ({ key }));
    // Each place once, or the order of the list is lost, and the one that was played counts
    const whole = Array.isArray(list) && list.length === songs.length && new Set(list).size === songs.length && list.every((place) => isPlace(place, songs));
    return {
      queue: { songs: entries, at, list: whole ? list.map((place: number) => entries[place] as Entry) : entries, shuffled: whole && shuffled === true },
      repeat: repeat === "all" || repeat === "single" ? repeat : "none",
      seconds: typeof seconds === "number" && seconds > 0 && seconds < 100_000 ? seconds : 0,
    };
  } catch {
    return null;
  }
}
