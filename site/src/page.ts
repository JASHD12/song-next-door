// What is on the page now, and what happens when the visitor does something. Sections 7.1 and 7.3 of HANDOVER.md.
// Nothing here draws: app.tsx does, each time changed() is called.
import { asked, songLink, songPage } from "./address.ts";
import { Apple } from "./apple.ts";
import { type Kind, send, sendWrong } from "./events.ts";
import { Files } from "./files.ts";
import type { Library } from "./library.ts";
import { Listening } from "./listening.ts";
import { listOf, type More, moreOf } from "./lists.ts";
import { choose, deal, type Memory, NOTHING, skip } from "./memory.ts";
import { Player } from "./player.ts";
import { type Card, NEWEST, type Pick, picks } from "./rank.ts";
import { CLIPS, EXAMPLES, FULL } from "./settings.ts";
import { Paint } from "./wall.ts";
import { buttonLanguages, type Facts, factsOf, reasonText } from "./words.ts";

/** A song as the page shows it */
export interface Shown {
  /** Apple song number */
  id: number;
  /** Its row in the library */
  row: number;
  facts: Facts;
  /** The colour of its wall */
  colour: number;
  /** The address of its page */
  page: string;
}

/** A song on a card. src: who picked it */
export interface Dealt { song: Shown; reason: string; src: Card["src"]; mark: "" | "liked" | "skipped" }

export type View =
  /** The six songs to begin with, and the languages. gone: a link led here whose song or list we do not have */
  | { at: "start"; songs: Shown[]; languages: [code: string, name: string][]; gone: "" | "song" | "list" }
  /** What the address asks for is not there yet. chart: it may be a song from the chart */
  | { at: "waiting"; chart: boolean }
  | { at: "song"; song: Shown; more: More }
  /** all: so many songs belong to the list. songs: those on the page so far */
  | { at: "list"; title: string; songs: Shown[]; all: number };

/** What the build has put into a page, so that it is complete before the songs are loaded: see tools/song-pages.ts */
export interface Ready { version: string; view: View; cards: Dealt[] }

/** What the browser remembers with each step of its history: where the visitor left the start view or a list. A song gets five new cards on the way back, so it begins at the top */
interface Step { height?: number; songs?: number }

/** So many picks are asked for to find a few with a video. Asking only for a few runs dry within an hour (tried with 200 made-up visitors) */
const MANY = 60;
/** How long an unknown number waits for the chart songs of our own server */
const PATIENCE = 3000;
/** So many songs of a list at a time */
const SOME = 24;

export class Page {
  songs: "loading" | "failed" | "open" = "loading";
  /** There once songs is "open" */
  lib: Library | null = null;
  view: View;
  /** The next songs under the song on screen, the large one first */
  cards: Dealt[];
  /** loading: more cards will come. failed: they could not be loaded. open: these are all, and none means that nothing is left to show */
  street: "loading" | "failed" | "open" = "loading";
  memory: Memory = NOTHING;
  /** The song whose sheet with other apps is open */
  panel: Shown | null = null;
  /** Covers, clips and badges. null when they are switched off, because then the page never talks to Apple, and while the build draws */
  readonly apple: Apple | null = null;
  readonly player: Player | null = null;
  /** Full songs in the dock. null when they are switched off, because then the page never talks to YouTube, and while the build draws */
  readonly listening: Listening | null = null;
  /** Where to look after a change that the visitor asked for: at a height, or at the new cards. count goes up each time */
  look: { at: number | "cards"; count: number } = { at: 0, count: 0 };

  /** The songs of Apple's chart have come, so a search may find more than before */
  charted = false;

  private version: string;
  /** The first card came with the page, before the songs did */
  private early: boolean;
  private readonly files = new Files();
  private readonly paint = new Paint();
  private readonly watchers = new Set<() => void>();
  /** Videos that the visitor called wrong */
  private readonly wrong = new Set<string>();
  private chart: Promise<void> = Promise.resolve();
  /** Goes up with every change of view, so that a late answer to an earlier one is dropped */
  private turn = 0;

  constructor(ready: Ready) {
    this.version = ready.version;
    this.view = ready.view;
    this.cards = ready.cards;
    this.early = ready.cards.length > 0;
    if (CLIPS && typeof document === "object") {
      this.apple = new Apple(() => this.changed());
      this.player = new Player(() => this.changed());
    }
    if (FULL && typeof document === "object") {
      this.listening = new Listening({
        tell: () => this.changed(),
        after: (row, without, most) => this.after(row, without, most),
        heard: (row) => { this.memory = choose(this.memory, row); },
        // Not a song that the visitor had chosen or liked before: that they go on early does not make it a wrong one.
        passed: (row) => { if (!this.memory.visit.includes(row)) this.memory = skip(this.memory, row); },
      });
    }
  }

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
    if (this.view.at === "song") this.askApple();
    else if (asked(location)) this.view = { at: "waiting", chart: false };
    this.changed();
    try {
      this.lib = await this.files.library(again);
    } catch {
      this.songs = "failed";
      this.changed();
      return;
    }
    this.songs = "open";
    this.version = this.lib.file.version;
    if (again && !this.early) this.lookAt(0); // the button that was tapped is gone
    this.chart = this.files.chart(this.lib).then(() => {
      this.charted = true;
      this.changed();
    });
    const videos = this.listening && this.files.videos(this.lib);
    await this.follow();
    if (videos) this.listening?.know(await videos);
  }

  /** Shows what the address asks for: after loading, after a tap on a link, and after the browser's Back or Forward. */
  async follow(): Promise<void> {
    const { lib } = this;
    if (!lib) return;
    this.panel = null; // on some phones Back leaves the page's panel open
    const turn = ++this.turn;
    const what = asked(location);
    if (!what) return this.start("");
    if (!("song" in what)) {
      const list = listOf(lib, what);
      if (!list) return this.start("list");
      this.leave();
      this.view = { at: "list", title: list.title, songs: this.shown(lib, list.rows.slice(0, (history.state as Step | null)?.songs ?? SOME)), all: list.rows.length };
      return this.changed();
    }
    if (!lib.shop.rowOf.has(what.song)) {
      this.leave();
      this.view = { at: "waiting", chart: true };
      this.changed();
      await Promise.race([this.chart, new Promise((done) => setTimeout(done, PATIENCE))]);
      if (turn !== this.turn) return;
    }
    const row = lib.shop.rowOf.get(what.song);
    if (row === undefined) this.start("song");
    else this.show(lib, row);
  }

  /** Goes to a page of this site without loading it anew. A new step for the browser's Back. */
  go(address: string): void {
    // The same page again is not a new step: Back would seem to do nothing.
    if (location.pathname + location.search !== address) {
      const { view } = this;
      const step: Step | null = view.at === "list" ? { height: scrollY, songs: view.songs.length } : view.at === "start" ? { height: scrollY } : null;
      history.replaceState(step, "");
      history.pushState(null, "", address);
    }
    this.lookAt(0);
    void this.follow();
  }

  /** A link to a page of this site. Until the songs are there, and when the visitor wants a new tab, the browser follows it by itself. */
  link(address: string): { href: string; onClick: (e: MouseEvent) => void } {
    return {
      href: address,
      onClick: (e) => {
        if (!this.lib || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        this.go(address);
      },
    };
  }

  /** The visitor picks a song from search. */
  pick(row: number): void {
    if (this.lib) this.go(pageOf(this.lib, row));
  }

  /** The visitor uses Back or Forward. */
  step(): void {
    this.lookAt((history.state as Step | null)?.height ?? 0);
    void this.follow();
  }

  /** "Five more", and "Try again" when the cards could not be loaded. */
  more(): void {
    if (this.view.at !== "song" || !this.lib) return;
    if (!this.early) this.lookAt("cards");
    void this.fill(this.lib, this.view.song.row);
  }

  /** "More songs" under a list. */
  longer(): void {
    const { lib, view } = this;
    const what = asked(location);
    if (!lib || view.at !== "list" || !what || "song" in what) return;
    const rows = listOf(lib, what)?.rows.slice(view.songs.length, view.songs.length + SOME) ?? [];
    this.view = { ...view, songs: [...view.songs, ...this.shown(lib, rows)] };
    this.changed();
  }

  /** Like and Skip mark their own card and change the next five. Nothing else on the page moves, and there is no way back. */
  vote(dealt: Dealt, mark: "liked" | "skipped"): void {
    if (dealt.mark) return;
    dealt.mark = mark;
    if (!this.early) this.remember(dealt.song.row, mark); // else when the songs are there
    this.tell(mark === "liked" ? "like" : "skip", dealt.song);
    this.changed();
  }

  private remember(row: number, mark: "liked" | "skipped"): void {
    this.memory = mark === "liked" ? choose(this.memory, row) : skip(this.memory, row);
    // A liked song counts for the next five: fetch its list now, so that they come at once.
    if (mark === "liked" && this.lib) this.files.next(this.lib, [row]).catch(() => { /* "Five more" asks again */ });
  }

  /** Starts the clip of a song, or stops it if it is playing. */
  clip(song: Shown): void {
    const clip = this.apple?.track(song.id)?.clip;
    if (this.player?.song === song.id) this.player.stop();
    else if (clip) {
      this.player?.start(song.id, clip);
      this.tell("clip", song);
    }
  }

  /** "Full song": in the dock if the song has a video, otherwise in another app. */
  full(song: Shown): void {
    const { listening } = this;
    if (!listening?.videoOf(song.row)) return this.open(song);
    // While the dock is open, nothing from Apple is on the page, because the dock belongs to YouTube.
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    listening.play(song.row);
  }

  /** Our picks after a full song: the best ones that have a video. */
  private async after(row: number, without: number[], most: number): Promise<Pick[]> {
    const { lib, listening } = this;
    if (!lib || !listening) return [];
    const { visit } = choose(this.memory, row);
    await this.files.next(lib, visit.slice(-NEWEST)).catch(() => { /* then popular songs follow */ });
    return picks(lib.shop, visit, this.memory.skipped, without, MANY).filter((p) => listening.videoOf(p.row)).slice(0, most);
  }

  /** A song of the dock or of its list, in the colour that it has on the page. null while the songs are not there: then the dock is closed */
  songOf(row: number): Shown | null {
    return this.lib && { ...namedOf(this.lib, row), colour: this.paint.of(this.lib.shop.song(row)) };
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
    this.askApple();
  }

  /** The visitor leaves for the song's page at Apple or for another app. */
  left(song: Shown): void {
    this.tell("open", song);
  }

  /** Tells our own server about a tap on a card. The song on screen is not on a card, so taps on it are never sent. */
  private tell(kind: Kind, song: Shown): void {
    const { view, cards, version } = this;
    if (view.at !== "song") return;
    const at = cards.findIndex((card) => card.song.id === song.id);
    const card = cards[at];
    if (card) send({ kind, from: view.song.id, to: song.id, card: at + 1, src: card.src, version });
  }

  /** The visitor says that the video in the dock is not the song. */
  wrongVideo(song: Shown): void {
    const video = this.listening?.videoOf(song.row);
    if (!video || this.wrong.has(video)) return;
    this.wrong.add(video);
    sendWrong(song.id, video);
    this.changed();
  }

  /** Has the visitor said that? */
  saidWrong(song: Shown): boolean {
    return this.wrong.has(this.listening?.videoOf(song.row) ?? "");
  }

  /** Opens the sheet with other apps, which stops a clip. null closes it. */
  open(song: Shown | null): void {
    this.player?.stop();
    this.panel = song;
    if (song && this.listening) this.listening.listed = false;
    this.changed();
  }

  private lookAt(at: number | "cards"): void {
    this.look = { at, count: this.look.count + 1 };
  }

  /** The song on screen and its cards go. */
  private leave(): void {
    this.player?.stop();
    this.apple?.want([]);
    this.cards = [];
    this.early = false;
  }

  private start(gone: "" | "song" | "list"): void {
    const { lib } = this;
    if (!lib) return;
    this.leave();
    this.view = startView(lib, this.paint, gone);
    this.changed();
  }

  private shown(lib: Library, rows: number[]): Shown[] {
    return shown(lib, this.paint, rows);
  }

  private show(lib: Library, row: number): void {
    const { id } = lib.shop.song(row);
    const same = this.view.at === "song" && this.view.song.id === id;
    if (!same) this.leave();
    this.view = songView(lib, this.paint, row);
    // An old link gets today's address. Not a new step.
    if (location.pathname + location.search !== this.view.song.page) history.replaceState(history.state, "", this.view.song.page);
    this.memory = choose(this.memory, row);
    if (!this.early) this.player?.stop();
    void this.fill(lib, row);
  }

  /** "Five new": new cards under the song on screen, for the visit as it is now. */
  private async fill(lib: Library, onScreen: number): Promise<void> {
    const turn = ++this.turn;
    if (!this.early) {
      this.cards = [];
      if (this.player?.song !== lib.shop.song(onScreen).id) this.player?.stop(); // its card leaves the page
      this.apple?.want([]); // nobody waits for the covers of the cards before
    }
    this.street = "loading";
    const missing = this.memory.visit.slice(-NEWEST).filter((row) => !lib.shop.next.has(row));
    if (missing.length) {
      this.changed();
      const came = await this.files.next(lib, missing).then(() => true, () => false);
      if (turn !== this.turn) return;
      if (!came) {
        this.street = "failed";
        this.askApple();
        return this.changed();
      }
    }
    const { cards, memory } = deal(lib.shop, this.memory);
    this.memory = memory;
    const [before] = this.early ? this.cards : [];
    this.cards = dealt(lib, this.paint, onScreen, cards);
    this.street = "open";
    this.early = false;
    // The first card came with the page. It stays as the visitor has left it: with its vote, and with its clip if that is playing.
    const [first] = this.cards;
    if (before && first?.song.id === before.song.id) {
      first.mark = before.mark;
      if (first.mark) this.remember(first.song.row, first.mark);
    } else if (before && this.player?.song === before.song.id) this.player.stop();
    this.askApple();
    this.changed();
  }

  /** One call to Apple for the song on screen and its cards. None while the dock is open */
  private askApple(): void {
    if (this.view.at === "song" && !this.listening?.open) this.apple?.want([this.view.song.id, ...this.cards.map((card) => card.song.id)]);
  }
}

const pageOf = (lib: Library, row: number): string => {
  const { id, title } = lib.shop.song(row);
  return row < lib.shop.shipped ? songPage(title, id) : songLink(id);
};

const namedOf = (lib: Library, row: number) => ({ id: lib.shop.song(row).id, row, facts: factsOf(lib, row), page: pageOf(lib, row) });

/** Songs of one page, each with its facts and the colour of its wall. */
export function shown(lib: Library, paint: Paint, rows: number[]): Shown[] {
  const colours = paint.page(rows.map((row) => lib.shop.song(row)));
  return rows.map((row, i) => ({ ...namedOf(lib, row), colour: colours[i] ?? 0 }));
}

/** The cards that the ranking has dealt, painted together with the song on screen. */
export function dealt(lib: Library, paint: Paint, onScreen: number, cards: Card[]): Dealt[] {
  const [, ...songs] = shown(lib, paint, [onScreen, ...cards.map((card) => card.row)]);
  return songs.flatMap((song, i) => {
    const card = cards[i];
    return card ? [{ song, reason: reasonText(lib, card), src: card.src, mark: "" as const }] : [];
  });
}

export function songView(lib: Library, paint: Paint, row: number): Extract<View, { at: "song" }> {
  const [song] = shown(lib, paint, [row]);
  if (!song) throw new Error(`no song in row ${row}`);
  return { at: "song", song, more: moreOf(lib, row) };
}

export function startView(lib: Library, paint: Paint, gone: "" | "song" | "list" = ""): View {
  const rows = EXAMPLES.map((id) => lib.shop.rowOf.get(id)).filter((row) => row !== undefined);
  return { at: "start", songs: shown(lib, paint, rows), languages: buttonLanguages(lib), gone };
}
