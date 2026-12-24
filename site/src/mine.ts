// What the visitor keeps on their own device, in one record. It never reaches us. Rule 6 of HANDOVER.md.
// Nothing is written before the visitor has answered, liked or listed something.
import type { Library } from "./library.ts";
import type { Facts } from "./words.ts";

const KEY = "song-next-door";
/** Goes up when the notice about YouTube's player says something new. Then every visitor sees it again. */
export const NOTICE = 1;

/** A song as it was when it was kept: it stays readable when it leaves our list */
export interface Saved {
  id: number;
  title: string;
  singer: string;
  /** Milliseconds */
  at: number;
}
export interface OwnList { id: number; name: string; made: number; songs: Saved[] }

export interface Mine {
  /** The notice that the visitor agreed to, 0 for none */
  agreed: number;
  /** Our picks go on by themselves when the visitor's own songs are over */
  keep: boolean;
  /** The small form of the player, on phones */
  small: boolean;
  /** May we keep songs and lists on this device? "" for not asked yet */
  may: "" | "yes" | "no";
  likes: Saved[];
  lately: Saved[];
  lists: OwnList[];
}
type Player = Pick<Mine, "agreed" | "keep" | "small">;

/** The record as it was written. What is missing or makes no sense is as on the first visit. */
export function readMine(text: string | null): Player {
  let x: Partial<Record<keyof Mine, unknown>> = {};
  try {
    x = Object(JSON.parse(text ?? "{}"));
  } catch { /* not ours, or broken: begin anew */ }
  return { agreed: typeof x.agreed === "number" ? x.agreed : 0, keep: x.keep === true, small: x.small === true };
}

export function loadMine(): Player {
  try {
    return readMine(localStorage.getItem(KEY));
  } catch {
    return readMine(null); // the browser does not let us: it all works until the page is closed
  }
}

export function saveMine(mine: Player): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(mine));
  } catch { /* see above */ }
}

/** So many songs are remembered in "Lately played" */
const LATELY = 200;
const without = (songs: Saved[], id: number) => songs.filter((s) => s.id !== id);

/** The songs and lists that the visitor keeps. A stand-in until the real one comes: it remembers until the page is closed, and stores nothing. */
export class Own {
  readonly mine: Mine = { ...loadMine(), may: "", likes: [], lately: [], lists: [] };

  constructor(private readonly tell: () => void) {}

  /** The question is on screen: may we keep it? */
  get asks(): boolean { return false; }
  answer(yes: boolean): void { this.change({ may: yes ? "yes" : "no" }); }

  liked(id: number): boolean { return this.mine.likes.some((s) => s.id === id); }
  like(song: Saved): void { this.change({ likes: [song, ...without(this.mine.likes, song.id)] }); }
  unlike(id: number): void { this.change({ likes: without(this.mine.likes, id) }); }
  /** Newest first: songs whose page was opened from a tap, or that played in full */
  heard(song: Saved): void { this.change({ lately: [song, ...without(this.mine.lately, song.id)].slice(0, LATELY) }); }

  /** Returns the number of the new list */
  make(name: string, songs: Saved[] = []): number {
    const id = Math.max(0, ...this.mine.lists.map((l) => l.id)) + 1;
    this.change({ lists: [...this.mine.lists, { id, name, made: Date.now(), songs }] });
    return id;
  }
  rename(list: number, name: string): void { this.lists(list, (l) => ({ ...l, name })); }
  drop(list: number): void { this.change({ lists: this.mine.lists.filter((l) => l.id !== list) }); }
  addTo(list: number, song: Saved): void { this.lists(list, (l) => (l.songs.some((s) => s.id === song.id) ? l : { ...l, songs: [...l.songs, song] })); }
  takeOut(list: number, id: number): void { this.lists(list, (l) => ({ ...l, songs: without(l.songs, id) })); }
  move(list: number, from: number, to: number): void {
    this.lists(list, (l) => {
      const songs = [...l.songs];
      songs.splice(to, 0, ...songs.splice(from, 1));
      return { ...l, songs };
    });
  }

  /** Everything as one file, for a new phone. restore only adds. null: not our file, and nothing has changed */
  file(): string { return JSON.stringify(this.mine); }
  restore(_text: string): { songs: number; lists: number } | null { return null; }
  /** "Delete everything on this device" */
  forget(): void { this.change({ may: "", likes: [], lately: [], lists: [] }); }

  private lists(id: number, change: (list: OwnList) => OwnList): void { this.change({ lists: this.mine.lists.map((l) => (l.id === id ? change(l) : l)) }); }
  private change(what: Partial<Mine>): void {
    Object.assign(this.mine, what);
    this.tell();
  }
}

/** song: one as the page shows it. Without page.ts, because the phone app uses this file too and has a page of its own */
export const saved = ({ id, facts }: { id: number; facts: Pick<Facts, "title" | "singers"> }): Saved => ({ id, title: facts.title, singer: facts.singers[0] ?? "", at: Date.now() });

/** Rows of the songs that we (still) have, in order. */
export const rowsOf = (lib: Library, songs: Saved[]): number[] => songs.map(({ id }) => lib.shop.rowOf.get(id)).filter((row) => row !== undefined);
