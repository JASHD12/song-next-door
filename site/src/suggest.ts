// Songs that fit a whole list, not only its end. The ranking in rank.ts listens to five songs at a time, so it is asked several
// times, each time with five songs from all over the list, and its answers are added up.
// Nothing here draws: suggest.tsx does. The phone app uses this file too.
import type { Library } from "./library.ts";
import { NEWEST, type Pick, picks, POPULAR, type Shop } from "./rank.ts";

/** So many songs speak for a list. Each may need a file of next songs, of about 25 KB, so there are never more than ten to load */
const VOICES = 10;
/** So many picks of each answer count */
const EACH = 20;
/** The first pick of an answer counts 1/5, the next one 1/6, and so on: the sixth place in two answers is as good as the first in one */
const TOP = 5;
/** So many suggestions are worked out at a time, and so many of them are on the page */
const TEN = 10;
export const FIVE = 5;
/** Songs by one main singer, and from one film, that stand together. The same as in rank.ts */
const MOST = 2;

/** The songs that speak for a list: one from each tenth of it. Rather one whose next songs are there already. luck chooses among the others. */
export function voices(lib: Library, rows: number[], luck: number): number[] {
  const parts = Math.min(VOICES, rows.length);
  const cut = (i: number) => Math.floor((i * rows.length) / parts);
  return Array.from({ length: parts }, (_, i) => rows.slice(cut(i), cut(i + 1))).flatMap((part) => {
    const there = part.filter((row) => lib.shop.next.has(row));
    const from = there.length ? there : part;
    return from.slice(Math.floor(luck * from.length)).slice(0, 1);
  });
}

/** What the ranking is asked with: each song is the newest one once, which counts most, and the others with it come from all over the list. */
const draws = (songs: number[]): number[][] => songs.map((_, first) => {
  const part = (i: number) => Math.floor((i * Math.min(NEWEST, songs.length)) / songs.length);
  return [...songs.slice(first), ...songs.slice(0, first)].filter((_, i) => part(i) !== part(i - 1)).reverse();
});

/** The first of these picks that go together, and with the songs beside them: see MOST. Two versions of one song never do. */
function together(shop: Shop, found: Pick[], beside: number[], most: number): Pick[] {
  const out: Pick[] = [];
  for (const pick of found) {
    if (out.length === most) break;
    const { film, singers: [main] } = shop.song(pick.row);
    const others = [...beside, ...out.map(({ row }) => row)];
    const fromFilm = others.filter((row) => film >= 0 && shop.song(row).film === film);
    const bySinger = others.filter((row) => main !== undefined && shop.song(row).singers[0] === main);
    const again = others.some((row) => shop.base(row) === shop.base(pick.row));
    if (!again && fromFilm.length < MOST && bySinger.length < MOST) out.push(pick);
  }
  return out;
}

/**
 * Ten songs that fit the list, best first. The more answers name a song, the better. No more than two are by one main singer or from one film.
 *
 * rows: the songs of the list. without: songs that the listener does not want. None of these comes, and no other version of them either.
 * luck: a random number from 0 up to, but not including, 1. In a long list it decides which songs speak.
 * What stands next to those has to be loaded before: see voices(). Songs without it have no say. If it is there for none, popular songs come.
 */
export function suggest(lib: Library, rows: number[], without: number[], luck: number): Pick[] {
  const { shop } = lib;
  const all = voices(lib, rows, luck);
  const there = all.filter((row) => shop.next.has(row));
  const found = new Map<number, { pick: Pick; points: number; sum: number }>();
  for (const visit of draws(there.length ? there : all)) {
    for (const [place, pick] of picks(shop, visit, [], [...rows, ...without], EACH).entries()) {
      // Popular songs, which only fill up an answer, come last.
      const points = pick.because < 0 ? 0 : 1 / (TOP + place);
      const old = found.get(pick.row);
      if (!old) {
        found.set(pick.row, { pick, points, sum: points });
        continue;
      }
      old.sum += points;
      // Each reason is true. The first one in the order of section 7.4 of HANDOVER.md says most, and the last one, a guess, least.
      const { reason } = old.pick;
      if (points && (pick.reason < reason || (pick.reason === reason && points > old.points))) Object.assign(old, { pick, points });
    }
  }
  const best = [...found.values()].sort((a, b) => b.sum - a.sum || a.pick.row - b.pick.row);
  return together(shop, best.map(({ pick }) => pick), [], TEN);
}

/** Languages that have the same code on the web as here. English is left out: so many phones in India are set to it that it says nothing about songs */
const SPOKEN = /^(hi|ta|pa|te|ml|ur|bn|kn|mr|gu)\b/;

/**
 * For an empty list of a listener without likes: ten of the best-known songs in their languages.
 *
 * heard: songs that they chose here. Each language comes as often as it does among these. Without any, the languages of their device count,
 * such as "ta-IN", and without those all songs. chosen: in the phone app, the codes of the languages that they chose. These count before the device's.
 */
export function wellKnown({ shop }: Library, heard: number[], device: readonly string[], without: number[], chosen: readonly string[] = []): Pick[] {
  const count = new Map<string, number>();
  const add = (language: string) => { if (language) count.set(language, (count.get(language) ?? 0) + 1); };
  for (const row of heard) add(shop.song(row).language);
  if (!count.size) for (const code of chosen) add(code);
  if (!count.size) for (const name of new Set(device.map((name) => SPOKEN.exec(name)?.[1] ?? ""))) add(name);
  const lists = [...count].map(([language, share]) => ({ rows: shop.popular(language), share }));
  if (!lists.length) lists.push({ rows: shop.songs.slice(0, shop.shipped).map((_, row) => row), share: 1 });
  const seen = new Set([...heard, ...without].map((row) => shop.base(row)));
  // The more songs somebody chose in a language, the sooner its next one has its turn.
  const turns = lists.flatMap(({ rows, share }) => rows.filter((row) => !seen.has(shop.base(row))).slice(0, 5 * TEN).map((row, i) => ({ row, turn: (i + 0.5) / share })));
  turns.sort((a, b) => a.turn - b.turn || a.row - b.row);
  return together(shop, turns.map(({ row }) => ({ row, reason: POPULAR, because: -1 })), [], TEN);
}

/** What we know about the listener, for a list that is still empty. Rows, newest first */
export interface Listener {
  likes(): number[];
  /** Everything else that they chose here */
  heard(): number[];
  /** Songs that they skipped on a card */
  skipped(): number[];
  /** navigator.languages */
  device: readonly string[];
  /** Codes of the languages that they chose, if there is such a choice: in the phone app */
  chosen?: readonly string[];
}

/** The suggestions under one list, as long as the page is open: whoever comes back to the list finds them as they were. */
export class Suggested {
  /** The songs on the page, each in its place */
  shown: Pick[] = [];
  /** "" before load(). open: these are all, and none means that nothing is left */
  state: "" | "loading" | "failed" | "open" = "";
  private rows: number[] = [];
  /** Every song that has been in the list, and every one that has been suggested. None of them is suggested again */
  private readonly listed = new Set<number>();
  private readonly seen = new Set<number>();
  /** Goes up with every load(), so that an earlier one says nothing any more */
  private turn = 0;

  /** fetched: loads what we know about the songs next to these. false: it did not work */
  constructor(
    private readonly lib: Library,
    private readonly fetched: (rows: number[]) => Promise<boolean>,
    private readonly listener: Listener,
    private readonly luck = Math.random(),
  ) {}

  /** What the suggestions have to fit: the songs of the list, or the likes as long as it is empty. */
  private get fit(): number[] {
    return this.rows.length ? this.rows : this.listener.likes();
  }

  /**
   * The list as it is now. A suggestion goes only if it is in the list by now, or if the song that brought it was taken out. Another one
   * comes in its place, and the others stay where they are.
   */
  follow(rows: number[]): void {
    if (rows.length === this.rows.length && rows.every((row, i) => row === this.rows[i])) return;
    this.rows = rows;
    for (const row of rows) this.listed.add(row);
    if (this.state === "open") this.fill(({ row, because }) => !rows.includes(row) && (rows.includes(because) || !this.listed.has(because)));
  }

  /** Loads what is missing: ten files at most, and none that is there. The first time it ends with suggestions, or with "failed". */
  async load(): Promise<void> {
    const speak = voices(this.lib, this.fit, this.luck);
    const there = (row: number) => this.lib.shop.next.has(row);
    const turn = ++this.turn;
    if (this.state !== "open") this.state = "loading";
    // One by one, so that those which come count, even if another one does not.
    await Promise.all(speak.filter((row) => !there(row)).map((row) => this.fetched([row])));
    if (turn !== this.turn || this.state === "open") return;
    this.state = !speak.length || speak.some(there) ? "open" : "failed";
    if (this.state === "open") this.fill(() => true);
  }

  /** Five others. Those that are there now do not come back. */
  others(): void {
    this.fill(() => false);
  }

  /** Each suggestion that does not stay makes room for another one. */
  private fill(stays: (pick: Pick) => boolean): void {
    const { lib, listener, fit } = this;
    const beside = this.shown.filter(stays).map(({ row }) => row);
    const without = [...this.listed, ...this.seen, ...listener.skipped()];
    const ten = fit.length ? suggest(lib, fit, without, this.luck) : wellKnown(lib, listener.heard(), listener.device, without, listener.chosen);
    const fresh = together(lib.shop, ten, beside, FIVE - beside.length);
    for (const { row } of fresh) this.seen.add(row);
    this.shown = [...this.shown.flatMap((pick) => (stays(pick) ? [pick] : fresh.splice(0, 1))), ...fresh];
  }
}
