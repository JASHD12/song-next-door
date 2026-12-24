// Where the visitor stopped: their queue, and the last songs of their visit. After a yes both stay on their device, in the record of mine.ts,
// so that the next visit can go on from there. Sections 7.9 and 7.10 of HANDOVER.md. Nothing here draws or plays: going-on.tsx and page.ts do.
import { deal, type Memory } from "./memory.ts";
import type { Own, Saved } from "./mine.ts";
import { coming, EMPTY, MOST, type Queue, type Repeat, type Source } from "./queue.ts";
import { type Card, five, NEWEST, type Shop } from "./rank.ts";

const HOUR = 3_600_000;
/** What is older is forgotten */
const LONG = 14 * 24 * HOUR;
/** So long an earlier visit counts for our picks by itself: after a reload, and later on the same day. After that only if the visitor goes on with it */
const SAME = 12 * HOUR;
/** We write at most this often */
const PAUSE = 2000;
/** Letters of the name of a list */
const NAME = 200;

/** By Apple's number. The words are there because the song may leave our list */
export type Left = Omit<Saved, "at">;

export interface LeftQueue {
  /** When it was kept, in milliseconds */
  at: number;
  /** What played, in order, and the visitor's own songs to come. list: the place of its list in `lists`, -1 for none */
  songs: (Left & { list: number })[];
  /** Where the queue stands in `songs` */
  place: number;
  repeat: Repeat;
  /** What "Up next" calls the lists that the songs came from */
  lists: string[];
}
export interface LeftVisit {
  at: number;
  /** Newest last, as many as count for our picks */
  songs: Left[];
  /** "Not now": the start view offers it no more */
  quiet: boolean;
}
export interface Going { queue: LeftQueue | null; visit: LeftVisit | null }

/** How mine.ts reads a song and a line of text from outside */
interface Readers { song(x: unknown): Saved | null; line(x: unknown, most: number): string }

const recent = (at: unknown, now: number): at is number => Number.isInteger(at) && (at as number) > now - LONG && (at as number) < now + 24 * HOUR;

/** What stands in the record, without what is broken or old. undefined if nothing is left. */
export function readGoing(x: unknown, read: Readers, now = Date.now()): Going | undefined {
  const { queue, visit } = Object(x);
  const going = { queue: queueFrom(queue, read, now), visit: visitFrom(visit, read, now) };
  return going.queue || going.visit ? going : undefined;
}

function songFrom(x: unknown, read: Readers): Left | null {
  const song = read.song(x);
  return song && { id: song.id, title: song.title, singer: song.singer };
}

function visitFrom(x: unknown, read: Readers, now: number): LeftVisit | null {
  const { at, songs, quiet } = Object(x);
  if (!recent(at, now) || !Array.isArray(songs)) return null;
  const found = songs.slice(-NEWEST).flatMap((song) => songFrom(song, read) ?? []);
  return found.length ? { at, songs: found, quiet: quiet === true } : null;
}

function queueFrom(x: unknown, read: Readers, now: number): LeftQueue | null {
  const { at, songs, place, repeat, lists } = Object(x);
  if (!recent(at, now) || !Array.isArray(songs) || !Number.isInteger(place) || place < 0) return null;
  const names = (Array.isArray(lists) ? lists.slice(0, MOST) : []).map((name) => read.line(name, NAME));
  const all = songs.slice(0, MOST).map((song) => {
    const { list } = Object(song);
    const found = songFrom(song, read);
    return found && { ...found, list: Number.isInteger(list) && list >= 0 && list < names.length ? (list as number) : -1 };
  });
  const found = standing(all, place);
  return found && { at, ...found, repeat: repeat === "all" || repeat === "one" ? repeat : "off", lists: names };
}

/** The songs that are still there, and where the queue stands among them: at the next one, if its own is gone. null if none comes. */
function standing<T>(all: readonly (T | null)[], place: number): { songs: T[]; place: number } | null {
  const there = (songs: readonly (T | null)[]) => songs.filter((song) => song !== null);
  const [songs, before] = [there(all), there(all.slice(0, place)).length];
  return before < songs.length ? { songs, place: before } : null;
}

/** The queue as it is to be kept, null if it is empty. Without our picks to come: they are chosen anew. If it is too long, the songs to come are kept first. */
export function keepQueue(q: Queue, song: (row: number) => Left, now = Date.now()): LeftQueue | null {
  const all = q.songs.filter((entry, i) => i <= q.at || entry.own);
  const begin = Math.max(0, Math.min(q.at, all.length - MOST));
  const kept = all.slice(begin, begin + MOST);
  if (q.at < 0 || !kept.length) return null;
  const lists = [...new Set(kept.flatMap(({ from }) => from ?? []))];
  return {
    at: now, place: q.at - begin, repeat: q.repeat, lists: lists.map(({ name }) => name),
    songs: kept.map(({ row, from }) => ({ ...song(row), list: from ? lists.indexOf(from) : -1 })),
  };
}

/** The queue as it was. rowOf: undefined for a song that we do not have any more, or that has no video. null: nothing is left to play */
export function queueAgain(left: LeftQueue, rowOf: (id: number) => number | undefined): Queue | null {
  const lists = left.lists.map((name): Source => ({ name }));
  const found = standing(left.songs.map(({ id, list }) => {
    const row = rowOf(id);
    return row === undefined ? null : { row, pick: null, own: true, from: lists[list] ?? null };
  }), left.place);
  return found && { songs: found.songs, at: found.place, repeat: left.repeat };
}

/** Does the visit of then still go on? */
export const goesOn = (visit: LeftVisit, now = Date.now()): boolean => now - visit.at < SAME;

/** "Play it, and 6 more songs". shown: the row of the song that stands beside it */
export function playText(q: Queue, shown: number): string {
  const more = coming(q).length;
  const songs = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;
  if (q.songs[q.at]?.row !== shown) return `Play ${songs(more + 1)}`; // that one has lost its video
  return more ? `Play it, and ${more} more ${more === 1 ? "song" : "songs"}` : "Play it";
}

/**
 * Five cards for a page that came with its first one, when an earlier visit goes on there. That card is the best one for the song on screen
 * alone, and it stays. The four others are for the whole visit.
 */
export function dealAround(shop: Shop, m: Memory, random: () => number = Math.random): ReturnType<typeof deal> {
  const [first] = five(shop, m.visit.slice(-1), [], [], 0);
  if (!first) return deal(shop, m, random);
  /** With the best card in the place of the one that goes, and the first card before all */
  const around = (cards: Card[], goes: Card | undefined) => {
    const [best, ...others] = cards;
    const four = goes === best || !best ? others : others.map((card) => (card === goes ? best : card));
    return { cards: [first, ...four], memory: { ...m, shown: [...m.shown, ...[first, ...four].map(({ row }) => row)] } };
  };
  const { cards } = deal(shop, m, random);
  const there = cards.find(({ row, src }) => row === first.row && src === "engine");
  if (there) return around(cards, there);
  // The visit alone would not have brought it. Then one of the engine's cards goes, so that at most two are of one film or main singer.
  const without = deal(shop, { ...m, shown: [...m.shown, first.row] }, random).cards;
  const engine = [...without.slice(1), ...without.slice(0, 1)].filter(({ src }) => src === "engine");
  return around(without, engine.find((goes) => !crowded(shop, [first, ...engine.filter((card) => card !== goes)])) ?? engine[0]);
}

/** Are more than two of one film, or of one main singer? */
function crowded(shop: Shop, cards: Card[]): boolean {
  const songs = cards.map(({ row }) => shop.song(row));
  return songs.some(({ film, singers: [main] }) => songs.filter((other) => film >= 0 && other.film === film).length > 2 || songs.filter((other) => main !== undefined && other.singers[0] === main).length > 2);
}

interface Stand { queue: Queue; visit: readonly number[] }

/** Keeps where the visitor is now, if they have said yes. Rarely: a moment after a change, and when the page goes out of sight. */
export class Keeping {
  private now: Stand;
  /** What the record holds, or need not hold. queue: null while it may still hold the one of an earlier visit, though another has begun */
  private kept: { queue: Queue | null; visit: readonly number[] };
  /** The queue as it was written last */
  private text = "";
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** visit: as it has come from the record, so there is no need to write it again */
  constructor(private readonly own: Own, private readonly song: (row: number) => Left, visit: readonly number[]) {
    this.now = this.kept = { queue: EMPTY, visit: visit.slice(-NEWEST) };
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.write(); });
    addEventListener("pagehide", () => this.write()); // some browsers do not say the first when a page is left
  }

  /** After every change of the page. */
  look(queue: Queue, visit: readonly number[]): void {
    this.now = { queue, visit: visit.slice(-NEWEST) };
    // Without a yes the record holds nothing, also when it held something before "Delete everything". After a yes all of it is new.
    if (this.own.mine.may !== "yes") [this.kept, this.text] = [{ queue: EMPTY, visit: [] }, ""];
    // Even if this queue is closed again before we write: the one of before is over.
    if (queue !== EMPTY && this.kept.queue === EMPTY) this.kept = { ...this.kept, queue: null };
    if (this.timer === undefined && this.may && this.changed.length) this.timer = setTimeout(() => this.write(), PAUSE);
  }

  private get may(): boolean {
    return this.own.mine.may === "yes" && !this.own.refused;
  }

  private get changed(): (keyof Stand)[] {
    const { now, kept } = this;
    return [...(now.queue === kept.queue ? [] : ["queue" as const]), ...(String(now.visit) === String(kept.visit) ? [] : ["visit" as const])];
  }

  private write(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    const { changed, now } = this;
    if (!this.may || !changed.length) return;
    this.kept = now;
    const part: Partial<Going> = {};
    if (changed.includes("queue")) {
      const queue = keepQueue(now.queue, this.song);
      const text = JSON.stringify(queue && { ...queue, at: 0 });
      if (text !== this.text) part.queue = queue; // otherwise only our picks have changed
      this.text = text;
    }
    if (changed.includes("visit")) part.visit = now.visit.length ? { at: Date.now(), songs: now.visit.map(this.song), quiet: false } : null;
    if (Object.keys(part).length) this.own.leave(part);
  }
}
