// The player for artist songs: what is on, what comes next, when it stops, and what is still there after a restart. Section 8 of HANDOVER-APP.md.
// It alone decides on the order. The phone gets the whole list, so that the next song follows even while our code sleeps, and its events say how far it is.
// Nothing here waits with a timer: with the screen off, only the events of the phone are sure to come.
import type { Artists, ArtistSong, Clips, Key, Player, Playing, Store } from "../contracts.ts";
import { PLAYER } from "../texts.ts";
import { addToQueue, before, begin, coming, EMPTY, type Entry, following, fromText, move, only, playNext, type Queue, type Repeat, shuffle, takeOut, toText } from "./queue.ts";
import { GONE, type Playable, type Sound, type SoundState } from "./sound.ts";

/** A clip that starts pauses the song, and a song that starts stops the clip: the player watches the clips, they do not know it */
export interface PlayerNeeds {
  /** PLAYER of settings.ts */
  on: boolean;
  store: Store;
  artists: Artists;
  clips: Clips;
  now: () => number;
  /** Only tests hand these two in */
  random?: () => number;
  sound?: () => Sound;
}

/** Previous goes back to the start of the song once this many seconds have played */
const START = 3;
/** So many songs in a row may be gone. Then something else is wrong, and it stops */
const GONE_IN_A_ROW = 3;
/** While a song plays, its place is kept this often. Each time costs a write, and every row on the screen is drawn anew */
const KEEP = 10_000;
/** So long an event from before may still come after a jump, or after a clip has paused the song */
const LATE = 2_000;
/** A call that nobody takes rings no longer than this */
const RINGS = 120_000;

const alike = (some: readonly Entry[], others: readonly Entry[]) => some.length === others.length && some.every((entry, i) => entry === others[i]);
/** A write that fails, on a full phone, must not stop the music */
const quietly = (written: Promise<void>) => void written.catch(() => {});

export class PhonePlayer implements Player {
  readonly on: boolean;
  now: Playing | null = null;
  queue: ArtistSong[] = [];
  repeat: Repeat = "none";

  private line: Queue = EMPTY;
  private playing = false;
  private waiting = false;
  private at = 0;
  /** What the phone says. 0: nothing yet, and the catalogue's length counts */
  private length = 0;
  private error = "";
  /** The sleep timer: when it stops, or after this song */
  private until: number | null = null;
  private afterSong = false;

  private sound: Sound | null = null;
  /** The phone has our list and goes on with it. false, before the first song, after an error and after the end: the next start loads the list */
  private ready = false;
  /** The phone's list, its place in it, and its repeat. After the song that is on, the list is always ours. Before it, it may be older: see `straight` */
  private there: readonly Entry[] = [];
  private place = 0;
  private mode: Repeat = "none";
  /** Places of the phone's list that we have just left by a tap. What still comes about them is old */
  private readonly left = new Set<number>();
  private leftUntil = 0;
  /** A clip has just paused the song. Until then the phone may still say that it plays */
  private clipUntil = 0;

  private gone = 0;
  private heard: Entry | undefined;
  private restored = false;
  private kept = "";
  private keptAt = 0;
  /** The queue as it stands in `queue` */
  private drawn: Queue | null = null;
  private readonly watchers = new Set<() => void>();

  constructor(private readonly needs: PlayerNeeds) {
    this.on = needs.on;
    if (!needs.on) return;
    needs.artists.watch(() => this.catalogue());
    needs.clips.watch(() => {
      if (!needs.clips.playing) return;
      this.pause();
      this.clipUntil = needs.now() + LATE;
    });
    this.catalogue();
  }

  get shuffled(): boolean { return this.line.shuffled; }
  get sleep(): number | "song" | null {
    if (this.afterSong) return "song";
    const left = this.until === null ? 0 : this.until - this.needs.now();
    return left > 0 ? Math.ceil(left / 60_000) : null;
  }

  watch(tell: () => void): () => void {
    const mine = () => tell(); // the same function may watch twice
    this.watchers.add(mine);
    return () => { this.watchers.delete(mine); };
  }

  // What the listener does ---------------------------------------------------------------------------------------------

  play(list: Key[], first?: Key): void {
    if (!this.on) return;
    const { artists, random = Math.random } = this.needs;
    const songs = [...new Set(list)].filter((key) => artists.of(key));
    if (!songs.length) return;
    this.line = begin(songs, first, this.shuffled, random);
    this.at = this.length = this.gone = 0;
    this.ready = false;
    this.start();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.start();
  }

  pause(): void {
    // Even if nothing plays: after a call the phone would go on by itself, and now it must not
    this.sound?.pause();
    if (this.playing) this.stopped();
  }

  next(): void {
    const place = following(this.line, this.repeat === "all");
    if (place !== null) this.go(place);
  }

  previous(): void {
    const place = before(this.line, this.repeat === "all");
    if (this.at > START || place === null) this.seek(0);
    else this.go(place);
  }

  jump(place: number): void {
    const at = this.line.at + 1 + place;
    if (place >= 0 && this.line.songs[at]) this.go(at);
  }

  seek(seconds: number): void {
    if (!this.now || !Number.isFinite(seconds)) return;
    this.at = Math.max(0, Math.min(seconds, this.now.length));
    if (this.ready) this.sound?.seek(this.at);
    this.keep();
    this.change();
  }

  retry(): void { if (this.error) this.start(); }

  playNext(key: Key): void { this.add(playNext, key); }
  addToQueue(key: Key): void { this.add(addToQueue, key); }
  takeOut(place: number): void { this.order(takeOut(this.line, place)); }
  move(from: number, to: number): void { this.order(move(this.line, from, to)); }
  shuffle(on: boolean): void { if (this.on) this.order(shuffle(this.line, on, this.needs.random ?? Math.random)); }

  setRepeat(mode: Repeat): void {
    if (!this.on) return;
    this.repeat = mode;
    this.order(this.line);
  }

  setSleep(after: number | "song" | null): void {
    if (!this.now) return;
    this.afterSong = after === "song";
    this.until = typeof after === "number" && after > 0 ? this.needs.now() + after * 60_000 : null;
    this.align();
    this.change();
  }

  // What the phone gets ------------------------------------------------------------------------------------------------

  /** The list that the phone should have. With "At the end of this song" nothing comes after it, so the phone stops by itself while our code sleeps */
  private list(): readonly Entry[] { return this.afterSong ? this.line.songs.slice(0, this.line.at + 1) : this.line.songs; }

  private add(to: (queue: Queue, key: Key) => Queue, key: Key): void { if (this.on && this.needs.artists.of(key)) this.order(to(this.line, key)); }

  /** The order has changed. The song that is on goes on */
  private order(line: Queue): void {
    this.line = line;
    this.align();
    this.keep();
    this.change();
  }

  /** Goes to this place of the queue and plays */
  private go(at: number): void {
    this.line = { ...this.line, at };
    this.at = this.length = 0;
    if (this.ready && alike(this.there, this.list())) {
      this.left.add(this.place).delete(at);
      this.leftUntil = this.needs.now() + LATE;
      this.place = at;
      this.sound?.skipTo(at);
    } else this.ready = false;
    this.start();
  }

  private start(): void {
    const { clips, now } = this.needs;
    if (!this.song()) return;
    if (clips.playing) clips.stop();
    if (this.until !== null && now() >= this.until) this.until = null; // it ran out during a pause, and somebody is awake
    this.error = "";
    this.playing = this.waiting = true;
    const sound = this.open();
    if (!this.ready) {
      this.there = this.list();
      this.place = this.line.at;
      this.left.clear();
      sound.load(this.there.map((entry) => this.playable(entry)), this.place, this.at);
      this.mode = this.afterSong ? "none" : this.repeat;
      sound.repeat(this.mode);
      this.ready = true;
    }
    sound.play();
    this.keep();
    this.change();
  }

  private open(): Sound {
    if (this.sound) return this.sound;
    // Only now: while the player is switched off, not even the library for sound is woken up
    const make = this.needs.sound ?? (() => new (require("./phone-sound.ts") as typeof import("./phone-sound.ts")).PhoneSound());
    const sound = (this.sound = make());
    sound.watch((state) => this.follow(state));
    return sound;
  }

  private playable({ key }: Entry): Playable {
    const { artists, store } = this.needs;
    const song = artists.of(key);
    if (!song) return { key, title: "", artist: "", cover: "", address: "" };
    return { key, title: song.title, artist: song.artists.join(", "), cover: artists.cover(song), address: artists.sound(song, store.setting("save_data") === "yes") };
  }

  /**
   * Makes what comes after the song that is on the same on the phone, with as few changes as it takes, and never touches the song itself.
   * What stands before it stays as it is: to change that would cut the song off on an iPhone. `moved` and `go` see to it later
   */
  private align(): void {
    const { sound, there, place } = this;
    if (!this.ready || !sound) return;
    const has = there.slice(place + 1);
    const should = this.list().slice(this.line.at + 1);
    let head = 0;
    while (head < has.length && has[head] === should[head]) head++;
    let tail = 0;
    while (tail < has.length - head && tail < should.length - head && has[has.length - 1 - tail] === should[should.length - 1 - tail]) tail++;
    const mode = this.afterSong ? "none" : this.repeat;
    if (mode !== this.mode) sound.repeat(mode);
    this.mode = mode;
    const from = place + 1 + head;
    for (let i = place + has.length - tail; i >= from; i--) sound.remove(i);
    should.slice(head, should.length - tail).forEach((entry, i) => sound.insert(this.playable(entry), from + i));
    this.there = [...there.slice(0, place + 1), ...should];
  }

  // What the phone says ------------------------------------------------------------------------------------------------

  private follow(state: SoundState): void {
    if (!this.ready || (this.left.has(state.index) && this.needs.now() < this.leftUntil)) return;
    const { clips } = this.needs;
    if (state.playing && clips.playing) {
      if (this.needs.now() < this.clipUntil) return;
      clips.stop(); // the song was started from the notification or with a headset
    }
    if (state.index !== this.place && !this.moved(state.index)) return;
    if (state.error) return this.failed(state.error);
    if (state.ended) return this.over();
    const played = this.playing;
    // The lock screen, a headset or the end of a call has started it, past `start`
    if (state.playing && !played) {
      const { clips, now } = this.needs;
      if (clips.playing) clips.stop();
      // The sleep timer ran out long ago, during the pause: somebody is awake. Just now, perhaps the phone only rang, and they sleep
      if (this.until !== null && now() >= this.until + RINGS) this.until = null;
    }
    this.at = state.at;
    this.length = state.length;
    this.playing = state.playing;
    this.waiting = state.playing && state.waiting;
    if (this.playing && !this.waiting) this.sounds();
    const { now } = this.needs;
    if (this.playing && this.until !== null && now() >= this.until) {
      this.until = null;
      return this.pause();
    }
    // Paused by a call, the headphones or the lock screen: perhaps the app is closed next
    if (played !== this.playing || now() - this.keptAt >= KEEP) this.keep();
    this.change();
  }

  /** It can be heard. In "Lately played" it stands once for each start */
  private sounds(): void {
    const { artists, store } = this.needs;
    const entry = this.line.songs[this.line.at];
    const song = this.song();
    this.gone = 0;
    if (!song || entry === this.heard) return;
    this.heard = entry;
    quietly(store.heard(artists.kept(song)));
  }

  /** The phone went to another song by itself: the one before has ended, or somebody used the lock screen. false: from there it has to go somewhere else */
  private moved(index: number): boolean {
    const { there, place, line } = this;
    if (!there[index]) return false;
    if (index < place && !alike(there.slice(0, place), line.songs.slice(0, line.at))) {
      // The phone's list is older here, from before "Shuffle off". It went around, or back by one
      const around = index === 0 && place === there.length - 1 && this.mode === "all";
      this.go(around ? 0 : Math.max(0, line.at - 1));
      return false;
    }
    this.line = { ...line, at: index > place ? line.at + index - place : index };
    this.place = index;
    this.at = this.length = 0;
    this.align();
    this.keep();
    return true;
  }

  /** The phone's list has ended */
  private over(): void {
    const next = this.repeat === "single" ? this.line.at : following(this.line, this.repeat === "all");
    this.ready = false;
    // Something was added just as the last song ended
    if (!this.afterSong && next !== null) return this.go(next);
    if (next !== null) this.line = { ...this.line, at: next };
    this.afterSong = false;
    this.at = this.length = 0;
    this.stopped();
  }

  private failed(error: string): void {
    this.ready = false; // after an error the phone's list is silent for good
    const next = error === GONE && ++this.gone < GONE_IN_A_ROW ? following(this.line, this.repeat === "all") : null;
    if (next !== null && next !== this.line.at) {
      if (this.playing) return this.go(next);
      // Paused since, perhaps for a clip: the next one is on, but it waits for a tap
      this.line = { ...this.line, at: next };
      this.at = this.length = 0;
      return this.stopped();
    }
    this.gone = 0;
    this.error = PLAYER.failed;
    this.sound?.pause();
    this.stopped();
  }

  // What is kept, and what is shown ------------------------------------------------------------------------------------

  /** The catalogue was opened, or it has changed. A song that left it leaves the queue */
  private catalogue(): void {
    const { artists, store } = this.needs;
    if (!this.restored) {
      if (!artists.songs.length) return; // not open yet
      this.restored = true;
      this.restore();
    }
    if (!this.line.songs.length) return;
    const entry = this.line.songs[this.line.at];
    this.line = only(this.line, (key) => artists.of(key) !== undefined);
    this.drawn = null; // a title may have changed
    if (!this.line.songs.length) {
      this.sound?.close();
      this.sound = null;
      this.ready = this.playing = this.waiting = this.afterSong = false;
      this.until = null;
      this.error = this.kept = "";
      quietly(store.set("player", null));
      return this.change();
    }
    if (this.line.songs[this.line.at] !== entry) {
      if (this.playing) return this.go(this.line.at);
      this.at = this.length = 0;
      this.error = "";
    }
    if (this.playing) this.align();
    else {
      // The next start loads the list anew, with the addresses of today
      this.sound?.pause();
      this.ready = false;
    }
    this.keep();
    this.change();
  }

  /** As it was before the app was closed, but paused. `catalogue` does the rest */
  private restore(): void {
    const { artists, store } = this.needs;
    const text = store.setting("player");
    const found = text === undefined ? null : fromText(text);
    if (!found) return;
    const entry = found.queue.songs[found.queue.at];
    this.kept = text ?? "";
    this.line = found.queue;
    this.repeat = found.repeat;
    const song = entry && artists.of(entry.key);
    this.at = song && found.seconds < song.seconds ? found.seconds : 0;
  }

  private keep(): void {
    this.keptAt = this.needs.now();
    if (!this.line.songs.length) return;
    const text = toText({ queue: this.line, repeat: this.repeat, seconds: this.at });
    if (text === this.kept) return;
    this.kept = text;
    quietly(this.needs.store.set("player", text));
  }

  private song(): ArtistSong | undefined {
    const entry = this.line.songs[this.line.at];
    return entry && this.needs.artists.of(entry.key);
  }

  private stopped(): void {
    this.playing = this.waiting = false;
    this.keep();
    this.change();
  }

  private change(): void {
    const { artists } = this.needs;
    const { playing, waiting, at, error } = this;
    const song = this.song();
    this.now = song ? { key: `o:${song.id}`, title: song.title, artist: song.artists.join(", "), cover: artists.cover(song), playing, waiting, at, length: this.length || song.seconds, error } : null;
    // The same list as long as nothing in it changes: it would be drawn anew twice in a second
    if (this.drawn !== this.line) {
      this.drawn = this.line;
      this.queue = coming(this.line).flatMap(({ key }) => artists.of(key) ?? []);
    }
    for (const tell of [...this.watchers]) tell();
  }
}
