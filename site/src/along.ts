// "Copy my songs to another device": likes, lists and history in one link, for the visitor's other phone or laptop. All of it stands behind the #, the part of
// an address that browsers keep to themselves, so it never reaches our server. Titles are not in it: the other device has the songs already.
//
//   1       how the rest is written. Another way would get another sign
//   …       everything else as one large number, in digits and capital letters. A chat takes them for a part of the link, and a QR code has room for more of them
//   K3XQ0   a check sum of all this
//
// That large number is made of many small ones, each in as little room as it needs: see Digits. Every song stands in it once, with Apple's number.
// Sorted, only the distance from song to song costs room. Then likes, history and lists say which of these songs they have, in their own order.
// The app could read and write the same links, so nothing here needs a browser.
import type { Mine, OwnList, Saved } from "./mine.ts";
import { MOST, tidy } from "./mine.ts";

/** Before the #. The page that makes these links reads them too */
export const ALONG = "/?my=along";
/** So long a link may be, with the name of the site. Telegram takes 4,096 signs in one message, and programs that take fewer cut it: the check sum finds that */
export const LONGEST_LINK = 4000;

const WAY = "1";
/** The largest prime below 36⁵, so that the check sum has five signs */
const PRIME = 60_466_169;
/** Every number of Apple's is below. It has not reached 7 billion yet */
const TOP = 2 ** 36;
const DAY = 86_400_000;
/** Enough days until the year 2149 */
const DAYS = 2 ** 16;
/** We never write a text of this length. Whatever is longer is not read at all, because reading takes longer with every sign */
const TOO_LONG = 3 * LONGEST_LINK;

type Kept = Pick<Saved, "id" | "at">;
/** What a link holds. Its songs have only their numbers and the day of their like */
export interface Load { likes: Kept[]; lately: Kept[]; seen: Kept[]; lists: { id: number; name: string; songs: Kept[] }[]; charts: string[]; usual: string }
/** What goes in. seen is missing if there is none */
export type Things = Pick<Mine, "likes" | "lately" | "lists"> & { seen?: Saved[]; usual?: string };

const bad = (): never => { throw new Error("not a number of ours"); };

/**
 * Many small numbers in one large one. Each comes with its bound, and so 3 of 7 costs exactly the room of one in seven.
 * The same walk writes and reads: next(n, bound) returns n. While reading, n is not looked at.
 */
class Digits {
  private readonly all: [n: number, bound: number][] = [];
  private left: bigint;
  /** from: what is read. Without it, this writes */
  constructor(private readonly from?: bigint) { this.left = from ?? 0n; }

  next(n: number, bound: number): number {
    if (this.from === undefined) {
      if (!(n >= 0 && n < bound)) bad();
      this.all.push([n, bound]);
      return n;
    }
    if (!(bound >= 1)) bad(); // more songs than there are
    const by = BigInt(bound);
    const read = Number(this.left % by);
    this.left /= by;
    return read;
  }
  get whole(): bigint { return this.all.reduceRight((sum, [n, bound]) => sum * BigInt(bound) + BigInt(n), 0n); }
}

/** Numbers that grow, all from low to high. The middle one first, and so both halves have closer bounds */
function growing(d: Digits, numbers: number[], count: number, low: number, high: number): number[] {
  if (!count) return [];
  const half = count >> 1;
  const middle = low + half + d.next((numbers[half] ?? 0) - low - half, high - low - count + 2);
  return [...growing(d, numbers.slice(0, half), half, low, middle - 1), middle, ...growing(d, numbers.slice(half + 1), count - half - 1, middle + 1, high)];
}

/** Text. One without any letter outside of ASCII takes less than half the room */
function words(d: Digits, text: string, most: number): string {
  const count = d.next(text.length, 2 * most + 1);
  const plain = d.next(/^[ -~]*$/.test(text) ? 1 : 0, 2);
  const [first, bound] = plain ? [32, 95] : [0, 65536];
  return String.fromCharCode(...Array.from({ length: count }, (_, i) => first + d.next(text.charCodeAt(i) - first, bound)));
}

/** These songs in their order, each as its place among those of `all` that have not come yet */
function chosen(d: Digits, songs: number[], all: number[], most: number): number[] {
  const left = [...all];
  return Array.from({ length: d.next(songs.length, most + 1) }, (_, i) => left.splice(d.next(left.indexOf(songs[i] ?? 0), left.length), 1)[0]!);
}

/** Songs with the day of each, newest first. today: days since 1970 */
function dated(d: Digits, songs: Kept[], all: number[], most: number, today: number): Kept[] {
  const ids = chosen(d, songs.map(({ id }) => id), all, most);
  // So many days ago. It never goes down again, and with the place added it grows with each song.
  let far = 0;
  const ago = songs.map(({ at }, i) => (far = Math.max(far, Math.min(today, today - Math.floor(at / DAY)))) + i);
  const last = d.next(far, today + 1);
  // Songs of one day keep their order
  return growing(d, ago, ids.length, 0, last + ids.length - 1).map((x, i) => ({ id: ids[i]!, at: (today - x + i) * DAY + ids.length - i }));
}

/** Writes it all, or reads it: then what comes in as `load` is empty and counts for nothing */
function walk(d: Digits, load: Load, day: number): Load {
  const today = d.next(day, DAYS);
  const codes = growing(d, load.charts.map((code) => 26 * code.charCodeAt(0) + code.charCodeAt(1) - 27 * 97), d.next(load.charts.length, 100), 0, 26 * 26 - 1);
  const ids = [...new Set([load.likes, load.lately, load.seen, ...load.lists.map(({ songs }) => songs)].flat().map(({ id }) => id))].sort((a, b) => a - b);
  const all = growing(d, ids, d.next(ids.length, TOO_LONG), 1, TOP - 1);
  const [likes, lately, seen] = ([["likes", MOST.likes], ["lately", MOST.lately], ["seen", MOST.seen]] as const).map(([what, most]) => dated(d, load[what], all, most, today));
  const lists = Array.from({ length: d.next(load.lists.length, MOST.lists + 1) }, (_, i) => {
    const { id = 0, name = "", songs = [] } = load.lists[i] ?? {};
    // A list keeps its number: whoever takes it along twice has it once
    return { id: d.next(id, 1e9), name: words(d, name, MOST.name), songs: chosen(d, songs.map((song) => song.id), all, MOST.songs).map((song) => ({ id: song, at: today * DAY })) };
  });
  return { likes: likes!, lately: lately!, seen: seen!, lists, charts: codes.map((n) => String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26))), usual: words(d, load.usual, MOST.name) };
}

const check = (text: string): string => [...text].reduce((left, sign) => (left * 36 + parseInt(sign, 36)) % PRIME, 0).toString(36).toUpperCase().padStart(5, "0");

function made(load: Load, today: number): string {
  const d = new Digits();
  walk(d, load, today);
  const text = WAY + d.whole.toString(36).toUpperCase();
  return text + check(text);
}

const EMPTY: Load = { likes: [], lately: [], seen: [], lists: [], charts: [], usual: "" };
/** Each song once, and only those whose number fits */
const good = (songs: Saved[]): Saved[] => {
  const ids = new Set<number>();
  return songs.filter(({ id }) => Number.isInteger(id) && id > 0 && id < TOP && !ids.has(id) && ids.add(id));
};

/** What stands behind the #. now: milliseconds */
export function pack({ likes, lately, seen = [], lists, usual = "" }: Things, now: number): string {
  const own = lists.map(({ id, name, songs }) => ({ id, name: tidy(name, MOST.name), songs: good(songs) }));
  const charts = [...new Set([likes, lately, seen, ...lists.map(({ songs }) => songs)].flat().flatMap(({ chart }) => (chart && /^[a-z]{2}$/.test(chart) ? [chart] : [])))].sort();
  return made({ likes: good(likes), lately: good(lately), seen: good(seen), lists: own, charts, usual: tidy(usual, MOST.name) }, Math.floor(now / DAY));
}

/**
 * What a link brings. "newer": a later version of our page has written it in another way. null: it is not ours, or not all of it is there.
 * What somebody has written behind the link, such as a full stop, does no harm.
 */
export function unpack(hash: string): Load | "newer" | null {
  const text = (/^#?([0-9A-Za-z]*)/.exec(hash)?.[1] ?? "").toUpperCase();
  if (text.length < 7 || text.length > TOO_LONG || check(text.slice(0, -5)) !== text.slice(-5)) return null;
  if (!text.startsWith(WAY)) return "newer";
  const whole = [...text.slice(1, -5)].reduce((sum, sign) => sum * 36n + BigInt(parseInt(sign, 36)), 0n);
  try {
    const load = walk(new Digits(whole), EMPTY, 0);
    // A link is ours if we would write it in just this way. That looks after every number, every name, and how many there are.
    const names = [...load.lists.map(({ name }) => name), load.usual];
    const today = Number(whole % BigInt(DAYS));
    return names.every((name) => tidy(name, MOST.name) === name) && made(load, today) === text ? load : null;
  } catch {
    return null;
  }
}

/** The songs of it all, each once: first likes and lists by their day, then what was played, then what was only looked at. */
function inOrder({ likes, lately, seen = [], lists }: Things): number[] {
  const own = [...likes, ...lists.flatMap(({ songs }) => songs)].sort((a, b) => b.at - a.at);
  return [...new Set([...own, ...lately, ...seen].map(({ id }) => id))];
}

/** Only so many songs, those that matter most and are newest. Lists without any of them stay behind. */
function newest(things: Things, ids: number[], most: number): Things {
  if (most >= ids.length) return things;
  const those = new Set(ids.slice(0, most));
  const some = (songs: Saved[]) => songs.filter(({ id }) => those.has(id));
  const { likes, lately, seen = [], lists } = things;
  return { ...things, likes: some(likes), lately: some(lately), seen: some(seen), lists: lists.map((list): OwnList => ({ ...list, songs: some(list.songs) })).filter(({ songs }) => songs.length) };
}

export interface Fitting { text: string; things: Things; songs: number; all: number }

/** As much as so many signs have room for: all of it, or the newest songs. */
export function fitting(things: Things, room: number, now: number): Fitting {
  const ids = inOrder(things);
  const some = (most: number): Fitting => {
    const those = newest(things, ids, most);
    return { text: pack(those, now), things: those, songs: Math.min(most, ids.length), all: ids.length };
  };
  // No song takes less than two signs. So a large collection is not written as a whole first, only to find that it is far too long.
  let most = Math.min(ids.length, Math.floor(room / 2));
  let best = some(most);
  if (best.text.length <= room) return best;
  let least = 0;
  best = some(0);
  while (most - least > 1) {
    const half = (least + most) >> 1;
    const next = some(half);
    if (next.text.length <= room) [least, best] = [half, next];
    else most = half;
  }
  return best;
}

export const many = (count: number, one: string, more = `${one}s`): string => `${count.toLocaleString("en-IN")} ${count === 1 ? one : more}`;
export const listed = (parts: (string | false | undefined)[]): string => {
  const some = parts.filter(Boolean);
  return some.length < 2 ? some.join("") : `${some.slice(0, -1).join(", ")} and ${some.at(-1)}`;
};

/** What is in it, for people: "39 songs (3 liked, 5 more in lists, 31 more from your history), 2 lists and your music app". Each song counts once, so that the sum is right */
export function inside({ likes, lately, seen = [], lists, usual }: Things): string {
  const counted = new Set<number>();
  const parts: [says: string, only: string, count: number][] = [];
  for (const [says, only, songs] of [["liked", "liked songs", likes], ["in lists", "songs in lists", lists.flatMap((list) => list.songs)], ["from your history", "songs from your history", [...lately, ...seen]]] as const) {
    const before = counted.size;
    for (const { id } of songs) counted.add(id);
    if (counted.size > before) parts.push([says, only, counted.size - before]);
  }
  const [first] = parts;
  const all = !first ? "" : parts.length === 1 ? many(first[2], first[1].replace("songs", "song"), first[1])
    : `${many(counted.size, "song")} (${parts.map(([says, , count], i) => `${count.toLocaleString("en-IN")} ${i ? "more " : ""}${says}`).join(", ")})`;
  return listed([all, lists.length > 0 && many(lists.length, "list"), usual && "your music app"]);
}
