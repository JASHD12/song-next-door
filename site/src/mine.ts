// What the visitor keeps on their own device, in one record. It never reaches us. Rule 6 of HANDOVER.md.
// Songs and lists are written only after a yes to the question in keep.tsx. Until then, and after a no, they last until the page is closed.
// The settings of YouTube's player are written as soon as the visitor has chosen them: the notice in the dock is the question for those.
// The phone app reads this file too. So it takes nothing from page.ts, not even a type, and touches the browser only inside Own.
import { CHARTS } from "./charts.ts";
import { type Going, readGoing } from "./going-on.ts";
import type { Library } from "./library.ts";
import type { Facts } from "./words.ts";

const KEY = "song-next-door";
/** Goes up when the notice about YouTube's player says something new. Then every visitor sees it again. */
export const NOTICE = 1;
/** Stands under our name in the file for a new phone. Goes up when that file gets a new shape */
const FILE = 1;
/** The most that we keep. title and name: letters, of a title or singer and of the name of a list. songs: in one list. file: letters in a file that comes in */
export const MOST = { title: 200, name: 80, likes: 2000, lately: 200, lists: 100, songs: 500, file: 10_000_000 };
/** For a list without a name, so that it can be read and tapped */
const NAMELESS = "My list";

/** A song as it was when it was kept: it stays readable when it leaves our list */
export interface Saved {
  /** Apple song number */
  id: number;
  title: string;
  /** Main singer, "" for none */
  singer: string;
  /** Milliseconds */
  at: number;
  /** The language whose chart it is from. Then only a link that names the chart finds it: see songLink() */
  chart?: string;
}
export interface OwnList {
  /** At most nine digits: it stands in the address of the list */
  id: number;
  name: string;
  /** Milliseconds */
  made: number;
  /** In the visitor's order, each song once */
  songs: Saved[];
}

export interface Mine {
  /** The notice that the visitor agreed to, 0 for none */
  agreed: number;
  /** Our picks go on by themselves when the visitor's own songs are over */
  keep: boolean;
  /** The small form of the player, on phones */
  small: boolean;
  /** May we keep songs and lists on this device? "" for not answered. A no is not written down, because it says: keep nothing */
  may: "" | "yes" | "no";
  /** Single letters on the keyboard are short cuts. Like songs and lists: written only after a yes */
  keys: boolean;
  /** Newest first, 2,000 at most */
  likes: Saved[];
  /** Newest first, 200 at most */
  lately: Saved[];
  /** In the order in which they were made, 100 at most, with 500 songs each */
  lists: OwnList[];
  /** Where the visitor stopped, for two weeks: see going-on.ts. Missing if there is nothing to go on with */
  going?: Going;
}
type Player = Pick<Mine, "agreed" | "keep" | "small">;

/** Text from outside: one line, not too long, without signs that turn round the text beside them and without halves of a letter. "" for anything else */
export function tidy(text: unknown, most: number): string {
  if (typeof text !== "string") return "";
  const line = text.slice(0, 4 * most).replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]+/gu, " ").trim();
  return [...line].slice(0, most).join("").trim();
}

/** A whole number from 0 to `most`. 0 for anything else */
const whole = (x: unknown, most: number): number => (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= most ? (x as number) : 0);
/** The last millisecond that a date can name */
const END = 8.64e15;

function songFrom(x: unknown): Saved | null {
  const { id, title, singer, at, chart } = Object(x);
  const song = { id: whole(id, 999_999_999_999), title: tidy(title, MOST.title), singer: tidy(singer, MOST.title), at: whole(at, END), ...(CHARTS.has(chart) && { chart: chart as string }) };
  return song.id && song.title ? song : null;
}

/** Reads each entry, and leaves out what is none of ours or stands there twice. */
function each<T extends { id: number }>(x: unknown, read: (x: unknown) => T | null, most: number): T[] {
  const found = new Map<number, T>();
  for (const entry of Array.isArray(x) ? x : []) {
    if (found.size === most) break;
    const one = read(entry);
    if (one && !found.has(one.id)) found.set(one.id, one);
  }
  return [...found.values()];
}

function listFrom(x: unknown): OwnList | null {
  const { id, name, made, songs } = Object(x);
  const list = { id: whole(id, 999_999_999), name: tidy(name, MOST.name) || NAMELESS, made: whole(made, END), songs: each(songs, songFrom, MOST.songs) };
  return list.id ? list : null;
}

/** Likes, songs lately played and lists, in a record or in a file */
const thingsFrom = (x: Partial<Record<keyof Mine, unknown>>): Pick<Mine, "likes" | "lately" | "lists"> =>
  ({ likes: each(x.likes, songFrom, MOST.likes), lately: each(x.lately, songFrom, MOST.lately), lists: each(x.lists, listFrom, MOST.lists) });

/** The record as it was written. What is missing or makes no sense is as on the first visit. */
export function readMine(text: string | null): Mine {
  let x: Partial<Record<keyof Mine, unknown>> = {};
  try {
    x = Object(JSON.parse(text ?? "{}"));
  } catch { /* not ours, or broken: begin anew */ }
  const may = x.may === "yes" ? "yes" : "";
  const going = may && readGoing(x.going, { song: songFrom, line: tidy });
  return { agreed: whole(x.agreed, 1000), keep: x.keep === true, small: x.small === true, may, keys: !may || x.keys !== false, ...thingsFrom(may ? x : {}), ...(going && { going }) };
}

/** The same things under the numbers that the songs have now. If both numbers of a song were there, it stays once, at its first place. */
function renumbered<T extends Pick<Mine, "likes" | "lately" | "lists"> & { going?: Going }>(things: T, moved: ReadonlyMap<number, number>): T {
  if (!moved.size) return things;
  const now = <S extends { id: number }>(song: S): S => ({ ...song, id: moved.get(song.id) ?? song.id });
  const once = (songs: Saved[]): Saved[] => each(songs.map(now), (song) => song as Saved, songs.length);
  const { likes, lately, lists, going } = things;
  const out = { ...things, likes: once(likes), lately: once(lately), lists: lists.map((list) => ({ ...list, songs: once(list.songs) })) };
  if (going) out.going = { queue: going.queue && { ...going.queue, songs: going.queue.songs.map(now) }, visit: going.visit && { ...going.visit, songs: going.visit.songs.map(now) } };
  return out;
}

const has = (songs: Saved[], id: number) => songs.some((song) => song.id === id);
const without = (songs: Saved[], id: number) => songs.filter((song) => song.id !== id);
/** Puts a song where its time belongs, newest first. If there are too many, the oldest goes. */
function byTime(songs: Saved[], song: Saved, most: number): Saved[] {
  const at = songs.findIndex((other) => other.at <= song.at);
  return songs.toSpliced(at < 0 ? songs.length : at, 0, song).slice(0, most);
}
/** Adds those that are not there yet, as long as there is room. Those that are there all stay. */
function join(songs: Saved[], more: Saved[], most: number): Saved[] {
  const added = more.filter(({ id }) => !has(songs, id)).slice(0, Math.max(0, most - songs.length));
  return added.length ? [...songs, ...added] : songs;
}
const newestFirst = (songs: Saved[]) => songs.toSorted((a, b) => b.at - a.at);

/** A change of the record. It may be done once more, on top of what another tab has written. If there is nothing to change, it returns the same record */
type Edit = (mine: Mine) => Mine;

/** What the visitor keeps, and the only place that reads and writes it. */
export class Own {
  private now = readMine(null);
  private asking = false;
  private refusing = false;
  /** What this page has changed and the device does not hold: without a yes, or because the browser refused */
  private waiting: Edit[] = [];
  /** The record on the device as we last saw it, undefined before the first look */
  private text: string | null | undefined;
  /** It has a yes in it */
  private held = false;
  /** Numbers that songs had by mistake, and their numbers now: from songs.json */
  private moved: ReadonlyMap<number, number> = new Map();

  /** tell: something has changed, so draw. */
  constructor(private readonly tell: () => void) {
    this.look();
    const follow = () => {
      if (!this.look()) return;
      this.write();
      this.tell();
    };
    addEventListener("storage", follow); // another tab has written
    addEventListener("pageshow", follow); // the browser shows a page again that it had put aside, and nobody told that page what happened meanwhile
  }

  /** The songs are here, and we know which of them had another number before. The device gets the new ones with the next change. */
  know(moved: ReadonlyMap<number, number>): void {
    this.moved = moved;
    this.now = renumbered(this.now, moved);
  }

  /** Never change it from outside. Each change makes a new one */
  get mine(): Mine { return this.now; }
  /** The question is on screen: may we keep it? With `refused` it is not a question any more: the page says that the browser does not let us */
  get asks(): boolean { return this.asking; }
  /** All of it is on this device. false before an answer, after a no, and when the browser refuses */
  get stored(): boolean { return this.held && this.now.may === "yes" && !this.waiting.length; }
  /** The browser does not let us keep anything, or it has no room for more. Everything works, until the page is closed */
  get refused(): boolean { return this.refusing; }

  /** The visitor answers. A yes also counts later, after a no: then everything that is there is kept. */
  answer(yes: boolean): void {
    this.asking = false;
    if (yes) {
      if (this.now.may !== "yes") {
        // After a no this page went its own way. What another tab keeps comes first, and ours on top of it.
        this.now = { ...this.now, may: "" };
        this.text = undefined;
        this.look();
        this.now = { ...this.now, may: "yes" };
      }
      this.write();
      this.asking = this.refusing; // it did not work, and the page says so
    } else if (!this.now.may) this.now = { ...this.now, may: "no" };
    this.tell();
  }

  /** The settings of YouTube's player. */
  set(player: Partial<Player>): void {
    this.look();
    const edit: Edit = (mine) => ({ ...mine, ...player });
    if (this.now.may === "yes") return this.change(edit);
    this.now = edit(this.now);
    const { agreed, keep, small } = this.now;
    // What another tab keeps stays in the record, also if this page has said no.
    this.put(this.held ? edit(readMine(this.text ?? null)) : { agreed, keep, small });
    this.tell();
  }

  /** Switches the short cuts of the keyboard on or off. */
  setKeys(on: boolean): void { this.change((mine) => (mine.keys === on ? mine : { ...mine, keys: on }), true); }

  liked(id: number): boolean { return has(this.now.likes, id); }
  /** song.at decides about its place: a song that was taken out goes back to where it stood. */
  like(song: Saved): void {
    const s = songFrom(song);
    if (s) this.change((mine) => (has(mine.likes, s.id) ? mine : { ...mine, likes: byTime(mine.likes, s, MOST.likes) }), true);
  }
  unlike(id: number): void { this.change((mine) => (has(mine.likes, id) ? { ...mine, likes: without(mine.likes, id) } : mine)); }

  /** A song whose page was opened from a tap, or that played in full. Nobody is asked because of it. song.at: as for like */
  heard(song: Saved): void {
    const s = songFrom(song);
    if (s) this.change((mine) => (mine.lately.some(({ id, at }) => id === s.id && at >= s.at) ? mine : { ...mine, lately: byTime(without(mine.lately, s.id), s, MOST.lately) }));
  }
  /** Takes it out of "Lately played". */
  unheard(id: number): void { this.change((mine) => (has(mine.lately, id) ? { ...mine, lately: without(mine.lately, id) } : mine)); }

  /** Where the visitor is now: see going-on.ts. Kept only after a yes, and nobody is asked because of it */
  leave(part: Partial<Going>): void {
    this.look();
    if (this.now.may === "yes") this.change((mine) => ({ ...mine, going: { queue: null, visit: null, ...mine.going, ...part } }));
  }

  /** Returns the number of the new list. 0: there are 100 already */
  make(name: string, songs: Saved[] = []): number {
    this.look();
    if (this.now.lists.length >= MOST.lists) return 0;
    // By chance and not in a row: a list from another tab or another phone may come later, and must not have the same.
    let id = 0;
    while (!id || this.now.lists.some((list) => list.id === id)) id = Math.floor(Math.random() * 1e9);
    const list = { id, name: tidy(name, MOST.name) || NAMELESS, made: Date.now(), songs: each(songs, songFrom, MOST.songs) };
    this.change((mine) => (mine.lists.length < MOST.lists ? { ...mine, lists: [...mine.lists, list] } : mine), true);
    return id;
  }
  /** Without a name nothing changes. */
  rename(list: number, name: string): void {
    const text = tidy(name, MOST.name);
    this.list(list, (l) => (text && text !== l.name ? { ...l, name: text } : l));
  }
  drop(list: number): void { this.change((mine) => (mine.lists.some(({ id }) => id === list) ? { ...mine, lists: mine.lists.filter(({ id }) => id !== list) } : mine)); }
  /** At the end. Nothing changes if the song is in the list already, or if there are 500 */
  addTo(list: number, song: Saved): void {
    const s = songFrom(song);
    if (s) this.list(list, (l) => (has(l.songs, s.id) || l.songs.length >= MOST.songs ? l : { ...l, songs: [...l.songs, s] }));
  }
  takeOut(list: number, id: number): void { this.list(list, (l) => (has(l.songs, id) ? { ...l, songs: without(l.songs, id) } : l)); }
  /** from and to: places in the list, 0 for the first */
  move(list: number, from: number, to: number): void {
    // The song that the visitor sees there: another tab may have changed the places since.
    const song = this.now.lists.find(({ id }) => id === list)?.songs[from];
    if (!song) return;
    this.list(list, (l) => {
      const at = l.songs.findIndex(({ id }) => id === song.id);
      const place = Math.min(Math.max(0, to), l.songs.length - 1);
      return at < 0 || at === place ? l : { ...l, songs: without(l.songs, song.id).toSpliced(place, 0, song) };
    });
  }

  /** Everything as one file, for a new phone. Without the settings: the notice of YouTube's player has to be read on each device. */
  file(): string {
    const { likes, lately, lists } = this.now;
    return JSON.stringify({ [KEY]: FILE, made: new Date().toISOString(), likes, lately, lists });
  }
  /** Only adds, as long as there is room. Returns how many different songs came in, and how many lists. null: not our file, and nothing has changed */
  restore(text: string): { songs: number; lists: number } | null {
    let x: Record<string, unknown> = {};
    try {
      if (text.length <= MOST.file) x = Object(JSON.parse(text));
    } catch { /* no file of ours */ }
    if (x[KEY] !== FILE) return null;
    const { likes, lately, lists } = renumbered(thingsFrom(x), this.moved);
    this.look();
    const before = this.now;
    this.change((mine) => {
      const [moreLikes, moreLately] = [join(mine.likes, likes, MOST.likes), join(mine.lately, lately, MOST.lately)];
      // A list that is here already, because the file comes from this phone or is read for the second time, gets the songs that it lacks.
      const longer = mine.lists.map((list) => {
        const songs = join(list.songs, lists.find(({ id }) => id === list.id)?.songs ?? [], MOST.songs);
        return songs === list.songs ? list : { ...list, songs };
      });
      const more = lists.filter(({ id }) => !mine.lists.some((list) => list.id === id)).slice(0, MOST.lists - mine.lists.length);
      const same = moreLikes === mine.likes && moreLately === mine.lately && !more.length && longer.every((list, i) => list === mine.lists[i]);
      return same ? mine : { ...mine, likes: newestFirst(moreLikes), lately: newestFirst(moreLately), lists: [...longer, ...more] };
    }, true);
    const { now } = this;
    const added = (songs: Saved[], was: Saved[] = []) => songs.filter(({ id }) => !has(was, id)).map(({ id }) => id);
    const came = [added(now.likes, before.likes), added(now.lately, before.lately), ...now.lists.map((list) => added(list.songs, before.lists.find(({ id }) => id === list.id)?.songs))];
    return { songs: new Set(came.flat()).size, lists: now.lists.length - before.lists.length };
  }

  /** "Delete everything on this device": as on the first visit, also in the other tabs. */
  forget(): void {
    try {
      localStorage.removeItem(KEY);
    } catch { /* then there is nothing */ }
    this.now = readMine(null);
    this.waiting = [];
    this.asking = this.refusing = this.held = false;
    this.text = undefined;
    this.look();
    this.tell();
  }

  private list(id: number, edit: (list: OwnList) => OwnList): void {
    this.change((mine) => {
      const before = mine.lists.find((list) => list.id === id);
      const after = before && edit(before);
      return !after || after === before ? mine : { ...mine, lists: mine.lists.map((list) => (list === before ? after : list)) };
    });
  }

  /** worth: something that the visitor wants to find again, so now is the time to ask. */
  private change(edit: Edit, worth = false): void {
    const looked = this.look();
    const next = edit(this.now);
    if (next !== this.now) {
      this.now = next;
      this.waiting.push(edit);
      if (worth && !next.may) this.asking = true;
    } else if (!looked) return;
    this.write();
    this.tell();
  }

  /** Takes over what another tab has written since we last looked. Returns if there was anything. */
  private look(): boolean {
    let text: string | null;
    try {
      text = localStorage.getItem(KEY);
    } catch {
      this.refusing = true;
      return false;
    }
    if (text === this.text) return false;
    this.text = text;
    const kept = renumbered(readMine(text), this.moved);
    const gone = this.held && !kept.may;
    this.held = kept.may === "yes";
    if (this.held && this.now.may !== "no") {
      this.now = this.waiting.reduce((mine, edit) => edit(mine), kept);
      if (!this.refusing) this.asking = false; // answered in the other tab
    } else if (gone && this.now.may === "yes") {
      // Everything was deleted, in the other tab or in the settings of the browser. It must not come back from here.
      this.now = kept;
      this.waiting = [];
      this.asking = false;
    } else {
      const { agreed, keep, small } = kept;
      this.now = { ...this.now, agreed, keep, small };
    }
    return true;
  }

  /** Writes what is waiting, if we may. */
  private write(): void {
    if (this.now.may !== "yes" || (this.held && !this.waiting.length)) return;
    if (this.put(this.now)) {
      this.held = true;
      this.refusing = false;
      this.waiting = [];
    } else {
      if (!this.refusing) this.asking = true; // the page says so, once
      this.refusing = true;
    }
  }

  private put(record: Mine | Player): boolean {
    const text = JSON.stringify(record);
    try {
      localStorage.setItem(KEY, text);
    } catch {
      return false;
    }
    this.text = text;
    return true;
  }
}

/** The song as it is now, to be kept. */
export const saved = ({ id, facts, chart }: { id: number; facts: Pick<Facts, "title" | "singers">; chart?: string }): Saved =>
  ({ id, title: facts.title, singer: facts.singers[0] ?? "", at: Date.now(), ...(chart && { chart }) });

/** Rows of the songs that we (still) have, in order. */
export const rowsOf = (lib: Library, songs: readonly Pick<Saved, "id">[]): number[] => songs.map(({ id }) => lib.shop.rowOf.get(id)).filter((row) => row !== undefined);
