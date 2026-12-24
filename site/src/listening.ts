// Full songs: the queue, YouTube's player, and what happens when a song ends or fails. Sections 7.9 and 7.10 of HANDOVER.md.
// Nothing here draws: dock.tsx does.
import { type Mine, NOTICE, type Own } from "./mine.ts";
import * as Q from "./queue.ts";
import type { OnAir, Radio } from "./radio.ts";
import type { Pick } from "./rank.ts";
import { Timer } from "./timer.ts";
import { type News, Video } from "./video.ts";

/** What the page does for the dock. */
export interface Host {
  /** Something has changed: draw. */
  tell(): void;
  /** The best songs after this one that have a video, but none of `without`. */
  after(row: number, without: number[], most: number): Promise<Pick[]>;
  /** A song was heard to its end. */
  heard(row: number): void;
  /** The visitor went on soon after a song had begun. */
  passed(row: number): void;
}

/** So many of our picks are lined up at a time. Few, so that the newest likes and skips count soon */
const LINED = 5;
/** "Next" within so many seconds counts as a skip */
const SOON = 30;
/** After so many seconds "Back" begins the same song again */
const BEGUN = 5;
/** Time to read that a video did not play */
const READ = 4000;
/** So many failures in a row, and we stop */
const FAILS = 3;
/** As long as this is the last word about it, a song can be paused. "": it is still on its way. blocked, slow: playVideo may start it */
const TOGGLES = new Set<Listening["news"]>(["", "playing", "blocked", "slow"]);
/** The music has stopped, and nothing goes on by itself */
const STOPPED = new Set<Listening["news"]>(["failed", "stopped", "over"]);

export class Listening {
  /** For each row its video at YouTube, "" for none. null while the list is on its way */
  videos: string[] | null = null;
  queue = Q.EMPTY;
  /**
   * The last word about the song in the dock, "" for none yet. passing: its video failed, and the next song comes in a moment.
   * stopped: too many failed. over: nothing is left to play. asleep: the sleep timer has ended. Everything else comes from the player.
   */
  news: News | "passing" | "stopped" | "over" | "asleep" | "" = "";
  /** The song has ended while nobody looked at the page. The next one begins when they are back: YouTube allows no player in the background */
  waits = false;
  /** Our picks are being fetched */
  looking = false;
  /** The list "Up next" is open */
  listed = false;
  private video: Video | undefined;
  private fails = 0;
  private pause: ReturnType<typeof setTimeout> | undefined;
  /** Goes up with every song and every change of the queue, so that late picks for an earlier one are dropped */
  private turn = 0;
  /** Goes up with everything that decides what plays now, so that a step to the next song that was still on its way is not taken any more */
  private step = 0;
  /** The visitor has asked for the next song, and it is still being found. Then it comes, whatever the settings say */
  private wanted = false;
  /** Songs that the visitor took out of the queue: they do not come back by themselves while the dock is open */
  private gone: number[] = [];
  /** Where the visitor was when the dock opened */
  private from: Element | null = null;
  /** The notice was answered, now or on an earlier visit. It holds as long as the dock is open: "Delete everything" does not stop the song */
  private agreed = false;

  /** own: the record on the visitor's device, which also holds the settings of the player */
  constructor(private readonly host: Host, private readonly own: Own) {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || this.timer.look() || !this.waits) return;
      this.waits = false;
      void this.on(false);
    });
  }

  /** The song in the dock, null while the dock is closed. */
  get row(): number | null {
    return Q.playing(this.queue)?.row ?? null;
  }

  get open(): boolean {
    return this.row !== null;
  }

  get mine(): Mine {
    return this.own.mine;
  }

  /** Must the visitor read first what YouTube's player means? Nothing from YouTube is loaded before the answer. */
  get asks(): boolean {
    return this.open && !this.agreed;
  }

  /** The song's video, "" for none, null if we do not know yet. */
  videoOf(row: number): string | null {
    return this.videos && (this.videos[row] ?? "");
  }

  know(videos: string[]): void {
    this.videos = videos;
    this.host.tell();
  }

  /** The visitor wants to hear this song now. */
  play(row: number): void {
    if (!this.videoOf(row)) return;
    if (!this.open) this.from = document.activeElement;
    this.fails = 0;
    if (row !== this.row) this.radio = null;
    if (row === this.row && !this.asks && this.news === "playing") this.again();
    else this.go(row === this.row ? this.queue : Q.play(this.queue, row));
  }

  playNext(row: number): void {
    this.put(Q.playNext(this.queue, row));
  }

  add(row: number): void {
    this.put(Q.add(this.queue, row));
  }

  /** The visitor has put a song into the queue. If the music has stopped, it goes on with that: nothing else would ever begin it. */
  private put(queue: Q.Queue): void {
    const next = STOPPED.has(this.news) ? Q.forth(queue) : null;
    if (!next) return this.change(queue);
    this.fails = 0;
    this.go(next);
  }

  /** The visitor has skipped this song on its card: it goes out of our picks. What they put into the queue themselves stays. */
  drop(row: number): void {
    const at = this.queue.songs.findIndex((e, i) => i > this.queue.at && !e.own && e.row === row);
    if (at > 0) this.remove(at);
  }

  remove(at: number): void {
    const song = this.queue.songs[at];
    if (song) this.takenOut([song.row]);
    this.change(Q.remove(this.queue, at));
  }

  up(at: number): void {
    this.change(Q.up(this.queue, at));
  }

  down(at: number): void {
    this.change(Q.down(this.queue, at));
  }

  jump(at: number): void {
    this.fails = 0;
    this.go(Q.jump(this.queue, at));
  }

  shuffle(): void {
    this.change(Q.shuffle(this.queue));
  }

  repeat(how: Q.Repeat): void {
    this.change(Q.repeat(this.queue, how));
  }

  /** The visitor's "Next". */
  next(): void {
    const { row } = this;
    if (row === null) return;
    if (this.news === "playing" && (this.video?.seconds ?? 0) < SOON) this.host.passed(row);
    this.fails = 0;
    void this.on(true);
  }

  /** The visitor's "Back": this song again, or the one before if this one has just begun. */
  back(): void {
    const before = Q.back(this.queue);
    this.fails = 0;
    if (before && (this.video?.seconds ?? 0) < BEGUN) this.go(before);
    else if (this.news === "passing" || STOPPED.has(this.news)) this.go(this.queue); // perhaps it failed: then it has to be loaded anew
    else this.again();
  }

  /** This song from its beginning. That is now the newest wish, so nothing else that was on its way comes. */
  private again(): void {
    this.settle();
    this.video?.again();
  }

  /** It is decided what plays now: no step to the next song that is still on its way counts any more. */
  private settle(): void {
    this.step++;
    this.wanted = this.waits = false;
    clearTimeout(this.pause);
  }

  /** "Keep playing": our picks go on when the visitor's own songs are over. */
  keep(on: boolean): void {
    this.own.set({ keep: on });
    if (on && (this.news === "over" || (this.news === "failed" && this.goesOn))) void this.on(false);
    else this.change(on ? this.queue : Q.onlyOwn(this.queue));
  }

  /** The visitor agrees to the notice. keep: our picks may go on after this song. */
  agree(keep: boolean): void {
    this.agreed = true;
    this.own.set({ agreed: NOTICE, keep });
  }

  /** The dock is there: room is where the player goes. Again after trouble: a new player, because the old one may never have come. */
  show(room: HTMLElement): void {
    this.hide();
    this.video = new Video(room, (news) => this.hear(news));
    this.fails = 0;
    this.go(this.queue);
  }

  /** The dock is gone. */
  hide(): void {
    this.video?.close();
    this.video = undefined;
  }

  close(): void {
    this.turn++;
    this.settle();
    this.timer.set(null);
    this.queue = Q.EMPTY;
    this.gone = [];
    this.radio = null;
    this.news = "";
    this.looking = this.listed = false;
    this.host.tell();
    // Back to the button that opened the dock, if it is still there. Otherwise to the top heading.
    const place = this.from?.isConnected && this.from !== document.body ? (this.from as HTMLElement) : document.getElementById("title");
    place?.focus({ preventScroll: true });
  }

  resize(small: boolean): void {
    this.own.set({ small });
  }

  // Each part of the site adds its methods and fields between the two lines with its own name.

  // <wmine>

  // </wmine>

  // <wplay>
  /** Those of these songs that can play here, in the same order. */
  able(rows: readonly number[]): number[] {
    return rows.filter((row) => this.videoOf(row));
  }

  /**
   * The visitor wants to hear a whole list now, in its order or mixed. name: what "Up next" calls it.
   * known: the list begins with its best-known songs, so if it is too long the mix is made of those. Otherwise it takes from the whole list.
   */
  playAll(rows: readonly number[], shuffled: boolean, name = "", known = false): void {
    const able = this.able(rows);
    const songs = (shuffled ? Q.mixed(known ? able.slice(0, Q.MOST) : able) : able).slice(0, Q.MOST);
    if (!songs.length) return;
    if (!this.open) this.from = document.activeElement;
    this.fails = 0;
    this.radio = null;
    this.go(Q.playAll(this.queue, songs, name));
  }

  /** Takes the visitor's own songs to come out of the queue. Returns them for putBack(). */
  clear(): Q.Entry[] {
    const own = Q.coming(this.queue).filter((e) => e.own);
    this.takenOut(own.map((e) => e.row));
    this.change(Q.clear(this.queue));
    return own;
  }

  putBack(songs: readonly Q.Entry[]): void {
    this.put(Q.putBack(this.queue, songs));
  }

  /** The song that is heard right now, null for none. */
  get now(): number | null {
    return this.news === "playing" ? this.row : null;
  }
  // </wplay>

  // <wradio>
  /** The radio that is on. Our picks come from it, until the visitor plays something else or closes the dock */
  radio: OnAir | null = null;

  /** A radio begins with this song, in the place of what was left of a list. If the song is on already, it plays on. gone: songs that must not come */
  tune(radio: Radio, first: number, gone: number[]): void {
    if (!this.videoOf(first)) return;
    if (!this.open) this.from = document.activeElement;
    this.fails = 0;
    const on = first === this.row && TOGGLES.has(this.news);
    const { at } = this.queue;
    const queue: Q.Queue = { ...Q.playAll({ ...this.queue, at: on ? at - 1 : at }, [first]), repeat: "off" };
    this.radio = { ...radio, gone: [...gone, ...this.gone], liked: [], skipped: [], from: queue.at, since: Date.now() };
    if (!on) return this.go(queue);
    this.settle();
    this.listed = !this.asks; // or nobody would see that something has changed
    this.change(queue);
  }

  /** What the visitor has liked and skipped since the radio began. If that is new, the songs to come are chosen anew. */
  steer(liked: number[], skipped: number[]): void {
    const { radio } = this;
    if (!radio || (String(liked) === String(radio.liked) && String(skipped) === String(radio.skipped))) return;
    this.radio = { ...radio, liked, skipped };
    this.change(Q.onlyOwn(this.queue));
  }

  /** The visitor has taken these songs out of the queue. A radio has a list of its own of the songs that must not come. */
  private takenOut(rows: number[]): void {
    this.gone.push(...rows);
    if (this.radio) this.radio = { ...this.radio, gone: [...this.radio.gone, ...rows] };
  }

  /** Do our picks go on by themselves? In a radio always, whatever the switch says. */
  private get keeps(): boolean {
    return this.radio !== null || this.mine.keep;
  }
  // </wradio>

  // <wsleep>
  /** The sleep timer. It lasts as long as the dock */
  readonly timer = new Timer(() => this.host.tell(), () => this.sleep());

  /** The timer has ended: the song pauses, and from now on only the visitor goes on. */
  private sleep(): void {
    this.settle();
    this.news = "asleep";
    this.video?.rest();
    this.host.tell();
  }

  /** "Go on" after the timer: the song from where it stopped, or the next one if it was over. */
  wake(): void {
    if (this.news !== "asleep") return;
    this.fails = 0;
    this.news = "";
    this.host.tell();
    if (this.video?.over) void this.on(this.queue.repeat !== "one");
    else this.video?.resume();
  }
  // </wsleep>

  // <wkeys>
  /** Pauses the song, or goes on with it where it was. Not when it failed, or when nothing is left to play: then a pause would mean nothing. */
  toggle(): void {
    if (this.news === "asleep") this.wake();
    else if (this.open && !this.asks && TOGGLES.has(this.news)) this.video?.toggle();
  }
  // </wkeys>

  // <wresume>
  /** The queue of an earlier visit goes on, with the song at which it stood. */
  goOn(queue: Q.Queue): void {
    if (!this.open) this.from = document.activeElement;
    this.fails = 0;
    this.radio = null;
    this.go(queue);
  }
  // </wresume>

  /** Plays the song at which this queue stands. */
  private go(queue: Q.Queue): void {
    if (!this.open) this.agreed = this.mine.agreed === NOTICE;
    this.settle();
    this.news = "";
    const video = this.videoOf(Q.playing(queue)?.row ?? -1);
    if (video) this.video?.play(video);
    this.change(queue);
  }

  private change(queue: Q.Queue): void {
    this.queue = this.keeps || queue.repeat !== "off" ? queue : Q.onlyOwn(queue); // a pick that will not come is not listed, also after Back
    this.host.tell();
    void this.fill(LINED);
  }

  /** Lines up our picks if nothing else is coming. */
  private async fill(most: number): Promise<void> {
    const turn = ++this.turn;
    const { row } = this;
    this.looking = false;
    if (row === null || !this.video || this.asks || !this.keeps || this.queue.repeat !== "off" || Q.coming(this.queue).length) return;
    await this.find(row, most, turn);
  }

  private async find(row: number, most: number, turn: number): Promise<void> {
    this.looking = true;
    this.host.tell();
    const picks = await this.host.after(row, [...this.queue.songs.map((e) => e.row), ...(this.radio ? [] : this.gone)], most); // a radio has its own list of them
    if (turn !== this.turn) return;
    this.looking = false;
    this.queue = Q.lineUp(this.queue, picks);
    this.host.tell();
  }

  /** What the player says. */
  private hear(news: News): void {
    const { row } = this;
    if (row === null) return;
    if (news === "ended") this.host.heard(row);
    if (this.news === "asleep" && news !== "playing") return; // the visitor may go on with the player's own button, and nothing else does
    clearTimeout(this.pause); // this word is newer than the failure that the pause was for
    this.news = news;
    if (news === "playing") this.fails = 0;
    if (news === "ended") {
      if (this.timer.over()) return;
      if (document.hidden) this.waits = true;
      else void this.on(false);
    }
    if (news === "failed") {
      if (++this.fails >= FAILS) this.news = "stopped";
      else if (this.goesOn && this.timer.until !== "song") {
        this.news = "passing";
        this.pause = setTimeout(() => {
          if (document.hidden) this.waits = true;
          else void this.on(false);
        }, READ);
      }
    }
    this.host.tell();
  }

  /** Would another song follow this one by itself? */
  private get goesOn(): boolean {
    return this.queue.repeat !== "one" && (this.keeps || this.queue.repeat === "all" || Q.coming(this.queue).some((e) => e.own));
  }

  /** The next song. asked: the visitor wants one, so one of our picks comes even if they do not go on by themselves. */
  private async on(asked: boolean): Promise<void> {
    const { row } = this;
    if (row === null || (!asked && this.timer.look())) return;
    this.wanted ||= asked;
    if (asked && this.news === "asleep") this.news = "";
    if (!this.wanted && this.queue.repeat === "one") {
      this.news = "playing";
      this.video?.again();
      return this.host.tell();
    }
    const step = ++this.step;
    while (!Q.forth(this.queue) && (this.wanted || (this.keeps && this.queue.repeat !== "one"))) {
      const turn = ++this.turn;
      await this.find(row, this.keeps ? LINED : 1, turn);
      if (step !== this.step) return;
      if (turn === this.turn) break; // otherwise the visitor has changed the queue in the meantime, and these picks were dropped
    }
    if (document.hidden) {
      this.waits = true;
      return;
    }
    if (!this.wanted && this.queue.repeat === "one") return this.on(false); // chosen in the meantime
    const queue = this.wanted || this.goesOn ? Q.forth(this.queue) : null;
    if (queue) return this.go(queue);
    this.queue = Q.onlyOwn(this.queue); // another tab may have turned "Keep playing" off
    this.wanted = false;
    this.news = "over";
    this.host.tell();
  }
}
