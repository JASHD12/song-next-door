// The sound of a phone for tests. It makes none, and its time stands still until a test says that it passes:
//   const sound = new PretendSound();   sound.runs(5);  sound.ends();  sound.fails();  sound.call();  sound.hangUp();
// It does what a phone does by itself: the next song, repeat, the buttons of the lock screen. Every change is told at once.
import { GONE, type Playable, type Sound, type SoundState } from "../player/sound.ts";

export class PretendSound implements Sound {
  songs: Playable[] = [];
  index = 0;
  /** Seconds */
  at = 0;
  /** The length of every song */
  length = 180;
  playing = false;
  /** play() was called, but nothing was heard yet */
  waiting = false;
  mode: "none" | "all" | "single" = "none";
  /** How often a list was loaded. Each time costs a moment without sound */
  loads = 0;
  closed = false;
  /** After an error or the end of the list, only `load` helps */
  private dead = true;
  /** A call or another app has stopped it. The phone goes on by itself after a call, except if somebody has paused it */
  private inCall = false;
  private readonly watchers = new Set<(state: SoundState) => void>();

  load(songs: Playable[], index: number, at: number): void {
    Object.assign(this, { songs: [...songs], index, at, playing: false, waiting: false, dead: false, inCall: false, closed: false, loads: this.loads + 1 });
  }
  play(): void { if (!this.dead) this.playing = this.waiting = true; }
  pause(): void { this.playing = this.waiting = this.inCall = false; }
  skipTo(index: number): void { if (this.songs[index]) Object.assign(this, { index, at: 0 }); }
  seek(seconds: number): void { this.at = seconds; }
  insert(song: Playable, index: number): void {
    this.songs.splice(index, 0, song);
    if (index <= this.index) this.index++;
  }
  remove(index: number): void {
    this.songs.splice(index, 1);
    if (index < this.index) this.index--;
  }
  repeat(mode: "none" | "all" | "single"): void { this.mode = mode; }
  watch(tell: (state: SoundState) => void): () => void {
    this.watchers.add(tell);
    return () => { this.watchers.delete(tell); };
  }
  close(): void { Object.assign(this, { songs: [], playing: false, waiting: false, dead: true, closed: true }); }

  /** The title of the song that is on, and the titles that the phone would play after it */
  get title(): string { return this.songs[this.index]?.title ?? ""; }
  get after(): string[] { return this.songs.slice(this.index + 1).map((song) => song.title); }

  /** Tells how it is now, or how a test wants it to be, such as an event that comes late: tell({ index: 0 }) */
  tell(changes: Partial<SoundState> = {}): void {
    const { index, playing, waiting, at, length } = this;
    for (const tell of [...this.watchers]) tell({ index, playing, waiting, at, length: waiting ? 0 : length, ended: false, error: "", ...changes });
  }
  /** Time passes while it plays. At the end of the song the phone does what comes then */
  runs(seconds: number): void {
    if (!this.playing) return this.tell();
    this.waiting = false;
    this.at += seconds;
    if (this.at >= this.length) this.ends();
    else this.tell();
  }
  /** The song has come to its end */
  ends(): void {
    const last = this.index === this.songs.length - 1;
    if (last && this.mode === "none") {
      Object.assign(this, { playing: false, dead: true });
      return this.tell({ ended: true });
    }
    if (this.mode !== "single") this.index = last ? 0 : this.index + 1;
    this.at = 0;
    this.tell();
  }
  /** No connection */
  fails(error = "no connection"): void {
    Object.assign(this, { playing: false, waiting: false, dead: true });
    this.tell({ error });
  }
  /** Its file is no longer there: 404 */
  gone(): void { this.fails(GONE); }
  call(): void { this.inCall = this.playing; this.playing = false; this.tell(); }
  hangUp(): void { this.playing = this.inCall; this.inCall = false; this.tell(); }
  /** Another music app begins, or the headphones are pulled out: both stop it for good */
  otherApp(): void { this.playing = false; this.tell(); }
  headphonesOut(): void { this.otherApp(); }
  /** The buttons of the lock screen work without our code */
  lockScreenNext(): void { if (this.index < this.songs.length - 1) { this.skipTo(this.index + 1); this.tell(); } }
  lockScreenPrevious(): void { if (this.index > 0) { this.skipTo(this.index - 1); this.tell(); } }
  lockScreenPlay(on: boolean): void { this.playing = on; this.tell(); }
}
