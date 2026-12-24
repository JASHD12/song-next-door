// The visit: the songs that the next picks are based on. Section 6.6 of HANDOVER-APP.md. What a choice and a skip do to it stands in the
// website's memory.ts. The website forgets it with every reload. Here it is saved, and there again after a restart.
import type { Dealt, From, Key, Songs, Store, Visit } from "./contracts.ts";
import { type Card, choose, counting, deal, type Library, type Memory, NOTHING, skip } from "./shared.ts";

export interface VisitNeeds { songs: Songs; store: Store; now: () => number; random: () => number; uuid: () => string }

const MINUTE = 60_000;
/** After so long without a tap the visit is over */
const PAUSE = 4 * 60 * MINUTE;
/** So many songs of a visit are kept */
const MOST = 50;
/** A full set of cards */
const SET = 5;

/** Home's cards. newest: the song that they come after. lib: the song list that their rows belong to, null while they are on their way */
interface Front { newest: number | undefined; lib: Library | null; dealt: Card[]; cards: Promise<Card[]> }

/** Rows of the songs with these Apple numbers. What the list does not have, or not yet, is left out */
const rowsOf = (lib: Library, ids: number[]): number[] => ids.flatMap((id) => lib.shop.rowOf.get(id) ?? []);

/** What the store cannot write lasts until the end of this run. Nobody waits for it */
const quietly = (work: Promise<unknown>): void => { work.catch(() => {}); };

/** The saved visit. Nothing, if there is none or anything is wrong with it */
function read(text: string | undefined): { songs: number[]; tap: number } {
  try {
    const { songs, tap } = JSON.parse(text ?? "") as { songs: unknown; tap: unknown };
    if (Array.isArray(songs) && songs.every((id) => Number.isSafeInteger(id)) && typeof tap === "number") return { songs: (songs as number[]).slice(-MOST), tap };
  } catch { /* the first start */ }
  return { songs: [], tap: 0 };
}

export class PhoneVisit implements Visit {
  sid: string;
  /** With Apple's song numbers in place of rows: rows change with a newer song list, and a chart song of the saved visit gets its row late */
  private memory: Memory;
  /** When the listener last did something with this visit, and the time that is saved */
  private tapped: number;
  private saved: number;
  /** Apple number of the song whose page opened last. Cards are dealt for that page */
  private page = 0;
  /** The newest set of cards of each page, as long as an earlier one may still come. loading: so many are on their way */
  private readonly sets = new Map<number, Promise<Dealt>>();
  private loading = 0;
  private front: Front | null = null;
  /** The answer of `rows`, and what it was when the watchers were last told */
  private placed: number[] = [];
  private told: number[];
  private readonly watchers = new Set<() => void>();

  constructor(private readonly needs: VisitNeeds) {
    const { songs, store, uuid } = needs;
    const { songs: visit, tap } = read(store.setting("visit"));
    this.memory = { ...NOTHING, visit };
    this.tapped = this.saved = tap;
    this.sid = uuid();
    this.told = this.rows;
    // The songs have opened, chart songs have come, or a newer list has taken over
    songs.watch(() => {
      const moved = songs.lib?.shop.moved;
      if (moved?.size) this.memory = { ...this.memory, visit: this.memory.visit.map((id) => moved.get(id) ?? id) }; // the saved visit can be from before
      if (this.rows !== this.told) this.tell();
    });
  }

  /** The same list as long as nothing in it changes, so that a page can go by that */
  get rows(): number[] {
    const { lib } = this.needs.songs;
    const rows = lib ? rowsOf(lib, this.memory.visit) : [];
    if (rows.join() !== this.placed.join()) this.placed = rows;
    return this.placed;
  }

  watch(tell: () => void): () => void {
    this.watchers.add(tell);
    return () => { this.watchers.delete(tell); };
  }

  opened(row: number, from: From): void {
    const { songs, store } = this.needs;
    const id = this.idOf(row);
    if (id === undefined) return;
    if (from !== "card" && from !== "home" && this.over()) this.begin();
    this.page = id;
    this.add(id);
    quietly(store.heard(songs.kept(row)));
  }

  liked(row: number): void {
    const { songs, store } = this.needs;
    const id = this.idOf(row);
    if (id === undefined) return;
    this.add(id);
    quietly(store.like(songs.kept(row)));
    void songs.next([row]); // it counts for the next five, so that they come at once
  }

  skipped(row: number): void {
    const { songs, store } = this.needs;
    const id = this.idOf(row);
    if (id === undefined) return;
    this.memory = skip(this.memory, id);
    this.goOn();
    quietly(store.skip(songs.kept(row)));
    // The card says that it will not come again, so Home must not show it either
    if (this.front?.dealt.some((card) => card.row === row)) this.front = null;
    this.tell();
  }

  /**
   * The tap that ends a long pause does not bring the visit back to life: a tap always comes before a song from Search opens, and
   * then no visit would ever end. Only what the listener does with its songs and cards does.
   */
  tap(): void {
    if (!this.over()) this.goOn();
  }

  forget(): void {
    this.begin();
    this.save();
    this.tell();
  }

  deal(): Promise<Dealt> {
    this.goOn();
    if (!this.memory.visit.length && this.page) this.add(this.page); // "Five more" on a page that was still open while the visit was forgotten
    if (!this.loading++) this.sets.clear();
    const { page, memory: { visit } } = this;
    const set: Promise<Dealt> = this.ready(visit).then((skips) => {
      this.loading--;
      // This one comes late: the page has asked again meanwhile. The newer cards are the answer to both, and these were never shown
      const newer = this.sets.get(page);
      if (newer && newer !== set) return newer;
      const { songs } = this.needs;
      const { cards, afresh } = this.pick(visit, skips);
      this.memory = { ...this.memory, shown: [...(afresh ? [] : this.memory.shown), ...cards.flatMap((card) => this.idOf(card.row) ?? [])] };
      const behind = songs.lib ? counting(songs.lib.shop, rowsOf(songs.lib, visit)) : [];
      return { cards, real: behind.every((row) => songs.lib?.shop.next.has(row) && !songs.standIn(row)) };
    });
    this.sets.set(page, set);
    return set;
  }

  home(): Promise<Card[]> {
    const { songs } = this.needs;
    const newest = this.newest();
    if (this.front && this.front.newest === newest && (!this.front.lib || this.front.lib === songs.lib)) return this.front.cards;
    const { visit } = this.memory;
    const front: Front = {
      newest, lib: null, dealt: [],
      cards: this.ready(visit).then((skips) => {
        if (this.front !== front || this.newest() !== newest) return this.home(); // the visit went on meanwhile, or the songs have just opened
        front.lib = songs.lib;
        front.dealt = this.pick(visit, skips).cards;
        return front.dealt;
      }),
    };
    this.front = front;
    return front.cards;
  }

  /**
   * Five cards after these songs. None of them was on a card in this visit, nor skipped in the past 30 days. The app can stay open for
   * days, and then little is left: with fewer than five, those that were on a card may come again (afresh).
   */
  private pick(visit: number[], skips: Key[]): { cards: Card[]; afresh: boolean } {
    const { songs, random } = this.needs;
    const { lib } = songs;
    if (!lib) return { cards: [], afresh: false };
    const { skipped, shown } = this.memory;
    // The visit as it is now is in it, because cards can come late, for a page that the listener has left for another song
    const never = [...skips.flatMap((key) => songs.rowOf(key) ?? []), ...rowsOf(lib, this.memory.visit)];
    const without = (others: number[]) => deal(lib.shop, { visit: rowsOf(lib, visit), skipped: rowsOf(lib, skipped), shown: [...never, ...others] }, random).cards;
    const cards = without(rowsOf(lib, shown));
    if (cards.length >= SET) return { cards, afresh: false };
    const again = without([]);
    return again.length > cards.length ? { cards: again, afresh: true } : { cards, afresh: false };
  }

  /** Waits until the songs are open and the lists behind the cards are there. Answers with the skips of the past 30 days */
  private async ready(visit: number[]): Promise<Key[]> {
    const { songs, store } = this.needs;
    const skips = store.skips().catch(() => []);
    // Asking for a list can bring a newer song list, with other rows. Then the lists of those are needed. More than twice would be a fault of the site
    for (let tries = 0; tries < 3; tries++) {
      const lib = await this.library();
      await songs.next(counting(lib.shop, rowsOf(lib, visit)));
      if (songs.lib === lib) break;
    }
    return skips;
  }

  private library(): Promise<Library> {
    const { songs } = this.needs;
    return new Promise((done) => {
      if (songs.lib) return done(songs.lib);
      const stop = songs.watch(() => {
        if (!songs.lib) return;
        stop();
        done(songs.lib);
      });
    });
  }

  private idOf(row: number): number | undefined {
    return this.needs.songs.lib?.shop.songs[row]?.id;
  }

  /** The newest song of the visit that the song list has */
  private newest(): number | undefined {
    const row = this.rows.at(-1);
    return row === undefined ? undefined : this.idOf(row);
  }

  /** A clock that was set back by hours ends a visit too, or it would last until that time comes again */
  private over(): boolean {
    return this.memory.visit.length > 0 && Math.abs(this.needs.now() - this.tapped) > PAUSE;
  }

  /** Skips count until the end of this run, also in the next visit */
  private begin(): void {
    this.sid = this.needs.uuid();
    this.memory = { ...NOTHING, skipped: this.memory.skipped };
  }

  private add(id: number): void {
    const memory = choose(this.memory, id);
    this.memory = { ...memory, visit: memory.visit.slice(-MOST) };
    this.tapped = this.needs.now();
    this.save();
    this.tell();
  }

  /** Saves the time once a minute at most: not every touch is worth writing */
  private goOn(): void {
    this.tapped = this.needs.now();
    if (this.memory.visit.length && Math.abs(this.tapped - this.saved) > MINUTE) this.save();
  }

  private save(): void {
    const { visit } = this.memory;
    this.saved = this.tapped;
    quietly(this.needs.store.set("visit", visit.length ? JSON.stringify({ songs: visit, tap: this.tapped }) : null));
  }

  private tell(): void {
    this.told = this.rows;
    for (const tell of [...this.watchers]) tell();
  }
}
