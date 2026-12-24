// The native half of expo-audio for the pretend phone. It follows Android event by event (BaseAudioPlayer.kt, AudioPlayer.kt and AudioPlaylist.kt in
// expo-audio, and the ExoPlayer below them): a player that is only forgotten goes on sounding, a failed one plays again only after a new load,
// and what the phone itself stopped when the app left the screen goes on when the app comes back.
type Loop = "none" | "single" | "all";
type State = "idle" | "buffering" | "ready" | "ended";
type Timer = ReturnType<typeof setTimeout>;
type Source = string | { uri?: string } | null;
export interface Names { title?: string; artist?: string; albumTitle?: string; artworkUrl?: string }
export interface AudioMode { shouldPlayInBackground?: boolean; interruptionMode?: string; playsInSilentMode?: boolean }

/** What lies behind an address: a sound of so many seconds, or why there is none */
export type Sound = { seconds: number } | { code: number };
export const OFFLINE = 2001, MISSING = 2004;

/** Milliseconds until a sound that was asked for can play */
const LOAD = 150;

const { SharedObject } = (globalThis as unknown as { expo: { SharedObject: new () => { emit(event: string, ...what: unknown[]): void; release(): void } } }).expo;
const addressOf = (source: Source) => (typeof source === "string" ? source : source?.uri ?? "");

/** The loudspeaker, the lock screen, and everything that may sound */
export class Speaker {
  readonly machines = new Set<Machine>();
  /** What the app itself still knows. Only these stop when it leaves the screen */
  readonly known = new Set<Machine>();
  mode: AudioMode = {};
  lock: { machine: Machine; names: Names } | null = null;
  /** Every address that was loaded, in order */
  readonly loaded: string[] = [];
  /** Calls that the rules forbid */
  readonly wrong: string[] = [];
  /** later: the phone's own clock. The timers of the app stand still while it is not on the screen, the sound goes on */
  constructor(readonly look: (address: string) => Sound, readonly later: (job: () => void, ms: number) => Timer) {}

  /** The addresses that sound right now */
  now(): string[] { return [...this.machines].filter((machine) => machine.sounds).map((machine) => machine.address); }
  leave(): void {
    if (!this.mode.shouldPlayInBackground) for (const machine of this.known) machine.hold();
  }
  comeBack(): void {
    if (!this.mode.shouldPlayInBackground) for (const machine of this.known) machine.goOn();
  }
  off(): void { for (const machine of this.machines) machine.stop(); }

  /** The module that expo-audio asks for */
  module() {
    const speaker = this;
    class AudioPlayer extends Player { constructor(source: Source, every: number) { super(speaker, source, every); } }
    class AudioPlaylist extends Playlist { constructor(sources: Source[], every: number, loop: Loop) { super(speaker, sources, every, loop); } }
    const no = (what: string) => async () => { speaker.wrong.push(what); };
    return {
      AudioPlayer, AudioPlaylist, AudioRecorder: class { prepareToRecordAsync() {} }, AudioStream: class {},
      setAudioModeAsync: async (mode: AudioMode) => { speaker.mode = { ...speaker.mode, ...mode }; },
      setIsAudioActiveAsync: async () => {},
      preload: no("preload"), clearPreloadedSource: async () => {}, clearAllPreloadedSources: async () => {}, getPreloadedSources: async () => [],
      requestRecordingPermissionsAsync: no("the microphone"), getRecordingPermissionsAsync: no("the microphone"),
    };
  }
}

let made = 0;

/** One ExoPlayer with its list, and the events that Expo makes of it */
abstract class Machine extends SharedObject {
  readonly id = `sound-${++made}`;
  volume = 1;
  muted = false;
  protected list: string[];
  protected index = 0;
  protected loops: Loop;
  private rate = 1;
  private state: State = "idle";
  /** The app wants it to play */
  private wants = false;
  private intended = false;
  /** Stopped by the phone, not by the app */
  private held = false;
  private at = 0;
  private since = 0;
  private length = 0;
  private told = 0;
  private loading: Timer | undefined;
  private timers: Timer[] = [];

  protected constructor(protected readonly speaker: Speaker, private readonly event: string, sources: Source[], private readonly every: number, loop: Loop) {
    super();
    this.list = sources.map(addressOf).filter(Boolean);
    this.loops = loop;
    speaker.machines.add(this);
    speaker.known.add(this);
    this.send();
    if (this.list.length) this.load();
  }

  get address(): string { return this.list[this.index] ?? ""; }
  get sounds(): boolean { return this.state === "ready" && this.wants; }
  get playing(): boolean { return this.state === "buffering" ? this.intended : this.sounds; }
  get isLoaded(): boolean { return this.state === "ready" || this.state === "ended"; }
  get isBuffering(): boolean { return this.state === "buffering"; }
  get currentTime(): number { return this.place / 1000; }
  get duration(): number { return this.length / 1000; }
  get playbackRate(): number { return this.rate; }
  get currentStatus(): Record<string, unknown> { return this.status(); }
  private get place(): number { return this.at + (this.sounds ? (Date.now() - this.since) * this.rate : 0); }

  play(): void { this.held = false; this.change({ wants: true }); }
  pause(): void { this.held = false; this.change({ wants: false }); }
  async seekTo(seconds: number): Promise<void> {
    if (this.state === "ready" || this.state === "ended") this.fetch(Math.min(seconds * 1000, this.length));
    else this.at = seconds * 1000;
    this.send({ currentTime: seconds });
  }
  setPlaybackRate(rate: number): void { this.change({}); this.rate = rate; this.clock(); }

  setActiveForLockScreen(active: boolean, names: Names = {}): void {
    if (active) this.speaker.lock = { machine: this, names };
    else this.clearLockScreenControls();
  }
  updateLockScreenMetadata(names: Names): void { if (this.speaker.lock?.machine === this) this.speaker.lock.names = names; }
  clearLockScreenControls(): void { if (this.speaker.lock?.machine === this) this.speaker.lock = null; }
  override release(): void { this.stop(); this.speaker.machines.delete(this); this.speaker.known.delete(this); this.clearLockScreenControls(); }

  /** The app has left the screen */
  hold(): void {
    if (!this.sounds) return;
    this.change({ wants: false });
    this.held = true;
  }
  goOn(): void { if (this.held) this.play(); }
  stop(): void { clearTimeout(this.loading); this.state = "idle"; this.wants = false; this.clock(); }

  protected extra(): Record<string, unknown> { return {}; }
  private status(): Record<string, unknown> {
    return {
      id: this.id, currentTime: this.currentTime, duration: this.duration, playing: this.playing, didJustFinish: false,
      isBuffering: this.isBuffering, isLoaded: this.isLoaded, playbackRate: this.rate, ...this.extra(),
    };
  }
  /** The app hears of it a moment later, when it has done what it is just doing */
  private tell(event: string, what: unknown): void { this.speaker.later(() => this.emit(event, what), 0); }
  protected send(more: Record<string, unknown> = {}): void { this.tell(this.event, { ...this.status(), ...more }); }
  protected abstract failure(code: number): unknown;

  /** Loads the song at the index. What lies behind its address becomes clear only after a while */
  protected load(): void { this.speaker.loaded.push(this.address); this.fetch(0); }
  private fetch(at: number): void {
    clearTimeout(this.loading);
    this.change({ state: "buffering", at });
    this.loading = this.speaker.later(() => this.arrive(), LOAD);
  }
  private arrive(): void {
    const sound = this.speaker.look(this.address);
    if ("seconds" in sound) {
      this.length = sound.seconds * 1000;
      this.change({ state: "ready" });
    } else {
      this.send({ error: this.failure(sound.code) });
      this.change({ state: "idle" });
    }
  }
  /** To another song of the list. After an error, nothing is loaded any more */
  protected go(index: number): void {
    this.index = index;
    if (this.state === "idle") this.at = 0;
    else this.load();
    this.passed();
  }
  protected passed(): void {
    if (this.index !== this.told) {
      this.tell("trackChanged", { previousIndex: this.told, currentIndex: this.index });
      this.told = this.index;
    }
    this.send();
  }
  protected empty(): void { clearTimeout(this.loading); this.index = 0; this.length = 0; this.change({ wants: false, state: "ended", at: 0 }); }

  private change(to: { state?: State; wants?: boolean; at?: number }): void {
    const { state, sounds } = this;
    this.at = to.at ?? this.place;
    this.since = Date.now();
    this.state = to.state ?? state;
    this.wants = to.wants ?? this.wants;
    const over = this.state === "ended";
    if (this.state !== state) {
      if (over) this.intended = false;
      this.send(over ? { didJustFinish: true, playing: false } : {});
    }
    if (this.sounds !== sounds && (this.sounds || !(over || this.state === "buffering"))) {
      this.intended = this.sounds;
      this.send({ playing: this.sounds });
    }
    this.clock();
  }
  private clock(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
    if (!this.sounds) return;
    const again = () => { this.timers.push(this.speaker.later(() => { this.send(); again(); }, this.every)); };
    again();
    this.timers.push(this.speaker.later(() => this.over(), Math.max(0, (this.length - this.at) / this.rate)));
  }
  /** A song is over. The next one has been loaded ahead, unless it cannot be had */
  private over(): void {
    const next = this.loops === "single" ? this.index : this.index + 1 < this.list.length ? this.index + 1 : this.loops === "all" ? 0 : -1;
    this.at = this.length;
    this.since = Date.now();
    if (next < 0) { this.change({ state: "ended", at: this.length }); return; }
    this.index = next;
    this.speaker.loaded.push(this.address);
    const sound = this.speaker.look(this.address);
    if ("seconds" in sound) {
      this.length = sound.seconds * 1000;
      this.at = 0;
      this.passed();
      this.clock();
    } else {
      this.passed();
      this.change({ state: "buffering", at: 0 });
      this.arrive();
    }
  }
}

/** A single sound: the clip */
class Player extends Machine {
  loop = false;
  readonly shouldCorrectPitch = true;
  constructor(speaker: Speaker, source: Source, every: number) { super(speaker, "playbackStatusUpdate", [source], every, "none"); }
  get paused(): boolean { return !this.playing; }
  replace(source: Source): void { this.list = [addressOf(source)].filter(Boolean); if (this.list.length) this.load(); else this.empty(); }
  /** Only forgets it. The sound goes on */
  remove(): void { this.speaker.known.delete(this); }
  protected override extra() { return { mute: this.muted, loop: this.loop, playbackState: "", timeControlStatus: this.playing ? "playing" : "paused", reasonForWaitingToPlay: null, isLive: false, currentOffsetFromLive: null, error: null }; }
  protected failure() { return "Source error"; }
}

/** The list of artist songs */
class Playlist extends Machine {
  constructor(speaker: Speaker, sources: Source[], every: number, loop: Loop) { super(speaker, "playlistStatusUpdate", sources, every, loop); }
  get currentIndex(): number { return this.index; }
  get trackCount(): number { return this.list.length; }
  get sources() { return this.list.map((uri) => ({ uri })); }
  get loop(): Loop { return this.loops; }
  set loop(mode: Loop) { this.loops = mode; this.send(); }
  next(): void { if (this.index + 1 < this.list.length) this.go(this.index + 1); else if (this.loops === "all" && this.list.length) this.go(0); }
  previous(): void { if (this.index > 0) this.go(this.index - 1); else if (this.loops === "all" && this.list.length) this.go(this.list.length - 1); }
  skipTo(index: number): void { if (index >= 0 && index < this.list.length) this.go(index); }
  add(source: Source): void { this.insert(source, this.list.length); }
  insert(source: Source, index: number): void {
    if (index < 0 || index > this.list.length) return;
    const first = !this.list.length;
    this.list.splice(index, 0, addressOf(source));
    if (!first && index <= this.index) this.index++;
    this.send();
    if (first) this.load();
  }
  remove(index: number): void {
    if (index < 0 || index >= this.list.length) return;
    this.list.splice(index, 1);
    if (!this.list.length) this.empty();
    else if (index < this.index) this.index--;
    else if (index === this.index) this.go(Math.min(index, this.list.length - 1));
    this.send();
  }
  clear(): void { this.list = []; this.empty(); }
  /** Only forgets it. The sound goes on */
  destroy(): void { this.clearLockScreenControls(); this.speaker.known.delete(this); }
  protected override extra() { return { currentIndex: this.index, trackCount: this.list.length, muted: this.muted, volume: this.volume, loop: this.loops }; }
  protected failure(code: number) { return { message: "Source error", code }; }
}
