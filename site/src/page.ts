// What is on the page now, and what happens when the visitor does something. Sections 7.1 and 7.3 of HANDOVER.md.
// Nothing here draws: app.tsx does, each time changed() is called.
import { Apple } from "./apple.ts";
import { type Kind, send } from "./events.ts";
import { Files } from "./files.ts";
import type { Library } from "./library.ts";
import { Listening } from "./listening.ts";
import { choose, deal, type Memory, NOTHING, skip } from "./memory.ts";
import { Player } from "./player.ts";
import { type Card, NEWEST, type Pick, picks } from "./rank.ts";
import { CLIPS, FULL } from "./settings.ts";

export type View =
  /** gone: a link led here whose song we do not know */
  | { at: "start"; gone: boolean }
  /** The number in the address is unknown so far. It may be a song from the chart */
  | { at: "waiting" }
  | { at: "song"; row: number };

export interface Dealt { card: Card; mark: "" | "liked" | "skipped" }

/** So many picks are asked for to find a few with a video. Asking only for a few runs dry within an hour (tried with 200 made-up visitors) */
const MANY = 60;
/** How long an unknown number waits for the chart songs of our own server */
const PATIENCE = 3000;

export class Page {
  songs: "loading" | "failed" | "open" = "loading";
  /** There once songs is "open" */
  lib: Library | null = null;
  view: View = { at: "start", gone: false };
  /** The cards under the song on screen, the large one first. An empty list: nothing is left to show */
  cards: "loading" | "failed" | Dealt[] = [];
  memory: Memory = NOTHING;
  /** The language whose songs the start view lists, "" for none */
  language = "";
  /** The song whose panel of other apps is open */
  panel: number | null = null;
  /** Covers, clips and badges. null when they are switched off: then the page never talks to Apple */
  readonly apple = CLIPS ? new Apple(() => this.changed()) : null;
  readonly player = CLIPS ? new Player(() => this.changed()) : null;
  /** Full songs in the dock. null when they are switched off: then the page never talks to YouTube */
  readonly listening = FULL ? new Listening({
    tell: () => this.changed(),
    after: (row, without, most) => this.after(row, without, most),
    heard: (row) => { this.memory = choose(this.memory, row); },
    // Not a song that the visitor had chosen or liked before: that they go on early does not make it a wrong one.
    passed: (row) => { if (!this.memory.visit.includes(row)) this.memory = skip(this.memory, row); },
  }) : null;
  /** Where to look after a change that the visitor asked for. count goes up each time */
  look: { at: "top" | "cards" | "list"; count: number } = { at: "top", count: 0 };

  private readonly files = new Files();
  private readonly watchers = new Set<() => void>();
  private chart: Promise<void> = Promise.resolve();
  /** Goes up with every change of view, so that a late answer to an earlier one is dropped */
  private turn = 0;
  private listAt = 0;

  /** Calls draw after every change. Returns the way to stop that. */
  watch(draw: () => void): () => void {
    this.watchers.add(draw);
    return () => this.watchers.delete(draw);
  }

  private changed(): void {
    for (const draw of this.watchers) draw();
  }

  /** Loads the songs, then shows what the address asks for. again: after "Try again" */
  async load(again = false): Promise<void> {
    this.songs = "loading";
    this.changed();
    try {
      this.lib = await this.files.library(again);
    } catch {
      this.songs = "failed";
      this.changed();
      return;
    }
    this.songs = "open";
    if (again) this.lookAt("top"); // the button that was tapped is gone
    this.chart = this.files.chart(this.lib);
    const videos = this.listening && this.files.videos(this.lib);
    await this.follow();
    if (videos) this.listening?.know(await videos);
  }

  /** Shows what the address asks for: after loading, and after the browser's Back or Forward. */
  async follow(): Promise<void> {
    const { lib } = this;
    if (!lib) return;
    this.panel = null; // on some phones Back leaves the page's panel open
    const turn = ++this.turn;
    const asked = new URLSearchParams(location.search).get("song");
    if (!asked) return this.start(false);
    const id = Number(asked);
    if (!lib.shop.rowOf.has(id)) {
      this.view = { at: "waiting" };
      this.changed();
      await Promise.race([this.chart, new Promise((done) => setTimeout(done, PATIENCE))]);
      if (turn !== this.turn) return;
    }
    const row = lib.shop.rowOf.get(id);
    if (row === undefined) this.start(true);
    else this.show(row);
  }

  /** The visitor picks a song from search, the examples or a list, or goes to the song of a card. A new step for the browser's Back. */
  pick(row: number): void {
    if (!this.lib) return;
    if (this.view.at === "start") this.listAt = scrollY;
    const address = `/?song=${this.lib.shop.song(row).id}`;
    // The same song again is not a new step: Back would seem to do nothing.
    if (location.pathname + location.search !== address) history.pushState(null, "", address);
    this.lookAt("top");
    this.show(row);
  }

  /** "Five more", and "Try again" when the cards could not be loaded. */
  more(): void {
    if (this.view.at !== "song") return;
    this.lookAt("cards");
    void this.fill(this.view.row);
  }

  /** Like and Skip mark their own card and change the next five. Nothing else on the page moves, and there is no way back. */
  vote(dealt: Dealt, mark: "liked" | "skipped"): void {
    if (dealt.mark || !this.lib) return;
    dealt.mark = mark;
    const { row } = dealt.card;
    this.memory = mark === "liked" ? choose(this.memory, row) : skip(this.memory, row);
    // A liked song counts for the next five: fetch its list now, so that they come at once.
    if (mark === "liked") this.files.next(this.lib, [row]).catch(() => { /* "Five more" asks again */ });
    this.tell(mark === "liked" ? "like" : "skip", row);
    this.changed();
  }

  /** Starts the clip of a song, or stops it if it is playing. */
  clip(row: number): void {
    const id = this.lib?.shop.song(row).id ?? 0;
    const clip = this.apple?.track(id)?.clip;
    if (this.player?.song === id) this.player.stop();
    else if (clip) {
      this.player?.start(id, clip);
      this.tell("clip", row);
    }
  }

  /** "Play full song". While the dock is open, nothing from Apple is on the page, because the dock belongs to YouTube. */
  play(row: number): void {
    if (!this.listening?.videoOf(row)) return;
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    this.listening.play(row);
  }

  /** Our picks after a full song: the best ones that have a video. */
  private async after(row: number, without: number[], most: number): Promise<Pick[]> {
    const { lib, listening } = this;
    if (!lib || !listening) return [];
    const { visit } = choose(this.memory, row);
    await this.files.next(lib, visit.slice(-NEWEST)).catch(() => { /* then popular songs follow */ });
    return picks(lib.shop, visit, this.memory.skipped, without, MANY).filter((p) => listening.videoOf(p.row)).slice(0, most);
  }

  /** Opens or closes the list "Up next". */
  upNext(open: boolean): void {
    if (!this.listening) return;
    this.panel = null;
    this.listening.listed = open;
    this.changed();
  }

  /** Closes the dock. The covers and clips come back. */
  closeDock(): void {
    this.panel = null; // it has links to other apps, and Apple's covers may not stand beside those
    this.listening?.close();
    this.covers();
  }

  /** The visitor leaves for the song's page at Apple or for another app. */
  left(row: number): void {
    this.tell("open", row);
  }

  /** Tells our own server about a tap on a card. The song on screen is not on a card, so taps on it are never sent. */
  private tell(kind: Kind, row: number): void {
    const { lib, view, cards } = this;
    if (!lib || view.at !== "song" || typeof cards === "string") return;
    const at = cards.findIndex(({ card }) => card.row === row);
    const card = cards[at]?.card;
    if (card) send({ kind, from: lib.shop.song(view.row).id, to: lib.shop.song(row).id, card: at + 1, src: card.src, version: lib.file.version });
  }

  /** Opens the panel of other apps, which stops a clip. null closes it. */
  open(row: number | null): void {
    this.player?.stop();
    this.panel = row;
    if (row !== null && this.listening) this.listening.listed = false;
    this.changed();
  }

  /** The visitor taps the name of the site. */
  home(): void {
    if (location.search) history.pushState(null, "", "/");
    this.turn++;
    this.lookAt("top");
    this.start(false);
  }

  /** The visitor uses Back or Forward. */
  step(): void {
    this.lookAt(location.search ? "top" : "list");
    void this.follow();
  }

  /** Opens or closes the list of a language. */
  list(code: string): void {
    this.language = this.language === code ? "" : code;
    this.changed();
  }

  /** Where the start view was scrolled to when the visitor left it */
  get startAt(): number {
    return this.listAt;
  }

  private lookAt(at: "top" | "cards" | "list"): void {
    this.look = { at, count: this.look.count + 1 };
  }

  private start(gone: boolean): void {
    this.view = { at: "start", gone };
    this.player?.stop();
    this.apple?.want([]);
    this.changed();
  }

  private show(row: number): void {
    this.view = { at: "song", row };
    this.memory = choose(this.memory, row);
    this.player?.stop();
    void this.fill(row);
  }

  /** "Five new": new cards under the song on screen, for the visit as it is now. */
  private async fill(onScreen: number): Promise<void> {
    const { lib } = this;
    if (!lib) return;
    if (this.player?.song !== lib.shop.song(onScreen).id) this.player?.stop(); // its card leaves the page
    this.apple?.want([]); // nobody waits for the covers of the cards before
    const turn = ++this.turn;
    const missing = this.memory.visit.slice(-NEWEST).filter((row) => !lib.shop.next.has(row));
    if (missing.length) {
      this.cards = "loading";
      this.changed();
      const came = await this.files.next(lib, missing).then(() => true, () => false);
      if (turn !== this.turn) return;
      if (!came) {
        this.cards = "failed";
        this.covers();
        return this.changed();
      }
    }
    const { cards, memory } = deal(lib.shop, this.memory);
    this.memory = memory;
    this.cards = cards.map((card) => ({ card, mark: "" }));
    this.covers();
    this.changed();
  }

  /** One call to Apple for the song on screen and its cards. None while the dock is open. */
  private covers(): void {
    const { lib, view, cards } = this;
    if (!lib || view.at !== "song" || this.listening?.open) return;
    const rows = typeof cards === "string" ? [] : cards.map(({ card }) => card.row);
    this.apple?.want([view.row, ...rows].map((row) => lib.shop.song(row).id));
  }
}
