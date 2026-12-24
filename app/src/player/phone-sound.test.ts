// The real sound, on a pretend expo-audio that behaves as its source says: section 8.2 of HANDOVER-APP.md, and the head of phone-sound.ts.
// What only a real phone can show (tests 42 and 43) is not here.
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { Artists, ArtistSong, Clips, Key, Store } from "../contracts.ts";
import { PhoneSound } from "./phone-sound.ts";
import { PhonePlayer } from "./player.ts";
import type { Playable, SoundState } from "./sound.ts";

type Item = { uri: string; name: string; loaded: boolean };
type Tell = (event: object) => void;

/** One playlist of expo-audio. Everything that is asked of it stands in `did` */
class MockPlaylist {
  static readonly all: MockPlaylist[] = [];
  static os = "android";
  did: string[] = [];
  items: Item[];
  currentIndex = 0;
  currentTime = 0;
  playing = false;
  buffering = false;
  private readonly tells: Record<string, Tell | undefined> = {};
  constructor({ sources, loop }: { sources: Omit<Item, "loaded">[]; loop: string }) {
    this.items = sources.map((source) => ({ ...source, loaded: false }));
    this.did.push(`loop ${loop}`);
    MockPlaylist.all.push(this);
  }
  get item() { return this.items[this.currentIndex]; }
  get isLoaded() { return this.item?.loaded ?? false; }
  get currentStatus() {
    const { currentIndex, currentTime, isLoaded, playing } = this;
    return { currentIndex, currentTime, isLoaded, playing: playing && isLoaded && !this.buffering, isBuffering: !isLoaded || this.buffering, duration: isLoaded ? 180 : 0, didJustFinish: false };
  }
  set loop(mode: string) { this.did.push(`loop ${mode}`); }
  get loop(): string { throw new Error("must not be read on Android"); }
  addListener(name: string, tell: Tell) { this.tells[name] = tell; return { remove: () => { this.tells[name] = undefined; } }; }
  play() { this.playing = true; this.did.push(`play ${this.item?.name}`); }
  pause() { this.playing = false; this.did.push("pause"); }
  skipTo(index: number) { this.currentIndex = index; this.currentTime = 0; this.did.push(`skip ${index}`); }
  async seekTo(seconds: number) {
    if (MockPlaylist.os === "ios" && !this.isLoaded) throw new Error("an iPhone would end the app here");
    this.did.push(`seek ${seconds}`);
    await Promise.resolve();
    this.currentTime = seconds;
  }
  add(source: Item) { this.items.push({ ...source, loaded: false }); }
  insert(source: Item, index: number) {
    this.items.splice(index, 0, { ...source, loaded: false });
    if (index <= this.currentIndex) this.currentIndex++;
    if (MockPlaylist.os === "ios") this.currentTime = 0; // it starts the song again
  }
  remove(index: number) {
    this.items.splice(index, 1);
    if (index <= this.currentIndex && MockPlaylist.os === "ios") this.currentTime = 0;
    if (index < this.currentIndex) this.currentIndex--;
  }
  setActiveForLockScreen(on: boolean, facts: object, buttons: object) { this.did.push(`lock ${on} ${JSON.stringify(facts)} ${Object.values(buttons).join()}`); }
  updateLockScreenMetadata(facts: object) { this.did.push(`lock ${JSON.stringify(facts)}`); }
  destroy() { this.did.push("destroy"); }
  release() { this.did.push("release"); }

  // What a test makes happen
  event(more: object = {}) { this.tells["playlistStatusUpdate"]?.({ ...this.currentStatus, ...more }); }
  loads() { if (this.item) this.item.loaded = true; this.event(); }
  runs(seconds: number) { this.currentTime += seconds; this.event(); }
  nextSong() { this.currentIndex++; this.currentTime = 0; this.tells["trackChanged"]?.({ previousIndex: this.currentIndex - 1, currentIndex: this.currentIndex }); }
}

const mockAsked = jest.fn<(mode: object) => Promise<void>>();
jest.mock("expo-audio", () => ({
  createAudioPlaylist: (options: ConstructorParameters<typeof MockPlaylist>[0]) => new MockPlaylist(options),
  setAudioModeAsync: (mode: object) => mockAsked(mode),
}));

const song = (title: string, cover = ""): Playable => ({ key: `o:${title}`, title, artist: "Farah", cover, address: `https://songs.example/${title}.m4a` });
const SONGS = [song("One"), song("Two", "https://songs.example/two.jpg"), song("Three", "assets_house"), song("Four")];
const server = jest.fn<(address: string, options: object) => Promise<{ status: number }>>();
/** Lets everything that waits for a promise go on */
const rest = async () => { for (let i = 0; i < 20; i++) await Promise.resolve(); };
const list = () => MockPlaylist.all.at(-1) as MockPlaylist;

let sound: PhoneSound;
let said: SoundState[];
const last = () => said.at(-1);
function on(os: "android" | "ios") {
  MockPlaylist.os = os;
  sound = new PhoneSound(os);
  said = [];
  sound.watch((state) => said.push(state));
}
/** Song Two plays, one second long */
async function plays(os: "android" | "ios") {
  on(os);
  sound.load([...SONGS], 1, 0);
  sound.play();
  await rest();
  list().loads();
  list().runs(1);
}

beforeEach(() => {
  jest.useFakeTimers();
  MockPlaylist.all.length = 0;
  mockAsked.mockReset().mockResolvedValue(undefined);
  server.mockReset().mockResolvedValue({ status: 200 });
  globalThis.fetch = server as unknown as typeof fetch;
});
afterEach(() => { jest.useRealTimers(); });

for (const os of ["android", "ios"] as const) describe(os, () => {
  it("sets the audio mode before each play, and fills the lock screen with the first one", async () => {
    await plays(os);
    expect(mockAsked).toHaveBeenCalledWith({ playsInSilentMode: true, interruptionMode: "doNotMixPersistent", shouldPlayInBackground: true });
    expect(list().did).toEqual(["loop none", "skip 1", 'lock true {"title":"Two","artist":"Farah","artworkUrl":"https://songs.example/two.jpg"} true,true,false,false', "play Two"]);
    expect(list().items[1]).toMatchObject({ uri: "https://songs.example/Two.m4a", name: "Two" });
    sound.pause();
    sound.play();
    await rest();
    expect(mockAsked).toHaveBeenCalledTimes(2);
    expect(list().did.slice(4)).toEqual(["pause", "play Two"]);
  });

  it("says that it waits until something is heard, and how far it is", async () => {
    on(os);
    sound.load([...SONGS], 1, 0);
    sound.play();
    await rest();
    expect(last()).toEqual({ index: 1, playing: true, waiting: true, at: 0, length: 0, ended: false, error: "" });
    list().loads();
    list().runs(2);
    expect(last()).toEqual({ index: 1, playing: true, waiting: false, at: 2, length: 180, ended: false, error: "" });
    list().buffering = true;
    list().event();
    expect(last()).toMatchObject({ playing: true, waiting: true });
  });

  it("a pause during the audio mode counts", async () => {
    on(os);
    sound.load([...SONGS], 0, 0);
    sound.play();
    sound.pause();
    await rest();
    expect(list().did).toEqual(["loop none", "pause"]);
  });

  it("goes on when the phone does not allow the audio mode", async () => {
    mockAsked.mockRejectedValue(new Error("not now"));
    await plays(os);
    expect(last()).toMatchObject({ playing: true, waiting: false });
  });

  it("a call, headphones or the lock screen pause it, and the next song does not look as if it loaded", async () => {
    await plays(os);
    list().playing = false;
    list().event();
    expect(last()).toMatchObject({ playing: false, waiting: false });
    list().nextSong();
    expect(last()).toMatchObject({ index: 2, playing: false, waiting: false });
    list().playing = true;
    list().loads();
    expect(last()).toMatchObject({ index: 2, playing: true, waiting: false });
  });

  it("the next song, by the phone itself, gets its own words on the lock screen, once. A picture inside the app is left out", async () => {
    await plays(os);
    const { length } = list().did;
    list().nextSong();
    list().loads();
    list().runs(1);
    expect(last()).toMatchObject({ index: 2, at: 1 });
    expect(list().did.slice(length)).toEqual(['lock {"title":"Three","artist":"Farah"}']);
  });

  it("an event that is older than a tap misleads nobody", async () => {
    await plays(os);
    sound.skipTo(2);
    list().event({ currentIndex: 1, currentTime: 90, didJustFinish: true });
    expect(last()).toMatchObject({ index: 2, at: 0, ended: false });
  });

  it("the end of the list is told once", async () => {
    await plays(os);
    sound.skipTo(3);
    list().loads();
    list().playing = false;
    list().event({ didJustFinish: true, playing: false });
    list().event();
    expect(said.slice(-2).map((state) => [state.index, state.playing, state.ended])).toEqual([[3, false, true], [3, false, false]]);
  });

  it("songs put in and taken out after the one that is on do not cut it off", async () => {
    await plays(os);
    sound.insert(song("New"), 2);
    sound.remove(3);
    sound.insert(song("Last"), 4);
    expect(list().items.map((item) => item.name)).toEqual(["One", "Two", "New", "Four", "Last"]);
    expect([list().currentTime, list().currentIndex]).toEqual([1, 1]);
    list().nextSong();
    expect(list().did.at(-1)).toBe('lock {"title":"New","artist":"Farah"}');
  });

  it("repeat is set, and never read", async () => {
    await plays(os);
    sound.repeat("all");
    sound.load([...SONGS], 0, 0);
    expect(MockPlaylist.all.map((each) => each.did.filter((did) => did.startsWith("loop")))).toEqual([["loop none", "loop all"], ["loop all"]]);
  });

  it("a finger on the bar: the place is the one that was asked for, and only the last one counts", async () => {
    await plays(os);
    sound.seek(50);
    sound.seek(60);
    sound.seek(70);
    list().event();
    expect(last()?.at).toBe(70);
    await rest();
    expect([list().currentTime, last()?.at, list().did.slice(-2)]).toEqual([70, 70, ["seek 50", "seek 70"]]);
  });

  it("a new list is a new playlist. The old one is silent at once, and gone when the new one is heard", async () => {
    await plays(os);
    const old = list();
    sound.load([song("Five")], 0, 0);
    sound.play();
    await rest();
    expect(old.did.at(-1)).toBe("pause");
    const { length } = said;
    old.event();
    expect(said.length).toBe(length);
    list().loads();
    list().runs(0.5);
    expect(old.did.slice(-2)).toEqual(["destroy", "release"]);
    expect(list().did).toContain("play Five");
  });

  it("sets the audio mode again when the lock screen starts it after a pause: a clip may have changed it", async () => {
    await plays(os);
    sound.pause();
    list().event();
    mockAsked.mockClear();
    list().playing = true;
    list().event();
    list().runs(1);
    expect(mockAsked.mock.calls).toEqual([[{ playsInSilentMode: true, interruptionMode: "doNotMixPersistent", shouldPlayInBackground: true }]]);
    expect(last()).toMatchObject({ playing: true, waiting: false });
  });

  it("close lets go of everything", async () => {
    await plays(os);
    sound.close();
    expect(list().did.slice(-3)).toEqual(["pause", "destroy", "release"]);
    sound.play();
    await rest();
    expect(MockPlaylist.all.length).toBe(1);
  });
});

it("Android jumps to the old place at once, and an iPhone only when the song has loaded. Neither plays before it is there", async () => {
  on("android");
  sound.load([...SONGS], 1, 42);
  sound.play();
  expect(last()).toBeUndefined();
  await rest();
  expect(list().did.filter((did) => /seek|play/.test(did))).toEqual(["seek 42", "play Two"]);

  on("ios");
  sound.load([...SONGS], 1, 42);
  sound.play();
  await rest();
  list().event();
  expect(list().did.filter((did) => /seek|play/.test(did))).toEqual([]);
  expect(last()).toMatchObject({ playing: true, waiting: true, at: 42 });
  list().loads();
  await rest();
  expect(list().did.filter((did) => /seek|play/.test(did))).toEqual(["seek 42", "play Two"]);
  expect(last()).toMatchObject({ playing: true, waiting: false, at: 42 });
});

it("a jump that still waits is forgotten when the lock screen goes on to the next song", async () => {
  on("ios");
  sound.load([...SONGS], 1, 42);
  sound.play();
  await rest();
  list().nextSong();
  await rest();
  list().loads();
  await rest();
  expect(list().did.filter((did) => /seek|play/.test(did))).toEqual(["play Three"]);
  expect(last()).toMatchObject({ index: 2, playing: true, at: 0 });
});

describe("a song that cannot be played, on Android", () => {
  const fail = async (code: number) => { list().playing = false; list().event({ error: { message: "Source error", code } }); await rest(); return last()?.error; };

  it("is gone if the server says so, otherwise it has failed. Then only a new list helps", async () => {
    for (const [status, error] of [[404, "gone"], [410, "gone"], [500, "error 2004"], [200, "error 2004"]] as const) {
      await plays("android");
      server.mockResolvedValue({ status });
      expect(await fail(2004)).toBe(error);
      expect(server).toHaveBeenLastCalledWith("https://songs.example/Two.m4a", { method: "HEAD", credentials: "omit", headers: { "cache-control": "no-store" } });
      expect(last()).toMatchObject({ index: 1, playing: false, waiting: false, at: 1 });
      const { length } = said;
      list().event();
      sound.play();
      await rest();
      expect([said.length, list().did.at(-1)]).toEqual([length, "pause"]);
    }
  });

  it("has failed without a connection, or without an answer in time", async () => {
    await plays("android");
    server.mockRejectedValue(new Error("offline"));
    expect(await fail(2001)).toBe("error 2001");
    await plays("android");
    server.mockReturnValue(new Promise(() => {}));
    expect(await fail(2004)).toBe("");
    jest.advanceTimersByTime(8_000);
    await rest();
    expect(last()?.error).toBe("error 2004");
  });

  it("in the last seconds of a song it is the next one that cannot be loaded", async () => {
    await plays("android");
    list().runs(177);
    server.mockResolvedValue({ status: 404 });
    expect(await fail(2004)).toBe("gone");
    expect(server).toHaveBeenLastCalledWith("https://songs.example/Three.m4a", { method: "HEAD", credentials: "omit", headers: { "cache-control": "no-store" } });
    expect(last()).toMatchObject({ index: 2, at: 0 });
  });

  it("a file inside the app is not looked for in the web", async () => {
    on("android");
    sound.load([{ ...song("One"), address: "assets_one" }], 0, 0);
    expect(await fail(2005)).toBe("gone");
    expect(server).not.toHaveBeenCalled();
  });

  it("a jump to another song while the server is asked makes a new list, and that one plays", async () => {
    await plays("android");
    server.mockReturnValue(new Promise(() => {}));
    await fail(2001);
    sound.insert(song("New"), 2);
    sound.skipTo(2);
    sound.play();
    await rest();
    expect([MockPlaylist.all.length, list().did.at(-1)]).toEqual([2, "play New"]);
    jest.advanceTimersByTime(8_000);
    await rest();
    list().loads();
    expect(last()).toMatchObject({ index: 2, playing: true, waiting: false, error: "" });
  });

  it("nothing is said about a song that was left in the meantime", async () => {
    await plays("android");
    list().event({ error: { message: null, code: 2004 } });
    const { length } = said;
    sound.load([song("Five")], 0, 0);
    await rest();
    expect(said.length).toBe(length);
  });
});

describe("a song that cannot be played, on an iPhone, which says nothing", () => {
  it("is looked for after twenty seconds", async () => {
    for (const [status, error] of [[404, "gone"], [200, "error 0"]] as const) {
      on("ios");
      server.mockResolvedValue({ status });
      sound.load([...SONGS], 1, 0);
      sound.play();
      await rest();
      jest.advanceTimersByTime(19_000);
      await rest();
      expect(server).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1_000);
      await rest();
      expect(last()).toMatchObject({ index: 1, playing: false, error });
      server.mockClear();
    }
  });

  it("not after a pause, and not once it has loaded", async () => {
    await plays("ios");
    sound.skipTo(2);
    sound.play();
    await rest();
    sound.pause();
    jest.advanceTimersByTime(30_000);
    sound.play();
    await rest();
    list().loads();
    jest.advanceTimersByTime(30_000);
    await rest();
    expect([server.mock.calls.length, last()?.error]).toEqual([0, ""]);
  });
});

describe("an iPhone remembers a playlist that it has paused itself, and would let it go on later", () => {
  const phonePauses = () => { list().playing = false; list().event(); };

  it("so after a pause of ours there is a new one, silent, at the same place and on the lock screen", async () => {
    await plays("ios");
    list().runs(41);
    const old = list();
    phonePauses();
    expect(old.did.at(-1)).toBe("play Two");
    sound.pause();
    expect(old.did.slice(-2)).toEqual(["destroy", "release"]);
    list().loads();
    await rest();
    expect(list().did).toEqual(["loop none", "skip 1", 'lock true {"title":"Two","artist":"Farah","artworkUrl":"https://songs.example/two.jpg"} true,true,false,false', "seek 42"]);
    expect(last()).toMatchObject({ index: 1, playing: false, waiting: false, at: 42 });
    sound.pause();
    expect(MockPlaylist.all.length).toBe(2);
    sound.play();
    await rest();
    expect(list().did.at(-1)).toBe("play Two");
  });

  it("and after a new list the old one is gone at once, not only when the new one is heard", async () => {
    await plays("ios");
    const old = list();
    phonePauses();
    sound.load([song("Five")], 0, 0);
    expect(old.did.slice(-2)).toEqual(["destroy", "release"]);
  });

  it("a pause of the listener, and Android, keep theirs", async () => {
    await plays("ios");
    sound.pause();
    list().event();
    sound.pause();
    expect(MockPlaylist.all.length).toBe(1);
    await plays("android");
    phonePauses();
    sound.pause();
    expect(MockPlaylist.all.length).toBe(2);
  });
});

it("the player takes this sound by itself, but only for its first song. A song that is gone is passed over with a new playlist", async () => {
  MockPlaylist.os = "ios";
  const songs = ["One", "Two", "Three"].map((title, i) => ({ id: `test00000${i + 1}`, title, artists: ["Farah"], seconds: 180 }) as ArtistSong);
  const watch = () => () => {};
  const artists = { songs, watch, of: (key: Key) => songs.find((each) => `o:${each.id}` === key), cover: () => "", sound: (each: ArtistSong) => `https://songs.example/${each.title}.m4a`, kept: () => ({}) } as unknown as Artists;
  const store = { setting: () => undefined, set: async () => {}, heard: async () => {} } as Partial<Store> as Store;
  const player = new PhonePlayer({ on: true, store, artists, clips: { playing: 0, watch } as Partial<Clips> as Clips, now: Date.now });
  expect(MockPlaylist.all.length).toBe(0);
  player.play(songs.map((each): Key => `o:${each.id}`));
  await rest();
  list().loads();
  list().runs(1);
  expect(player.now).toMatchObject({ title: "One", playing: true, waiting: false, at: 1, length: 180 });
  list().nextSong();
  expect(player.now).toMatchObject({ title: "Two", playing: true, waiting: true });
  server.mockResolvedValue({ status: 404 });
  jest.advanceTimersByTime(20_000);
  await rest();
  list().loads();
  list().runs(1);
  expect(player.now).toMatchObject({ title: "Three", playing: true, waiting: false, error: "" });
  expect(MockPlaylist.all.map((each) => each.did.at(-1))).toEqual(["release", "play Three"]);
});
