// The real sound of the player: the playlist of expo-audio. Section 8.2 of HANDOVER-APP.md. Written after reading the source of expo-audio 58.0.12.
// What it knows about the two phones:
// Both: an event can be older than a tap. So each event only says "look", and the truth is read from the playlist itself. After an error or the end of
//   its list a playlist stays silent. So every `load` makes a new one, and the old one goes only when the new one is heard: until then the old one keeps
//   the notification, and Android would not let an app in the background put up another.
// Android: brings an error with a number, but a song that is gone (404) has the same number as other answers of a server. So we ask the address ourselves.
//   `loop` must not be read there, only set.
// iPhone: says nothing at all about a song that cannot be loaded. So somebody has to lose patience. To jump in a song that is not loaded yet can end the app.
//   A playlist that the phone has paused itself, for a call or without the headphones, it may let go on later, and our pause() does not undo that.
//   To insert a song starts the one that is on from its beginning, only to add at the end does not.
import { QUIET } from "../apple/tools.ts";
import { type AudioMetadata, type AudioPlaylist, type AudioPlaylistStatus, createAudioPlaylist, setAudioModeAsync } from "expo-audio";
import { Platform } from "react-native";
import { GONE, type Playable, type Sound, type SoundState } from "./sound.ts";

const MODE = { playsInSilentMode: true, interruptionMode: "doNotMixPersistent", shouldPlayInBackground: true } as const;
const BUTTONS = { showNextTrack: true, showPreviousTrack: true, showSeekForward: false, showSeekBackward: false };
/** So long an iPhone may load a song before we ask whether it is there at all */
const PATIENCE = 20_000;
/** And so long we wait for that answer */
const ANSWER = 8_000;
/** Android begins to load the next song before the one that is on has ended. An error in its last seconds belongs to the next one */
const LAST_SECONDS = 5;

/** Android adds the error, the types do not know it. 2005: there is no such file on the phone */
type Event = Partial<AudioPlaylistStatus> & { error?: { message?: string | null; code?: number } | null };
const NO_FILE = 2005;

const isWeb = (address: string) => /^https?:\/\//.test(address);
const source = ({ address, title }: Playable) => ({ uri: address, name: title });
/** A picture that lies inside the app has no address that the lock screen could use */
const facts = ({ title, artist, cover }: Playable): AudioMetadata => ({ title, artist, ...(/^(https?|file):\/\//.test(cover) && { artworkUrl: cover }) });

export class PhoneSound implements Sound {
  private list: Playable[] = [];
  private playlist: AudioPlaylist | null = null;
  private ends: { remove(): void }[] = [];
  /** Silent already. They go as soon as the new one is heard */
  private old: AudioPlaylist[] = [];
  private mode: "none" | "all" | "single" = "none";
  private readonly watchers = new Set<(state: SoundState) => void>();

  /** What the phone said last */
  private index = 0;
  private at = 0;
  private length = 0;
  /** play() was called, and nobody has paused it here since */
  private wants = false;
  /** It was heard since then. If it is silent now although it has loaded, a call, the headphones or the lock screen have paused it */
  private heard = false;
  private held = false;
  /** iPhone: the phone has paused this playlist itself, and may let it go on later. Only a playlist that is gone stays silent for sure */
  private marked = false;
  /** It has failed. Only `load` helps */
  private broken = false;
  /** Where it has to jump to, until it is there */
  private wish: number | null = null;
  private jumping = false;
  /** play() waits for the jump: else the beginning of the song would be heard */
  private due = false;
  private onLockScreen = false;
  private shown: Playable | undefined;
  private patience: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly os: string = Platform.OS) {}

  load(songs: Playable[], index: number, at: number): void {
    this.leave();
    const playlist = createAudioPlaylist({ sources: songs.map(source), loop: this.mode });
    Object.assign(this, { list: [...songs], playlist, index, at, length: 0, wants: false, heard: false, held: false, marked: false, broken: false, wish: at > 0 ? at : null, jumping: false, due: false, onLockScreen: false, shown: undefined });
    this.ends = [playlist.addListener("playlistStatusUpdate", (event) => this.look(event)), playlist.addListener("trackChanged", () => this.look())];
    if (index > 0) playlist.skipTo(index);
    void this.jump();
  }

  play(): void {
    this.wants = true;
    this.heard = this.held = false;
    void this.begin();
  }

  pause(): void {
    this.wants = this.due = false;
    this.playlist?.pause();
    this.lose();
    if (!this.marked || this.broken) return;
    const shown = this.onLockScreen;
    this.load(this.list, this.index, this.at);
    if (shown) this.show();
  }

  skipTo(index: number): void {
    if (this.broken) return this.load(this.list, index, 0); // the server is still being asked about the song before
    Object.assign(this, { index, at: 0, length: 0, wish: null, due: false });
    this.lose();
    this.playlist?.skipTo(index);
  }

  seek(seconds: number): void {
    this.wish = seconds;
    void this.jump();
  }

  insert(song: Playable, index: number): void {
    const { playlist, list } = this;
    const after = list.slice(index);
    list.splice(index, 0, song);
    if (!playlist) return;
    if (this.os !== "ios") return playlist.insert(source(song), index);
    for (let i = list.length - 2; i >= index; i--) playlist.remove(i);
    for (const each of [song, ...after]) playlist.add(source(each));
  }

  remove(index: number): void {
    this.list.splice(index, 1);
    this.playlist?.remove(index);
  }

  repeat(mode: "none" | "all" | "single"): void {
    this.mode = mode;
    if (this.playlist) this.playlist.loop = mode;
  }

  watch(tell: (state: SoundState) => void): () => void {
    this.watchers.add(tell);
    return () => { this.watchers.delete(tell); };
  }

  close(): void {
    this.leave();
    this.sweep();
    this.list = [];
  }

  private async begin(): Promise<void> {
    const { playlist } = this;
    if (!playlist || this.broken) return;
    // A clip may have changed it since. If the phone refuses, the song may still play
    await setAudioModeAsync(MODE).catch(() => {});
    if (playlist !== this.playlist || !this.wants || this.broken) return;
    if (this.wish !== null) return void (this.due = true);
    this.due = false;
    if (!this.onLockScreen) this.show();
    playlist.play();
    this.look();
  }

  /** Without it, Android ends sound in the background after some minutes */
  private show(): void {
    const { playlist } = this;
    const song = playlist && this.list[playlist.currentIndex];
    if (!song) return;
    playlist.setActiveForLockScreen(true, facts(song), BUTTONS);
    this.onLockScreen = true;
    this.shown = song;
  }

  private async jump(): Promise<void> {
    const { playlist, wish } = this;
    if (!playlist || wish === null || this.jumping || (this.os === "ios" && !playlist.isLoaded)) return;
    this.jumping = true;
    await playlist.seekTo(wish).catch(() => {});
    if (playlist !== this.playlist) return;
    this.jumping = false;
    if (this.wish !== null && this.wish !== wish) return this.jump(); // a finger that still moves on the bar
    this.wish = null;
    if (this.due) return this.begin();
    this.look();
  }

  /** Something has happened */
  private look(event: Event = {}): void {
    const { playlist } = this;
    if (!playlist || this.broken) return;
    if (event.error) return void this.fail(event.error.code);
    const status = playlist.currentStatus;
    const index = status.currentIndex;
    if (index !== this.index) {
      this.wish = null; // it was meant for the song before
      this.lose();
      if (this.due) void this.begin();
    }
    const stuck = !status.isLoaded || status.isBuffering;
    const heard = status.playing && !stuck;
    // By the second look the new one has taken over the notification
    if (heard && this.heard && status.currentTime - this.at > 0.3) this.sweep();
    if (heard && this.held) {
      // Started by the lock screen, a headset or the end of a call, past `begin`. A clip may have changed the audio mode since
      this.wants = true;
      void setAudioModeAsync(MODE).catch(() => {});
    }
    this.held = !heard && (this.held || (this.heard && !stuck));
    this.heard ||= heard;
    if (this.os === "ios" && this.held && this.wants) this.marked = true;
    const waiting = this.wants && !this.held && stuck;
    this.index = index;
    this.at = this.wish ?? (Number.isFinite(status.currentTime) ? Math.max(0, status.currentTime) : 0);
    this.length = Number.isFinite(status.duration) ? Math.max(0, status.duration) : 0;
    const song = this.list[index];
    if (this.onLockScreen && song && song !== this.shown) {
      playlist.updateLockScreenMetadata(facts(song));
      this.shown = song;
    }
    void this.jump();
    if (this.os === "ios" && waiting && !status.isLoaded) this.patience ??= setTimeout(() => void this.fail(), PATIENCE);
    else this.lose();
    const ended = event.didJustFinish === true && event.currentIndex === index;
    if (ended) this.wants = false;
    this.tell({ index, playing: !ended && (heard || waiting), waiting: !ended && waiting, at: this.at, length: this.length, ended, error: "" });
  }

  /** The song cannot be played. Is it gone, or is it something else, such as no connection? */
  private async fail(code?: number): Promise<void> {
    const { playlist, at, length } = this;
    this.lose();
    this.wants = this.due = false;
    this.broken = true;
    playlist?.pause();
    const next = this.index + 1 < this.list.length ? this.index + 1 : this.mode === "all" ? 0 : this.index;
    const isNext = this.mode !== "single" && next !== this.index && length > 0 && at > length - LAST_SECONDS;
    const index = isNext ? next : this.index;
    const gone = await this.isGone(this.list[index]?.address ?? "", code);
    if (playlist !== this.playlist) return;
    this.tell({ index, playing: false, waiting: false, at: isNext ? 0 : at, length: isNext ? 0 : length, ended: false, error: gone ? GONE : `error ${code ?? 0}` });
  }

  private async isGone(address: string, code?: number): Promise<boolean> {
    if (!isWeb(address)) return code === NO_FILE;
    let late: ReturnType<typeof setTimeout> | undefined;
    const nothing = new Promise<null>((done) => { late = setTimeout(() => done(null), ANSWER); });
    const reply = await Promise.race([fetch(address, { method: "HEAD", ...QUIET }).catch(() => null), nothing]);
    clearTimeout(late);
    return reply?.status === 404 || reply?.status === 410;
  }

  private tell(state: SoundState): void { for (const tell of [...this.watchers]) tell(state); }

  /** No longer impatient */
  private lose(): void {
    clearTimeout(this.patience);
    this.patience = undefined;
  }

  /** Nothing more is heard from the playlist, and nothing about it */
  private leave(): void {
    this.lose();
    for (const end of this.ends.splice(0)) end.remove();
    if (!this.playlist) return;
    this.playlist.pause();
    this.old.push(this.playlist);
    this.playlist = null;
    if (this.marked) this.sweep();
  }

  private sweep(): void {
    for (const playlist of this.old.splice(0)) {
      playlist.destroy();
      playlist.release();
    }
  }
}
