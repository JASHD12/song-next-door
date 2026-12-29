// What is on the page now, and what happens when the visitor does something. Sections 7.1 and 7.3 of HANDOVER.md.
// Nothing here draws: app.tsx does, each time changed() is called.
import { asked, type Asked, type My, songLink, songPage } from "./address.ts";
import { Apple } from "./apple.ts";
import { type Kind, send, sendWrong } from "./events.ts";
import { Files } from "./files.ts";
import { grow } from "./grow.ts";
import { frontOf, type Voice } from "./front.ts";
import { placed, standing } from "./folder.ts";
import { dealAround, type Going, goesOn, Keeping, type LeftVisit } from "./going-on.ts";
import type { Library } from "./library.ts";
import { Listening } from "./listening.ts";
import { BEST, type List, listOf, type More, moreOf, type Near, type Times, timesOf } from "./lists.ts";
import { compared, fetchLearned, type Learned, type TrialCard } from "./learn/trial.ts";
import { choose, deal, type Memory, NOTHING, skip } from "./memory.ts";
import { again, type Mark, type Stored, stored, waits } from "./step.ts";
import { Own, rowsOf, saved } from "./mine.ts";
import { Player } from "./player.ts";
import { EMPTY, type Queue } from "./queue.ts";
import { drawn, type OnAir, radioOf, type Seed } from "./radio.ts";
import { renumber } from "./moved.ts";
import { type Card, counting, five, type Pick, picks } from "./rank.ts";
import { ASK_ON, CLIPS, EXAMPLES, FULL, LEARNED, LEARNING, SERVER } from "./settings.ts";
import type { Answers } from "./taste.ts";
import { Paint } from "./wall.ts";
import { afterSkips } from "./told.ts";
import { cardReason } from "./why.ts";
import { buttonLanguages, type Facts, factsOf } from "./words.ts";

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
  /** The language whose chart it is from, if it came with one */
  chart?: string;
}

/** A song on a card. card: who picked it, and why. about: what a tap on the reason explains, only in the page that the build has drawn. knew: the visitor liked the song that brought it before it was dealt */
export interface Dealt { song: Shown; reason: string; about?: string; card: Card; knew?: true; mark: Mark }

/** What a link asked for that we do not have. chart: our server knows no songs of Apple's chart. player: only Apple can tell, and it is not asked while the dock is open */
export type Gone = "" | "song" | "list" | "chart" | "player";

/** More of the start page: see front.ts. how: a real song and its real first next song. null: its list is not there yet. popular: in the place of Apple's chart where nobody knows it */
export interface Front { starters: Shown[]; popular: Shown[]; world: Shown[]; films: Shown[]; singers: Voice[]; how: { song: Shown; next: Shown; reason: string } | null }

interface Beginning { at: "start"; songs: Shown[]; languages: [code: string, name: string][]; times: Times[]; gone: Gone; front?: Front }

export type View =
  /** The six songs to begin with, the languages, and the decades of some of them. gone: a link led here to something that we do not have */
  | Beginning
  /** What the address asks for is not there yet. chart: it may be a song from the chart */
  | { at: "waiting"; chart: boolean }
  | { at: "song"; song: Shown; more: More }
  /** rows and all: every song of the list, and how many. songs: those on the page so far. order, about, near: see lists.ts. seed: a radio can begin here */
  | { at: "list"; title: string; songs: Shown[]; all: number; rows: number[]; order: string; about: string; near: Near[]; seed: Seed | null }
  /** What the visitor keeps on this device: the page itself draws it from page.own, which may change at any moment */
  | { at: "my"; what: My }
  /** A list that somebody shares. It stands in location.hash: see list-link.ts */
  | { at: "shared" };

/** What the build has put into a page, so that it is complete before the songs are loaded: see tools/song-pages.ts */
export interface Ready { version: string; view: View; cards: Dealt[] }

/**
 * What the browser remembers with each step of its history, in this tab only: where the visitor left a page. visit and key: which step of which visit it
 * is. "Delete everything" begins a new visit, and then the steps of the one before count no more. cards: the five of a song, see step.ts
 */
interface Step { height?: number; songs?: number; visit?: string; key?: string; cards?: Stored[] }
const stepNow = (): Step => Object(history.state);
/** Tells steps and visits of this tab apart. It is never sent */
const mark = () => Math.random().toString(36).slice(2, 10);

/** So many picks are asked for to find a few with a video. Asking only for a few runs dry within an hour (tried with 200 made-up visitors) */
const FAR = 60;
/** How long an unknown number waits for the chart songs of our own server */
const PATIENCE = 3000;
/** How long the covers of the start page wait for them */
const SOON = 1200;
/** "Start with singers you like" before the first answer */
const UNASKED: Answers = { languages: [], singers: [], more: 0, list: 0 };
/** So many songs of the chart on the start page */
const LATELY = 12;
/** The page has come to rest when it did not scroll for so long */
const REST = 150;
/** So many songs of a list at a time */
const SOME = 24;

/** The order that votes have given to some songs. Only with LEARN on, and only if there is one */
let learned: Learned | null = null;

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
  /** The song whose panel of other apps is open */
  panel: Shown | null = null;
  /** Covers, clips and badges. null when they are switched off, because then the page never talks to Apple, and while the build draws */
  readonly apple: Apple | null = null;
  readonly player: Player | null = null;
  /** Full songs in the dock. null when they are switched off, because then the page never talks to YouTube, and while the build draws */
  readonly listening: Listening | null = null;
  /** The songs and lists that the visitor keeps on this device. null while the build draws */
  readonly own: Own | null = null;
  /** Where to look after a change that the visitor asked for: at a height, or at the new cards. count goes up each time. quiet: the reading position stays where it is */
  look: { at: number | "cards"; count: number; quiet?: boolean } = { at: 0, count: 0 };

  /** The file extra.ts, once it is here */
  extra: typeof import("./extra.ts") | null = null;
  private bringing: Promise<void> | undefined;

  /** Loads it once, unless loading failed. */
  bring(): Promise<void> {
    if (!this.bringing) {
      this.bringing = import("./extra.ts").then((file) => {
        this.extra = file;
        this.changed();
      });
      this.bringing.catch(() => { this.bringing = undefined; });
    }
    return this.bringing;
  }

  /** Goes up when songs of one of Apple's charts have come, because a search may then find more than before */
  charted = 0;
  /** Our server has answered about Apple's India chart, or could not. Until then we do not know if a song has left our list */
  indian = false;
  /** The rows of that chart, in the order of their list. Empty until then, and if our own server knows none */
  onChart: number[] = [];
  /** What stands as the example on the start page. The one of the build has it; whoever begins elsewhere needs the list of that song first */
  private how: Front["how"] = null;
  /** The songs of the chart are there, or did not come soon */
  private settled = false;

  /** The visitor has picked no second song yet, so one line says how it goes on */
  first = true;

  /** The first drawing is done, which is the one of the build. From now on the page may show what only this visitor has */
  awake = false;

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
    if (ready.view.at === "start") this.how = ready.view.front?.how ?? null;
    if (typeof document !== "object") return;
    addEventListener("scroll", () => this.rest(), { passive: true });
    this.own = new Own(() => {
      this.steer();
      this.changed();
    });
    if (CLIPS) {
      this.files.apple = this.apple = new Apple(() => this.changed());
      this.player = new Player(() => this.changed());
    }
    if (FULL) {
      this.listening = new Listening({
        tell: () => this.changed(),
        after: (row, without, most) => this.after(row, without, most),
        heard: (row) => {
          this.memory = choose(this.memory, row);
          this.kept(row);
        },
        // Not a song that the visitor had chosen or liked before: that they go on early does not make it a wrong one.
        passed: (row) => {
          if (!this.memory.visit.includes(row)) this.memory = skip(this.memory, row);
          this.steer();
        },
      }, this.own);
    }
  }

  /** Calls draw after every change. Returns the way to stop that. */
  watch(draw: () => void): () => void {
    this.watchers.add(draw);
    return () => this.watchers.delete(draw);
  }

  private changed(): void {
    this.note();
    for (const draw of this.watchers) draw();
  }

  /** Loads the songs, then shows what the address asks for. again: after "Try again" */
  async load(again = false): Promise<void> {
    this.songs = "loading";
    this.awake = true;
    // A browser may give a page that is opened anew at the same address the step of the one before. That is another visit, and gets cards of its own
    if (arrival() === "navigate" && stepNow().cards) history.replaceState(null, "");
    if (this.view.at === "song") {
      // After a reload the same five come again. If another song was the first one, that of the build does not stand in its place until then.
      const [first] = stepNow().cards ?? [];
      if (first && first[0] !== this.cards[0]?.song.id) [this.cards, this.early] = [[], false];
      this.askApple();
    } else if (asked(standing())) this.view = { at: "waiting", chart: false };
    this.changed();
    try {
      this.lib = await this.files.library(again);
    } catch {
      this.songs = "failed";
      this.changed();
      return;
    }
    this.songs = "open";
    this.takeUp(this.lib);
    this.version = this.lib.file.version;
    if (again && !this.early) this.lookAt(0); // the button that was tapped is gone
    this.chart = this.files.chart(this.lib).then((rows) => {
      this.onChart = rows;
      this.indian = true;
      this.charted++;
      this.changed();
    });
    // The start page asks Apple once for all its covers. So it waits a moment for the songs of the chart, but not for long.
    void Promise.race([this.chart, new Promise((done) => setTimeout(done, SOON))]).then(() => {
      this.settled = true;
      if (this.view.at === "start") this.askApple();
    });
    if (LEARNING && LEARNED) void fetchLearned(placed(LEARNED), this.version).then((file) => { learned = file; });
    if (this.listening) void this.files.videos(this.lib).then((videos) => this.listening?.know(videos));
    await this.follow(cameFromUs()); // may take a while, if the address names a song that is perhaps in the chart
  }

  /** Shows what the address asks for: after loading, after a tap on a link, and after the browser's Back or Forward. tapped: the visitor chose it on our page. again: the visitor only goes back or forward to a page that is in the history already */
  async follow(tapped = false, again = false): Promise<void> {
    const { lib } = this;
    if (!lib) return;
    this.panel = null; // on some phones Back leaves the page's panel open
    if (this.listening) this.listening.listed = false;
    const turn = ++this.turn;
    this.stamp();
    const what = wanted();
    if (!what) return this.start("");
    if ("my" in what || "shared" in what) {
      this.leave();
      this.view = "my" in what ? { at: "my", what: what.my } : { at: "shared" };
      return this.changed();
    }
    // The songs of the chart come a little later than the others.
    if ("song" in what ? !lib.shop.rowOf.has(what.song) : "chart" in what && !this.indian) {
      this.leave();
      this.view = { at: "waiting", chart: "song" in what };
      this.changed();
      await Promise.race(["song" in what && what.chart ? this.language(lib, what.chart, what.song) : this.chart, new Promise((done) => setTimeout(done, PATIENCE))]);
      if (turn !== this.turn) return;
    }
    if (!("song" in what)) {
      const list = "find" in what ? this.found(lib, what) : listOf(lib, what, this.onChart);
      if (!list) return this.start("chart" in what ? "chart" : "list");
      this.leave();
      const { title, rows, order = BEST, about = "", near = [] } = list;
      this.view = { at: "list", title, songs: this.shown(lib, rows.slice(0, (history.state as Step | null)?.songs ?? SOME)), all: rows.length, rows, order, about, near, seed: "singer" in what || "film" in what ? what : null };
      return this.changed();
    }
    const row = lib.shop.rowOf.get(what.song);
    if (row === undefined) return this.start(what.chart && this.listening?.open ? "player" : "song");
    if (tapped) this.kept(row);
    if (!again) this.own?.saw(...this.shown(lib, [row]).map(saved));
    this.show(lib, row, !tapped);
  }

  /** The visitor chose this song, or heard it to its end: it goes into the history. */
  private kept(row: number): void {
    const [song] = this.lib ? this.shown(this.lib, [row]) : [];
    if (song) this.own?.heard(saved(song));
  }

  /** Goes to a page of this site without loading it anew. A new step for the browser's Back. tapped: the link. To a song, its tile grows into the stage. */
  go(address: string, tapped?: Element): void {
    const what = tapped && asked(new URL(address, location.origin));
    // Not while the dock is open: the picture of the page would lie over YouTube's player.
    if (tapped && what && "song" in what && !this.listening?.open && this.lib?.shop.rowOf.has(what.song)) {
      this.player?.stop();
      grow(tapped, () => this.goNow(address));
    } else this.goNow(address);
  }

  private goNow(address: string): void {
    // The same page again is not a new step: Back would seem to do nothing.
    const to = placed(address);
    if (location.pathname + location.search + (address.includes("#") ? location.hash : "") !== to) {
      const { view } = this;
      // The visitor's own pages keep in their step how many songs they show, so that Back finds them long enough. That stays.
      history.replaceState({ ...stepNow(), height: scrollY, ...(view.at === "list" && { songs: view.songs.length }) } satisfies Step, "");
      history.pushState(null, "", to);
    }
    this.lookAt(0);
    void this.follow(true);
  }

  /** A link to a page of this site. Until the songs are there, and when the visitor wants a new tab, the browser follows it by itself. */
  link(address: string): { href: string; onClick: (e: MouseEvent) => void } {
    return {
      href: placed(address),
      onClick: (e) => {
        if (!this.lib || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        this.go(address, e.currentTarget as Element);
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
    void this.follow(false, true);
  }

  /** "Five more", and "Try again" when the cards could not be loaded. */
  more(): void {
    if (this.view.at !== "song" || !this.lib) return;
    if (!this.early) this.lookAt("cards");
    const skips = this.cards.filter(({ mark }) => mark === "skipped").map(({ song }) => song.row);
    void this.fill(this.lib, this.view.song.row, false, skips);
  }

  /** "More songs" under a list. */
  longer(): void {
    const { lib, view } = this;
    if (!lib || view.at !== "list") return;
    this.view = { ...view, songs: [...view.songs, ...this.shown(lib, view.rows.slice(view.songs.length, view.songs.length + SOME))] };
    this.changed();
  }

  /** Like and Skip mark their own card and change the next five. Nothing else on the page moves, and there is no way back. */
  vote(dealt: Dealt, mark: "liked" | "skipped"): void {
    if (dealt.mark) return;
    dealt.mark = mark;
    if (!this.early) this.remember(dealt.song.row, mark); // else when the songs are there
    if (mark === "liked") this.own?.like(saved(dealt.song));
    else this.listening?.drop(dealt.song.row);
    this.tell(mark === "liked" ? "like" : "skip", dealt.song);
    this.changed();
  }

  private remember(row: number, mark: "liked" | "skipped"): void {
    this.memory = mark === "liked" ? choose(this.memory, row) : skip(this.memory, row);
    this.steer();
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

  /** The visitor leaves for the song's page at Apple or for another app. */
  left(song: Shown): void {
    this.tell("open", song);
  }

  /** "Full song", when the visitor has chosen a usual app: the browser follows the link by itself. A clip stops, as when the panel opens. */
  away(song: Shown): void {
    this.player?.stop();
    this.left(song);
  }

  /** Tells our own server about a tap on a card. The song on screen is not on a card, so taps on it are never sent. */
  private tell(kind: Kind, song: Shown): void {
    const { view, cards, version } = this;
    if (view.at !== "song") return;
    const at = cards.findIndex((card) => card.song.id === song.id);
    const card = cards[at];
    if (card) send({ kind, from: view.song.id, to: song.id, card: at + 1, src: card.card.src, version, ...(LEARNING ? (card.card as TrialCard).trial : {}) });
  }

  /** "Full song": here in the dock if we know its video, otherwise in another app. */
  full(song: Shown): void {
    if (!this.listening?.videoOf(song.row)) return this.open(song, true);
    // While the dock is open, nothing from Apple is on the page, because the dock belongs to YouTube.
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    this.listening.play(song.row);
  }

  /** Our picks after a full song: the best ones that have a video. */
  private async after(row: number, without: number[], most: number): Promise<Pick[]> {
    const { lib, listening } = this;
    if (!lib || !listening) return [];
    if (listening.radio) return this.fromRadio(lib, listening.radio, without, most);
    const { visit } = choose(this.memory, row);
    await this.files.next(lib, counting(lib.shop, visit)).catch(() => { /* then popular songs follow */ });
    return picks(lib.shop, visit, this.memory.skipped, without, FAR).filter((p) => listening.videoOf(p.row)).slice(0, most);
  }

  /** The song in the dock, in the colour that its house had last. */
  get playing(): Shown | undefined {
    const row = this.listening?.row ?? null;
    return this.lib && row !== null ? this.shown(this.lib, [row])[0] : undefined;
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
    // What waited for that, because Apple is not asked beside YouTube's player
    const { lib, view } = this;
    if (lib && view.at === "song") void this.language(lib, lib.shop.song(view.song.row).language);
    if (view.at === "start" && view.gone === "player") void this.follow(false, true);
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

  /** The panel begins with the other apps, because "Open in app" was tapped. Else with the visitor's lists */
  apps = false;

  /** Opens the panel of a song, which stops a clip. null closes it. apps: see above */
  open(song: Shown | null, apps = false): void {
    this.player?.stop();
    this.panel = song;
    this.apps = apps;
    if (song && this.listening) this.listening.listed = false;
    this.changed();
  }

  /** Songs with the colours of their walls, for the pages that draw their own lists: their rows from rowsOf() in mine.ts. */
  painted(rows: number[]): Shown[] {
    return this.lib ? this.shown(this.lib, rows) : [];
  }

  /** Loads what we know about the songs next to these: lib.shop.next has it afterwards. false: not all of it could be loaded. */
  async fetched(rows: number[]): Promise<boolean> {
    return this.lib ? this.files.next(this.lib, rows).then(() => true, () => false) : false;
  }

  // Each part of the site adds its methods between the two lines with its own name, and nothing anywhere else in this file.

  /** The visitor has tapped Like for the song on screen */
  private liking = false;

  /**
   * Does the page show this song as liked? What is kept on this device shows once the songs are open, because until then the page is the one
   * that the build has drawn. A tap on the button shows at once.
   */
  likes(id: number): boolean {
    return (this.songs === "open" || this.liking) && Boolean(this.own?.liked(id));
  }

  /** Likes the song on screen, or takes that back. Our server is not told: it only hears of taps on cards. */
  likeHere(): void {
    const { own, view } = this;
    if (!own || view.at !== "song") return;
    const { song } = view;
    // What the visitor sees decides, not what stands in the record: before the songs are open they differ.
    const on = this.likes(song.id);
    this.liking = true;
    if (on) own.unlike(song.id);
    else own.like(saved(song));
    this.changed();
  }

  /** The six songs to begin with and the languages, for a page of the visitor's that is still empty. */
  beginning(): Extract<View, { at: "start" }> | null {
    return this.lib && startView(this.lib, this.paint);
  }

  /** The page on screen is another one now: up to its title, and the reading position with it. */
  top(): void {
    this.lookAt(0);
    this.changed();
  }

  /** Goes up with "Delete everything". The search box begins anew with it, and so without its last finds */
  forgotten = 0;

  /** "Delete everything on this device", and with it what this visit has learned. */
  forget(): void {
    if (this.listening?.open) this.closeDock(); // it would go on with songs that were picked for this visitor
    this.memory = NOTHING;
    this.dealt.clear();
    this.visit = mark();
    history.replaceState({ ...stepNow(), visit: this.visit }, "");
    this.taste = UNASKED;
    this.forgotten++;
    this.own?.forget();
  }

  /** Goes to another page in the place of this one, which is gone. So the browser's Back does not lead here, but to the page before. */
  instead(address: string): void {
    history.replaceState(null, "", placed(address));
    this.step();
  }

  /** "Play all" and "Shuffle" above a list: those of its songs that have a video play in the dock, one after the other. from: what "Up next" calls the list */
  playAll(rows: number[], shuffled: boolean, from = ""): void {
    if (!this.listening?.able(rows).length) return;
    // As with full(): nothing from Apple while the dock is open.
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    this.listening.playAll(rows, shuffled, from, this.view.at === "list"); // lists of ours begin with the best-known songs
  }

  /** Plays songs without end that stay near this song, singer or film. Without a song that has a video nothing happens. */
  radio(seed: Seed): void {
    const { lib, listening } = this;
    const radio = lib && radioOf(lib, seed);
    if (!radio || !listening) return;
    // A singer or a film begins with one of the best-known songs, unless one of theirs is on already.
    const first = radio.songs.find((row) => row === listening.row) ?? drawn(radio.songs.filter((row) => listening.videoOf(row)));
    if (first === undefined) return;
    // While the dock is open, nothing from Apple is on the page, because the dock belongs to YouTube.
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    if ("song" in seed) this.memory = choose(this.memory, first); // whoever goes on from it at once does not mean that it is a wrong one
    listening.tune(radio, first, this.memory.skipped);
  }

  /** The next songs of the radio that is on. queue: rows of all songs in the queue */
  private async fromRadio(lib: Library, radio: OnAir, queue: number[], most: number): Promise<Pick[]> {
    await this.bring().catch(() => { /* the next time again. Until then only the song that plays is there */ });
    if (!this.extra) return [];
    const { nextSongs, weighed } = this.extra;
    const course = { ...radio, songs: queue.slice(radio.from), gone: [...queue.slice(0, radio.from), ...radio.gone] };
    const rows = weighed(radio, course);
    const lists = this.files.next(lib, rows).catch(() => { /* then the best-known songs of that language and time follow */ });
    // Whoever has just skipped a song does not wait long, as long as one of the lists is there.
    await (rows.some((row) => lib.shop.next.has(row)) ? Promise.race([lists, new Promise((done) => setTimeout(done, PATIENCE))]) : lists);
    return nextSongs(lib.shop, radio, course, (row) => Boolean(this.listening?.videoOf(row)), most);
  }

  /** What the visitor likes or skips while a radio is on counts for it at once. */
  private steer(): void {
    const { lib, listening, memory, own } = this;
    const radio = listening?.radio;
    if (!lib || !radio) return;
    const liked = rowsOf(lib, own?.mine.likes.filter((song) => song.at >= radio.since) ?? []).reverse(); // the newest stands first there
    listening.steer(liked, memory.skipped.filter((row) => !radio.gone.includes(row)));
  }

  /** Every song that a search finds: what the box has no room for. null: none */
  private found(lib: Library, { find }: Extract<Asked, { find: string }>): List | null {
    const rows = lib.index.find(find, Infinity);
    return rows.length ? { title: `Songs found with “${find}”`, rows, order: "closest first" } : null;
  }

  /** The panel with the keys is open */
  helps = false;
  /** The last song that was liked with its key, or not any more. 0 for none */
  keyed = 0;

  /** Opens or closes that panel. It takes the place of any other one, and a clip stops as for those. */
  help(open: boolean): void {
    if (open) {
      this.open(null);
      this.upNext(false);
    }
    this.helps = open;
    this.changed();
  }

  /** The answers under "Start with singers you like". Only in memory: a reload asks anew. */
  taste = UNASKED;

  /** The visitor answers there. */
  answer(change: Partial<Answers>): void {
    this.taste = { ...this.taste, ...change };
    this.changed();
  }

  /** Likes a song that stands in a list, or takes that back. A like counts for the next songs of this visit too, as on a card. */
  prefer(song: Shown): void {
    if (this.own?.liked(song.id)) return this.own.unlike(song.id);
    this.remember(song.row, "liked");
    this.own?.like(saved(song));
  }

  /** Where an earlier visit stopped, until the visitor says "Not now" or plays something in the dock */
  stopped: Going | null = null;

  /** Once the songs are there: the visit of before goes on if it is not long ago, and from now on the page keeps where the visitor is. */
  private takeUp(lib: Library): void {
    const { listening, own } = this;
    if (!own) return;
    own.know(renumber(lib.shop.moved));
    this.stopped = own.mine.going ?? null;
    const visit = this.stopped?.visit;
    if (visit && goesOn(visit)) this.resume(visit);
    const song = (row: number) => {
      const { id, title, singer } = saved({ id: lib.shop.song(row).id, facts: factsOf(lib, row) });
      return { id, title, singer };
    };
    const keeping = new Keeping(own, song, this.memory.visit);
    this.watch(() => {
      // A queue whose notice is not answered has not begun. Whoever says "Not now" there still finds the old one the next time.
      const queue = listening && !listening.asks ? listening.queue : EMPTY;
      if (queue !== EMPTY || own.mine.may !== "yes") this.stopped = null;
      keeping.look(queue, this.memory.visit);
    });
  }

  /** Our picks count the songs of that visit again, before those of this one. */
  resume(visit: LeftVisit | null | undefined): void {
    if (!this.lib || !visit) return;
    const before = rowsOf(this.lib, visit.songs).filter((row) => !this.memory.visit.includes(row));
    if (before.length) this.memory = { ...this.memory, visit: [...before, ...this.memory.visit] };
  }

  /** The dock opens with the queue of before. After a tap only, and YouTube's notice comes first if it was never answered. */
  goOn(queue: Queue): void {
    // As with full(): nothing from Apple while the dock is open.
    this.player?.stop();
    this.apple?.want([]);
    this.panel = null;
    this.listening?.goOn(queue);
  }

  /** "Not now": the start view offers it no more, until something new is kept. The visit still counts for our picks. */
  notNow(): void {
    this.stopped = null;
    const visit = this.own?.mine.going?.visit;
    this.own?.leave({ queue: null, visit: visit ? { ...visit, quiet: true } : null });
  }

  /** The file with the visitor's own pages has come. look: the visitor waits for the page, so the reading position goes to its title, at the height where they left it. */
  arrived(look: boolean): void {
    if (look) this.lookAt(this.look.at);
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

  private start(gone: Gone): void {
    const { lib } = this;
    if (!lib) return;
    this.leave();
    this.view = startView(lib, this.paint, gone, this.how);
    this.askApple();
    this.changed();
    const first = this.view.songs[0];
    if (this.view.front?.how || !first) return;
    const { turn } = this;
    this.files.next(lib, [first.row]).then(() => {
      if (turn !== this.turn || this.view.at !== "start") return;
      this.view = startView(lib, this.paint, gone);
      this.how = this.view.front?.how ?? null;
      this.changed();
    }, () => { /* then its place stays empty */ });
  }

  /** The songs in the place of Apple's chart: its latest, or well-known new ones where nobody knows it. null: it may still come. */
  get lately(): Shown[] | null {
    if (this.view.at !== "start" || !this.view.front || !(this.indian || !SERVER)) return null;
    const { popular, starters } = this.view.front;
    if (!this.onChart.length) return popular;
    const others = this.onChart.filter((row) => !starters.some((song) => song.row === row)); // not those of the other shelf again
    return this.painted((others.length ? others : this.onChart).slice(0, LATELY));
  }

  private shown(lib: Library, rows: number[]): Shown[] {
    return shown(lib, this.paint, rows);
  }

  /** again: the visitor comes back to it, or loads the page anew. Then the same five cards come, not new ones */
  private show(lib: Library, row: number, again: boolean): void {
    const { id } = lib.shop.song(row);
    const same = this.view.at === "song" && this.view.song.id === id;
    if (!same) {
      this.leave();
      this.first = !this.memory.visit.length; // not after a like either: the line stays as long as the song
    }
    this.view = songView(lib, this.paint, row);
    // An old link gets today's address. Not a new step.
    const address = placed(this.view.song.page);
    if (location.pathname + location.search !== address) history.replaceState(history.state, "", address);
    this.memory = choose(this.memory, row);
    if (!this.early) this.player?.stop();
    // After the cards: whoever goes on in this language gets its new songs too.
    void this.fill(lib, row, again).then(() => this.language(lib, lib.shop.song(row).language));
  }

  /**
   * Adds the songs of Apple's chart of one language to search and picks. The cards on the page stay as they are. Not while the dock is open:
   * then Apple is asked nothing. song: what a link asks for. It is asked for by its number at the same time, and as soon as it is here this ends.
   */
  async language(lib: Library, code: string, song?: number): Promise<void> {
    if (this.listening?.open) return;
    const came = (some: boolean) => {
      if (!some) return;
      this.charted++;
      this.changed();
    };
    const chart = this.files.language(lib, code).then(came);
    if (song) await this.files.song(lib, code, song).then(came);
    if (!song || !lib.shop.rowOf.has(song)) await chart;
  }

  /** "Five new": new cards under the song on screen, for the visit as it is now. back: those that this step had before, if we know them. skips: the cards before that were skipped */
  private async fill(lib: Library, onScreen: number, back = false, skips: number[] = []): Promise<void> {
    const turn = ++this.turn;
    if (back && await this.same(lib, onScreen, turn)) return;
    if (turn !== this.turn) return;
    this.told = "";
    if (!this.early) {
      this.cards = [];
      if (this.player?.song !== lib.shop.song(onScreen).id) this.player?.stop(); // its card leaves the page
      this.apple?.want([]); // nobody waits for the covers of the cards before
    }
    this.street = "loading";
    const missing = counting(lib.shop, this.memory.visit).filter((row) => !lib.shop.next.has(row));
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
    // The first card came with the page, for the song on screen alone. It stays, also when an earlier visit goes on: see going-on.ts.
    let { cards, memory } = (this.early && this.memory.visit.length > 1 ? dealAround : deal)(lib.shop, this.memory);
    this.told = afterSkips(lib, this.memory, skips, cards);
    if (LEARNING) {
      const always = cards;
      ({ cards, memory } = compared(lib.shop, learned, onScreen, this.memory, { cards, memory }));
      // The lot has taken one of the engine's cards. The skip did not, so the line above the cards must not say so
      if (this.told) this.told = afterSkips(lib, this.memory, skips, [...always, ...cards]);
    }
    this.memory = memory;
    const [before] = this.early ? this.cards : [];
    this.cards = dealt(lib, this.paint, onScreen, cards, (id) => Boolean(this.own?.liked(id)));
    this.street = "open";
    this.early = false;
    this.place = stepNow().key ?? "";
    // The first card came with the page. It stays as the visitor has left it: with its vote, and with its clip if that is playing.
    const [first] = this.cards;
    if (before && first?.song.id === before.song.id) {
      first.mark = before.mark;
      if (first.mark) this.remember(first.song.row, first.mark);
    } else if (before && this.player?.song === before.song.id) this.player.stop();
    this.askApple();
    this.changed();
  }

  /** One line above new cards, after a skip: see afterSkips() in told.ts */
  told = "";
  /** The visit that the steps of the browser's history belong to */
  private visit = "";
  /** The step that the cards on the page belong to */
  private place = "";
  /** The cards of every step since the page was loaded, just as the visitor left them */
  private readonly dealt = new Map<string, { row: number; cards: Dealt[]; told: string }>();

  /** Gives this step of the history its name. After a reload the visit goes on. */
  private stamp(): void {
    clearTimeout(this.resting);
    const step = stepNow();
    this.visit ||= step.visit ?? mark();
    if (step.visit === this.visit && step.key) return;
    const { cards: _, ...others } = step; // they are of a visit that is deleted
    history.replaceState({ ...others, visit: this.visit, key: mark() } satisfies Step, "");
  }

  /** Keeps the cards with their step, so that Back and a reload find the same. Likes and skips go into the browser's history only after a yes. */
  private note(): void {
    const { cards, lib, place, view } = this;
    if (!lib || !place || view.at !== "song" || this.street !== "open" || !cards.length) return;
    const step = stepNow();
    if (step.key !== place) return; // the visitor is on the way to another page
    this.dealt.set(place, { row: view.song.row, cards, told: this.told });
    const now = stored(lib, cards, Boolean(this.own?.stored));
    if (JSON.stringify(now) !== JSON.stringify(step.cards)) history.replaceState({ ...step, cards: now }, "");
  }

  /** Brings back the cards that this step had. false: there are none, so new ones have to come */
  private async same(lib: Library, row: number, turn: number): Promise<boolean> {
    const { cards, height = 0, key = "" } = stepNow();
    const before = this.dealt.get(key);
    if (before?.row === row) [this.cards, this.told] = [before.cards, before.told];
    else {
      if (!cards) return false;
      // Songs of Apple's charts come a little later than the others. That of the language on screen is asked for in any case.
      if (waits(lib, cards)) {
        this.street = "loading";
        this.changed();
        await Promise.race([Promise.all([this.chart, this.language(lib, lib.shop.song(row).language)]), new Promise((done) => setTimeout(done, PATIENCE))]);
        if (turn !== this.turn) return true;
      }
      const [first] = this.early ? this.cards : [];
      const back = again(lib, cards);
      if (!back.length) return false;
      this.cards = dealt(lib, this.paint, row, back.map(({ card }) => card), (id) => Boolean(this.own?.liked(id)));
      this.memory = { ...this.memory, shown: [...this.memory.shown, ...back.map(({ card }) => card.row)] };
      for (const [i, dealt] of this.cards.entries()) {
        // The first one may have got its vote while the songs were loading
        dealt.mark = back[i]!.mark || (first?.song.id === dealt.song.id ? first.mark : "");
        if (dealt.mark) this.remember(dealt.song.row, dealt.mark);
      }
      if (height && !scrollY) this.look = { at: height, count: this.look.count + 1, quiet: true };
    }
    [this.street, this.early, this.place] = ["open", false, key];
    this.askApple();
    this.changed();
    return true;
  }

  private resting: ReturnType<typeof setTimeout> | undefined;

  /** The browser does not say beforehand that somebody goes Back or loads the page anew. So the height of a song's page is kept whenever it has come to rest. */
  private rest(): void {
    clearTimeout(this.resting);
    this.resting = setTimeout(() => {
      const step = stepNow();
      if (this.view.at === "song" && this.place && step.key === this.place && step.height !== scrollY) history.replaceState({ ...step, height: scrollY }, "");
    }, REST);
  }

  /** One call to Apple for the song on screen and its cards, or for all covers of the start page. None while the dock is open. */
  private askApple(): void {
    if (this.listening?.open) return;
    if (this.view.at === "start" && this.settled) {
      const ids = [...this.view.front?.starters ?? [], ...this.lately ?? []].map((song) => song.id);
      this.apple?.want(ids, ids.length);
    }
    if (this.view.at === "song") this.apple?.want([this.view.song.id, ...this.cards.map((card) => card.song.id)]);
  }
}

/** What the address asks for. "Ask for a song" is a page only where it is switched on. Elsewhere its address leads where every unknown one does */
export const wanted = (): Asked => (ASK_ON && new URLSearchParams(location.search).get("my") === "ask" ? { my: "ask" } : asked(standing()));

/** Has a link on a page of ours led here? Then it was a tap too: until the songs are loaded, and for a new tab, the browser follows links by itself. */
const cameFromUs = (): boolean => document.referrer.startsWith(`${location.origin}/`) && arrival() === "navigate";
/** "navigate", "reload" or "back_forward" */
const arrival = () => (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type;

const pageOf = (lib: Library, row: number): string => {
  const { id, title } = lib.shop.song(row);
  return row < lib.shop.shipped ? songPage(title, id) : songLink(id, lib.charts.get(row));
};

/** Songs of one page, each with its facts and the colour of its wall. */
export function shown(lib: Library, paint: Paint, rows: number[]): Shown[] {
  const colours = paint.page(rows.map((row) => lib.shop.song(row)));
  return rows.map((row, i) => {
    const chart = lib.charts.get(row);
    return { id: lib.shop.song(row).id, row, facts: factsOf(lib, row), colour: colours[i] ?? 0, page: pageOf(lib, row), ...(chart && { chart }) };
  });
}

/** The cards that the ranking has dealt, painted together with the song on screen. liked: songs that the visitor likes */
export function dealt(lib: Library, paint: Paint, onScreen: number, cards: Card[], liked = (_: number): boolean => false): Dealt[] {
  const [, ...songs] = shown(lib, paint, [onScreen, ...cards.map((card) => card.row)]);
  return songs.flatMap((song, i) => {
    const card = cards[i];
    const knew = card && card.because >= 0 && liked(lib.shop.song(card.because).id);
    return card ? [{ song, reason: cardReason(lib, card, onScreen, liked), card, ...(knew && { knew }), mark: "" as const }] : [];
  });
}

export function songView(lib: Library, paint: Paint, row: number): Extract<View, { at: "song" }> {
  const [song] = shown(lib, paint, [row]);
  if (!song) throw new Error(`no song in row ${row}`);
  return { at: "song", song, more: moreOf(lib, row) };
}

/** how: what the start page had before as its example */
export function startView(lib: Library, paint: Paint, gone: Gone = "", how: Front["how"] = null): Beginning {
  const rows = EXAMPLES.map((id) => lib.shop.rowOf.get(id)).filter((row) => row !== undefined);
  const songs = shown(lib, paint, rows);
  const { starters, charts, world, films, singers } = frontOf(lib);
  // "how" is the last to be painted: the browser may have it already, and the others must get the colours that they have in the build
  const front = { singers, starters: shown(lib, paint, starters), popular: shown(lib, paint, charts), world: shown(lib, paint, world), films: shown(lib, paint, films) };
  return { at: "start", songs, languages: buttonLanguages(lib), times: timesOf(lib), gone, front: { ...front, how: how ?? howOf(lib, paint, songs[0]) } };
}

/** A real song and the first of its next songs, with the reason that stands on its card too. */
function howOf(lib: Library, paint: Paint, song: Shown | undefined): Front["how"] {
  if (!song || !lib.shop.next.has(song.row)) return null;
  const [card] = dealt(lib, paint, song.row, five(lib.shop, [song.row], [], [], 0));
  return card ? { song, next: card.song, reason: card.reason } : null;
}
