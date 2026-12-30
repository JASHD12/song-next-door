// For tests of pages: every part of contracts.ts in memory, with nine made-up songs. No network, no sound.
//   const { app, at } = await show(<SearchPage />, "/search");       draws the page at its address. at() tells which page is open after a tap
//   app.switches.clips = true; app.switches.tell();                  every part can be changed by hand. tell() inside act() draws again
//   const app = await pretendApp({ store }); await show(page, "/", app);   with a part of your own, or with changes before the page is drawn
import { screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Stack } from "expo-router";
import type { ReactElement } from "react";
import { AppProvider } from "../app-context.tsx";
import type { App, Artists, ArtistSong, Clips, Dealt, Found, From, Kept, Key, Player, Playing, Playlist, Setting, Songs, Store, Switches, Visit, Vote, Votes, Watched } from "../contracts.ts";
import { useHere } from "../go.ts";
import { type Card, type ChartSong, choose, deal, factsOf, fold, fromClues, type Library, type Memory, NOTHING, openLibrary, skip, type Track } from "../shared.ts";
import { FILE } from "./small.ts";

export { FILE, ROW } from "./small.ts";

/** Three made-up artist songs. To have them in the app: app.artists.songs = ARTIST_SONGS; app.player.on = true; */
export const ARTIST_SONGS: ArtistSong[] = [["test000001", "Own Song", "Farah"], ["test000002", "Night Song", "Farah"], ["test000003", "Morning Song", "Gopal"]].map(([id = "", title = "", artist = ""], i) => (
  { id, title, artists: [artist], language: "hi", year: 2026, seconds: 180 + i, explicit: false, high: `${id}-high.m4a`, low: `${id}-low.m4a`, cover: "", proof: "P0001" }
));

/** A new song of Apple's chart: addChart(app.songs.lib, [CHART_SONG]) */
export const CHART_SONG: ChartSong = { id: 2001, title: "Chart Song", credit: "Asha", album: "Chart Song - Single", year: 2026, genre: "Bollywood", explicit: false };

class Told implements Watched {
  private readonly watchers = new Set<() => void>();
  watch(tell: () => void): () => void {
    this.watchers.add(tell);
    return () => { this.watchers.delete(tell); };
  }
  /** Tells everybody who watches that something has changed */
  tell(): void { for (const tell of [...this.watchers]) tell(); }
}

const last = <T extends { key: Key }>(songs: T[], song: T): T[] => [song, ...songs.filter((other) => other.key !== song.key)];
const without = <T extends { key: Key }>(songs: T[], key: Key): T[] => songs.filter((other) => other.key !== key);

/** The library of the listener. The lists can be filled by hand, newest first */
export class PretendStore extends Told implements Store {
  settings = new Map<Setting, string>();
  liked: Kept[] = [];
  skipped: Kept[] = [];
  opened: Kept[] = [];
  lists: { playlist: Playlist; songs: Kept[] }[] = [];
  trouble: Store["trouble"];

  isLiked(key: Key) { return this.liked.some((song) => song.key === key); }
  setting(name: Setting) { return this.settings.get(name); }
  async set(name: Setting, value: string | null) {
    if (value === null) this.settings.delete(name);
    else this.settings.set(name, value);
    if (name !== "player") this.tell(); // like the real one
  }
  async find(key: Key) { return [...this.liked, ...this.opened, ...this.skipped, ...this.lists.flatMap((list) => list.songs)].find((song) => song.key === key) ?? null; }
  async like(song: Kept) { this.liked = last(this.liked, song); this.tell(); }
  async unlike(key: Key) { this.liked = without(this.liked, key); this.tell(); }
  async likes() { return this.liked; }
  async skip(song: Kept) { this.skipped = last(this.skipped, song); this.tell(); }
  async skips() { return this.skipped.map((song) => song.key); }
  async heard(song: Kept) { this.opened = last(this.opened, song); this.tell(); }
  async history() { return this.opened; }
  async clearHistory() { this.opened = []; this.tell(); }

  async playlists() { return this.lists.map(({ playlist, songs }) => ({ ...playlist, count: songs.length })); }
  async playlist(id: number) {
    const list = this.lists.find(({ playlist }) => playlist.id === id);
    return list ? { playlist: { ...list.playlist, count: list.songs.length }, songs: list.songs } : null;
  }
  async makePlaylist(name: string, songs: Kept[] = []) {
    const id = Math.max(0, ...this.lists.map(({ playlist }) => playlist.id)) + 1;
    this.lists = [{ playlist: { id, name, made: id, count: 0 }, songs: [] }, ...this.lists];
    try {
      for (const song of songs) await this.addTo(id, song);
    } catch (e) {
      await this.deletePlaylist(id);
      throw e;
    }
    this.tell();
    return id;
  }
  async renamePlaylist(id: number, name: string) { this.change(id, (list) => ({ ...list, playlist: { ...list.playlist, name } })); }
  async deletePlaylist(id: number) { this.lists = this.lists.filter(({ playlist }) => playlist.id !== id); this.tell(); }
  async addTo(id: number, song: Kept) { this.change(id, (list) => (list.songs.some(({ key }) => key === song.key) ? list : { ...list, songs: [...list.songs, song] })); }
  async takeOut(id: number, key: Key) { this.change(id, (list) => ({ ...list, songs: without(list.songs, key) })); }
  async move(id: number, key: Key, place: number) {
    this.change(id, (list) => {
      const song = list.songs.find((other) => other.key === key);
      return song ? { ...list, songs: without(list.songs, key).toSpliced(place, 0, song) } : list;
    });
  }
  private change(id: number, to: (list: { playlist: Playlist; songs: Kept[] }) => { playlist: Playlist; songs: Kept[] }) {
    this.lists = this.lists.map((list) => (list.playlist.id === id ? to(list) : list));
    this.tell();
  }

  async renumber() {}
  async save() { return JSON.stringify({ app: "song-next-door", format: 1, likes: this.liked }); }
  async restore(text: string) {
    try {
      const { app, likes } = JSON.parse(text) as { app: string; likes: Kept[] };
      if (app !== "song-next-door") return false;
      this.liked = [...this.liked, ...likes.filter((song) => !this.isLiked(song.key))];
      this.tell();
      return true;
    } catch {
      return false;
    }
  }
}

/** The songs are open from the start. For "Loading songs…": const lib = app.songs.lib; app.songs.lib = null; and later put it back and tell() */
export class PretendSongs extends Told implements Songs {
  readonly version = FILE.version;
  /** Rows that have a stand-in list */
  standIns = new Set<number>();
  constructor(public lib: Library | null) { super(); }

  async open() {}
  async next(rows: number[]) { for (const row of rows) if (this.lib && !this.lib.shop.next.has(row)) this.lib.shop.next.set(row, fromClues(this.lib.shop, this.lib.shop.song(row))); }
  standIn(row: number) { return this.standIns.has(row); }
  find(text: string): Found {
    const { lib } = this;
    const typed = fold(text);
    if (!lib || !typed) return { songs: [], films: [], singers: [] };
    const begins = (name: string) => name.split(" ").some((_, i, words) => fold(words.slice(i).join(" ")).startsWith(typed));
    return {
      songs: lib.index.find(text),
      films: lib.places.films.flatMap((name, film) => (begins(name) ? [{ name, of: lib.shop.songs.find((song) => song.film === film)?.id ?? 0 }] : [])).slice(0, 3),
      singers: lib.places.singers.filter(begins).slice(0, 3),
    };
  }
  rowOf(key: Key) { return key.startsWith("a:") ? this.lib?.shop.rowOf.get(Number(key.slice(2))) : undefined; }
  keyOf(row: number): Key { return `a:${this.there().shop.song(row).id}`; }
  kept(row: number): Kept {
    const lib = this.there();
    const { title, singers, film } = factsOf(lib, row);
    const { year, language } = lib.shop.song(row);
    return { key: this.keyOf(row), title, singers, film, year, language };
  }
  async wait(id: number, _charts?: string[]): Promise<number | undefined> { return this.rowOf(`a:${id}`); }
  private there(): Library {
    if (!this.lib) throw new Error("the songs are not open yet");
    return this.lib;
  }
}

/** The five cards come from the real ranking, always in the same order */
export class PretendVisit extends Told implements Visit {
  memory: Memory = NOTHING;
  sid = "pretend-sid";
  /** Every opened(row, from), in order */
  ways: [row: number, from: From][] = [];
  taps = 0;
  constructor(private readonly songs: Songs, private readonly store: Store) { super(); }

  get rows() { return this.memory.visit; }
  opened(row: number, from: From) {
    this.ways.push([row, from]);
    this.memory = choose(this.memory, row);
    void this.store.heard(this.songs.kept(row));
    this.tell();
  }
  liked(row: number) { this.memory = choose(this.memory, row); void this.store.like(this.songs.kept(row)); this.tell(); }
  skipped(row: number) { this.memory = skip(this.memory, row); void this.store.skip(this.songs.kept(row)); this.tell(); }
  async deal(): Promise<Dealt> {
    const dealt = await this.cards();
    if (dealt) this.memory = dealt.memory;
    return { cards: dealt?.cards ?? [], real: !this.rows.slice(-5).some((row) => this.songs.standIn(row)) };
  }
  async home(): Promise<Card[]> { return (await this.cards())?.cards ?? []; }
  tap() { this.taps++; }
  forget() { this.memory = NOTHING; this.tell(); }
  private async cards() {
    await this.songs.next(this.rows.slice(-5));
    return this.songs.lib && deal(this.songs.lib.shop, this.memory, () => 0);
  }
}

/** Clips are off, as in a new app. app.switches.clips = true switches them on */
export class PretendSwitches extends Told implements Switches {
  clips = false;
  old = false;
  asked = 0;
  async ask() { this.asked++; }
}

/** Knows every song, but only after want(), and only while clips are switched on */
export class PretendClips extends Told implements Clips {
  playing = 0;
  waiting = false;
  /** Every want(ids), in order */
  wanted: number[][] = [];
  /** What the page in sight wants. [] once it has lost sight */
  inSight: number[] = [];
  constructor(private readonly switches: Switches) { super(); }

  track(id: number): Track | undefined {
    if (!this.switches.clips || !this.wanted.flat().includes(id)) return undefined;
    return { link: `https://music.apple.com/in/song/${id}`, cover: `https://is1-ssl.mzstatic.com/${id}/100x100bb.jpg`, clip: `https://audio-ssl.itunes.apple.com/${id}.m4a` };
  }
  answered(id: number) { return this.wanted.flat().includes(id); }
  want(ids: number[]) {
    this.wanted.push(ids);
    this.inSight = ids;
    this.tell();
    return () => { if (this.inSight === ids) this.inSight = []; };
  }
  start(id: number) { this.playing = id; this.tell(); }
  stop() { this.playing = 0; this.tell(); }
}

/** Every vote that a page has handed over */
export class PretendVotes implements Votes {
  sent: Vote[] = [];
  send(vote: Vote) { this.sent.push(vote); }
}

/** Empty, as in a new app. See ARTIST_SONGS */
export class PretendArtists extends Told implements Artists {
  songs: ArtistSong[] = [];
  /** With songs, it was read in any case */
  private empty = false;
  get read() { return this.empty || this.songs.length > 0; }
  set read(read: boolean) { this.empty = read; }
  async open() {}
  find(text: string) { return this.songs.filter((song) => fold(text) && [song.title, ...song.artists].some((name) => fold(name).startsWith(fold(text)))); }
  of(key: Key) { return this.songs.find((song) => `o:${song.id}` === key); }
  kept(song: ArtistSong): Kept { return { key: `o:${song.id}`, title: song.title, singers: song.artists, film: "", year: song.year, language: song.language }; }
  cover(song: ArtistSong) { return song.cover && `https://songs.example/${song.cover}`; }
  sound(song: ArtistSong, small: boolean) { return `https://songs.example/${small ? song.low : song.high}`; }
}

/** Off, as in a new app. app.player.on = true switches it on. It has no sound, and its time stands still */
export class PretendPlayer extends Told implements Player {
  on = false;
  now: Playing | null = null;
  queue: ArtistSong[] = [];
  shuffled = false;
  repeat: "none" | "all" | "single" = "none";
  sleep: number | "song" | null = null;
  constructor(private readonly artists: Artists) { super(); }

  play(list: Key[], first?: Key) {
    const songs = list.flatMap((key) => this.artists.of(key) ?? []);
    this.start(songs.slice(Math.max(0, songs.findIndex((song) => `o:${song.id}` === first))));
  }
  toggle() { this.change({ playing: !this.now?.playing }); }
  pause() { this.change({ playing: false }); }
  next() { this.start(this.queue); }
  previous() { this.change({ at: 0 }); }
  jump(place: number) { if (this.queue[place]) this.start(this.queue.slice(place)); }
  seek(seconds: number) { this.change({ at: seconds }); }
  retry() { this.change({ error: "", playing: true }); }
  playNext(key: Key) { const song = this.artists.of(key); if (song) this.queue = [song, ...this.queue]; this.tell(); }
  addToQueue(key: Key) { const song = this.artists.of(key); if (song) this.queue = [...this.queue, song]; this.tell(); }
  takeOut(place: number) { this.queue = this.queue.toSpliced(place, 1); this.tell(); }
  move(from: number, to: number) { const song = this.queue[from]; if (song) this.queue = this.queue.toSpliced(from, 1).toSpliced(to, 0, song); this.tell(); }
  shuffle(on: boolean) { this.shuffled = on; this.tell(); }
  setRepeat(mode: "none" | "all" | "single") { this.repeat = mode; this.tell(); }
  setSleep(after: number | "song" | null) { this.sleep = after; this.tell(); }

  private start([song, ...others]: ArtistSong[]) {
    if (song) {
      this.now = { key: `o:${song.id}`, title: song.title, artist: song.artists.join(", "), cover: this.artists.cover(song), playing: true, waiting: false, at: 0, length: song.seconds, error: "" };
      this.queue = others;
    } else this.change({ playing: false });
    this.tell();
  }
  private change(to: Partial<Playing>) { if (this.now) this.now = { ...this.now, ...to }; this.tell(); }
}

export interface PretendApp extends App {
  store: PretendStore;
  songs: PretendSongs;
  visit: PretendVisit;
  switches: PretendSwitches;
  clips: PretendClips;
  votes: PretendVotes;
  artists: PretendArtists;
  player: PretendPlayer;
  /** Every song that was shared */
  shared: Kept[];
}

export async function pretendApp(changes: Partial<App> = {}): Promise<PretendApp> {
  const store = changes.store ?? new PretendStore();
  const songs = changes.songs ?? new PretendSongs(await openLibrary(structuredClone(FILE)));
  const switches = changes.switches ?? new PretendSwitches();
  const artists = changes.artists ?? new PretendArtists();
  const shared: Kept[] = [];
  const made = {
    store, songs, switches, artists, shared, visit: new PretendVisit(songs, store), clips: new PretendClips(switches), votes: new PretendVotes(), player: new PretendPlayer(artists),
    site: "https://site.example", share: (song: Kept) => { shared.push(song); },
  };
  return { ...made, ...changes } as PretendApp; // a part that a test brings along is of its own kind, and the test knows which
}

const PAGES = ["index", "search", "library", "liked", "history", "settings", "about", "app-privacy", "licences", "playlist/[id]", "song/[id]", "artist-song/[id]", "list", "mix", "numbers", "player", "welcome"];
const Empty = () => null;

/**
 * Draws a page, or any other component, inside the app and at an address of its own. Pages that it leads to are empty, but
 * its own page works: a song that opens another song shows that one. Timers stand still, as with every renderRouter:
 * await findBy… lets them run, or jest.advanceTimersByTime(80) inside act().
 */
export async function show(page: ReactElement, address = "/", app?: PretendApp) {
  const there = app ?? (await pretendApp());
  const path = address.replace(/^\/|\?.*$/g, "") || "index";
  const mine = PAGES.find((name) => new RegExp(`^${name.replace("[id]", "[^/]+")}$`).test(path));
  if (!mine) throw new Error(`no page has the address ${address}`);
  const Layout = () => {
    useHere(); // as in the app's own outermost layout, so that go.ts knows which page is open
    return <AppProvider app={there}><Stack screenOptions={{ headerShown: false }} /></AppProvider>;
  };
  const screen = await renderRouter({ _layout: Layout, ...Object.fromEntries(PAGES.map((name) => [name, name === mine ? () => page : Empty])) }, { initialUrl: address });
  return { app: there, /** The address of the page that is open, such as /song/1002?from=card */ at: () => screen.getPathnameWithParams() };
}

/** Where every picture on the screen comes from: "patterns" for the app's own on the tiles, otherwise its whole source. Nothing from outside hides behind a name */
export const pictures = (): string[] =>
  screen.container.queryAll(({ type }) => /image/i.test(type)).map(({ props }) => {
    const source = JSON.stringify(props["source"]);
    return /^\{"testUri":"[./]*assets\/patterns\/[\w-]+\.webp"\}$/.test(source) ? "patterns" : source;
  });
