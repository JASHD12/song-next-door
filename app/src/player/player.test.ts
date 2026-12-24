// Tests 35 to 39 and 41 of HANDOVER-APP.md, the logic, with a sound that only pretends. The songs are called One to Five.
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { Artists, ArtistSong, Clips, Key, Setting, Store } from "../contracts.ts";
import { PretendSound } from "../test/sound.ts";
import { PhonePlayer } from "./player.ts";

const SONGS = ["One", "Two", "Three", "Four", "Five"].map((title, i): ArtistSong => (
  { id: `test00000${i + 1}`, title, artists: ["Farah", "Gopal"], language: "hi", year: 2026, seconds: 181, explicit: false, high: `${title}-high.m4a`, low: `${title}-low.m4a`, cover: title === "One" ? "one.jpg" : "", proof: "P0001" }
));
const key = (n: number): Key => `o:test00000${n}`;
const ALL = [1, 2, 3, 4, 5].map(key);
const FAILED = "Could not play this song. Check your connection.";

/** What a phone has, in small: a library, the catalogue and the clips. A restart keeps the library */
function phone(on = true) {
  const settings = new Map<Setting, string>();
  const heard: string[] = [];
  const watchers = { store: new Set<() => void>(), artists: new Set<() => void>(), clips: new Set<() => void>() };
  const told = (set: Set<() => void>) => ({ watch: (tell: () => void) => { set.add(tell); return () => { set.delete(tell); }; } });
  const tell = (set: Set<() => void>) => { for (const each of [...set]) each(); };
  const store = {
    ...told(watchers.store),
    setting: (name: Setting) => settings.get(name),
    set: async (name: Setting, value: string | null) => { if (value === null) settings.delete(name); else settings.set(name, value); tell(watchers.store); },
    heard: async (song: { title: string }) => { heard.push(song.title); },
  } as Partial<Store> as Store;
  const artists = {
    ...told(watchers.artists), songs: [...SONGS],
    of: (k: Key) => artists.songs.find((song) => `o:${song.id}` === k),
    kept: (song: ArtistSong) => ({ key: `o:${song.id}`, title: song.title, singers: song.artists, film: "", year: song.year, language: song.language }),
    cover: (song: ArtistSong) => song.cover && `https://songs.example/${song.cover}`,
    sound: (song: ArtistSong, small: boolean) => `https://songs.example/${small ? song.low : song.high}`,
  } as Partial<Artists> as Artists & { songs: ArtistSong[] };
  const clips = {
    ...told(watchers.clips), playing: 0,
    start: (id: number) => { clips.playing = id; tell(watchers.clips); },
    stop: () => { clips.playing = 0; tell(watchers.clips); },
  } as Partial<Clips> as Clips & { playing: number };
  const time = { now: 1_000_000 };
  const made: PretendSound[] = [];
  const start = () => {
    for (const set of Object.values(watchers)) set.clear(); // the player of the last run is gone with its app
    return new PhonePlayer({ on, store, artists, clips, now: () => time.now, random: () => 0.999, sound: () => { const sound = new PretendSound(); made.push(sound); return sound; } });
  };
  return {
    settings, heard, store, artists, clips, time, made, start,
    /** The catalogue has only these songs from now on */
    catalogue: (...songs: number[]) => { artists.songs = SONGS.filter((_, i) => songs.includes(i + 1)); tell(watchers.artists); },
    renamed: (to: (title: string) => string) => { artists.songs = SONGS.map((song) => ({ ...song, title: to(song.title) })); tell(watchers.artists); },
  };
}

let here: ReturnType<typeof phone>;
let player: PhonePlayer;
/** The sound of the player that runs */
let sound: PretendSound;
const begun = (list = ALL, first?: Key) => { player.play(list, first); sound = here.made.at(-1) as PretendSound; sound.runs(1); };
const titles = (songs = player.queue) => songs.map((song) => song.title).join(" ");
/** "Two playing, then Three Four" for both, what the player shows and what the phone does. They must never disagree */
const both = () => {
  const { now } = player;
  const shows = `${now?.title} ${now?.playing ? "playing" : "paused"}, then ${titles()}`;
  const does = `${sound.title} ${sound.playing ? "playing" : "paused"}, then ${sound.after.join(" ")}`;
  expect(does).toBe(shows);
  return shows;
};

beforeEach(() => { here = phone(); player = here.start(); });

describe("test 35: the queue", () => {
  it("is the list in which the song was tapped, from that song on, and stops at its end", () => {
    begun(ALL, key(4));
    expect(player.now).toEqual({ key: key(4), title: "Four", artist: "Farah, Gopal", cover: "", playing: true, waiting: false, at: 1, length: 180, error: "" });
    expect(both()).toBe("Four playing, then Five");
    sound.ends();
    expect(both()).toBe("Five playing, then ");
    sound.runs(20);
    sound.ends();
    expect(player.now).toMatchObject({ title: "Five", playing: false, waiting: false, at: 0, error: "" });
    expect(sound.loads).toBe(1);
    player.toggle();
    sound.runs(1);
    expect(both()).toBe("Five playing, then ");
  });

  it("a tap on a song in the queue goes on from there. The songs before it stay, and mixed songs stay in their order", () => {
    begun();
    player.jump(2);
    sound.runs(1);
    expect([both(), sound.loads]).toEqual(["Four playing, then Five", 1]);
    player.previous();
    sound.runs(1);
    expect(both()).toBe("Three playing, then Four Five");
    for (const nowhere of [2, -1, -2, 0.5, NaN]) player.jump(nowhere);
    expect(both()).toBe("Three playing, then Four Five");
    begun();
    player.shuffle(true);
    const mixed = titles();
    player.jump(1);
    sound.runs(1);
    expect(both()).toBe(`${mixed.split(" ")[1]} playing, then ${mixed.split(" ").slice(2).join(" ")}`);
  });

  it("before the first sound it waits, and shows the length of the catalogue", () => {
    player.play(ALL);
    expect(player.now).toMatchObject({ title: "One", cover: "https://songs.example/one.jpg", playing: true, waiting: true, at: 0, length: 181 });
    expect(here.heard).toEqual([]);
  });

  it("test 40: of a mixed list only the artist songs count, each once", () => {
    begun(["a:1002", key(2), "a:1003", key(1), key(2), "o:unknown001"], key(1));
    expect(both()).toBe("One playing, then ");
    player.previous();
    expect(player.now?.title).toBe("Two");
    player.play(["a:1002"]);
    expect(player.now?.title).toBe("Two");
  });

  it("previous goes back to the start of the song after three seconds, otherwise to the song before", () => {
    begun(ALL, key(3));
    sound.runs(5);
    player.previous();
    expect([both(), player.now?.at, sound.at]).toEqual(["Three playing, then Four Five", 0, 0]);
    sound.runs(3);
    player.previous();
    sound.runs(1);
    expect(both()).toBe("Two playing, then Three Four Five");
    player.previous();
    player.previous();
    expect([both(), player.now?.at]).toEqual(["One playing, then Two Three Four Five", 0]);
  });

  it("next at the end does nothing, or begins again while all songs repeat", () => {
    begun(ALL, key(5));
    player.next();
    expect(both()).toBe("Five playing, then ");
    player.setRepeat("all");
    player.next();
    expect(both()).toBe("One playing, then Two Three Four Five");
    player.previous();
    expect(both()).toBe("Five playing, then ");
  });

  it("repeat: one song again and again, or the whole list. A tap on next leaves the one song", () => {
    begun(ALL, key(4));
    player.setRepeat("single");
    sound.ends();
    sound.ends();
    expect([both(), here.heard]).toEqual(["Four playing, then Five", ["Four"]]);
    player.next();
    sound.runs(1);
    expect(both()).toBe("Five playing, then ");
    sound.ends();
    expect(both()).toBe("Five playing, then ");
    player.setRepeat("all");
    sound.ends();
    expect(both()).toBe("One playing, then Two Three Four Five");
    player.setRepeat("none");
    for (let i = 0; i < 5; i++) sound.ends();
    expect(player.now).toMatchObject({ title: "Five", playing: false });
    expect(sound.loads).toBe(1);
  });

  it("shuffle, Play next, Add to queue, move and take out never cut off the song that is on", () => {
    begun(ALL, key(2));
    sound.runs(30);
    const steps: [() => void, string][] = [
      [() => player.shuffle(true), "Five Four Three"],
      [() => player.playNext(key(3)), "Three Five Four"],
      [() => player.addToQueue(key(5)), "Three Four Five"],
      [() => player.addToQueue(key(1)), "Three Four Five One"],
      [() => player.move(3, 0), "One Three Four Five"],
      [() => player.move(0, 2), "Three Four One Five"],
      [() => player.takeOut(1), "Three One Five"],
      [() => player.playNext("a:1002"), "Three One Five"],
      [() => player.takeOut(9), "Three One Five"],
    ];
    for (const [step, after] of steps) {
      step();
      expect(both()).toBe(`Two playing, then ${after}`);
      expect([sound.at, sound.loads, player.now?.at]).toEqual([31, 1, 31]);
    }
    expect(player.shuffled).toBe(true);
    sound.ends();
    expect(both()).toBe("Three playing, then One Five");
  });

  it("shuffle on before the first song, and off again: the list's order from the song that is on, and all around", () => {
    player.shuffle(true);
    begun(ALL, key(3));
    expect(both()).toBe("Three playing, then Five Four Two One");
    sound.ends();
    player.shuffle(false);
    expect([both(), player.shuffled, sound.loads]).toEqual(["Five playing, then ", false, 1]);
    // The phone still has the old songs before it, because to change them would cut the song off. Going around or back shows the right song all the same
    player.setRepeat("all");
    sound.runs(1);
    sound.ends();
    sound.runs(1);
    expect(both()).toBe("One playing, then Two Three Four Five");
  });

  it("the button 'previous' of the lock screen leads to the right song after shuffle went off", () => {
    player.shuffle(true);
    begun(ALL, key(4));
    sound.ends();
    sound.ends();
    expect(both()).toBe("Three playing, then Two One");
    player.shuffle(false);
    sound.runs(1);
    expect(both()).toBe("Three playing, then Four Five");
    sound.lockScreenPrevious();
    expect(both()).toBe("Two playing, then Three Four Five");
  });

  it("follows the lock screen", () => {
    begun(ALL, key(2));
    sound.lockScreenNext();
    expect(both()).toBe("Three playing, then Four Five");
    sound.lockScreenPrevious();
    expect(both()).toBe("Two playing, then Three Four Five");
    sound.lockScreenPlay(false);
    expect(both()).toBe("Two paused, then Three Four Five");
    sound.lockScreenPlay(true);
    expect(both()).toBe("Two playing, then Three Four Five");
  });

  it("two quick taps on next lead two songs on, whatever still comes about the songs before", () => {
    begun();
    player.next();
    player.next();
    sound.tell({ index: 0, waiting: false, at: 60 });
    sound.tell({ index: 1, waiting: false, at: 1 });
    sound.tell({ index: 0, playing: false, ended: true });
    expect([player.now?.title, player.now?.at, here.heard]).toEqual(["Three", 0, ["One"]]);
    sound.runs(2);
    sound.tell({ index: 0, at: 60 });
    expect([both(), player.now?.at]).toEqual(["Three playing, then Four Five", 2]);
    // Much later the same event is true again
    here.time.now += 5_000;
    sound.lockScreenPrevious();
    expect(both()).toBe("Two playing, then Three Four Five");
  });

  it("a song that is added to nothing stands there, paused", () => {
    player.addToQueue(key(3));
    expect([player.now?.title, player.now?.playing, here.made.length]).toEqual(["Three", false, 0]);
    player.toggle();
    expect([player.now?.playing, here.made[0]?.title]).toEqual([true, "Three"]);
  });

  it("a song added just as the last one ends is played", () => {
    begun([key(1)]);
    player.addToQueue(key(2));
    sound.tell({ index: 0, playing: false, ended: true });
    sound.runs(1);
    expect([both(), sound.loads]).toEqual(["Two playing, then ", 2]);
  });

  it("the same queue stays the same list while the song goes on", () => {
    begun();
    const { queue } = player;
    sound.runs(1);
    expect(player.queue).toBe(queue);
  });

  it("takes the small files while 'Save data' is on", () => {
    begun([key(1)]);
    expect(sound.songs[0]?.address).toBe("https://songs.example/One-high.m4a");
    here.settings.set("save_data", "yes");
    begun([key(1)]);
    expect(sound.songs).toEqual([{ key: key(1), title: "One", artist: "Farah, Gopal", cover: "https://songs.example/one.jpg", address: "https://songs.example/One-low.m4a" }]);
  });
});

describe("test 36: after a restart", () => {
  /** The app is closed and opened again. The catalogue is there a little later */
  const restart = () => {
    const { songs } = here.artists;
    here.artists.songs = [];
    player = here.start();
    expect(player.now).toBeNull();
    here.catalogue(...songs.map((song) => SONGS.indexOf(song) + 1));
  };

  it("the last song is there, paused, at its old place, with its queue and modes", () => {
    begun(ALL, key(2));
    player.setRepeat("all");
    player.shuffle(true);
    for (let i = 0; i < 8; i++) { here.time.now += 10_000; sound.runs(10); }
    restart();
    expect(player.now).toMatchObject({ title: "Two", playing: false, waiting: false, at: 81, length: 181, error: "" });
    expect([titles(), player.shuffled, player.repeat, here.made.length]).toEqual(["Five Four Three", true, "all", 1]);
    player.toggle();
    sound = here.made[1] as PretendSound;
    expect([both(), sound.at, sound.mode]).toEqual(["Two playing, then Five Four Three", 81, "all"]);
    player.shuffle(false);
    expect(titles()).toBe("Three Four Five");
  });

  it("a pause and a jump are kept at once, and nothing plays by itself", () => {
    begun();
    sound.runs(41);
    player.pause();
    restart();
    expect(player.now).toMatchObject({ title: "One", at: 42, playing: false });
    player.seek(100);
    player.next();
    player.seek(7.5);
    restart();
    expect(player.now).toMatchObject({ title: "Two", at: 7, playing: false });
    expect(here.made.length).toBe(2);
  });

  it("without the last song in the catalogue, the next one is there. Without any, nothing is", () => {
    begun(ALL, key(2));
    sound.runs(50);
    player.pause();
    here.artists.songs = SONGS.filter((song) => song.title !== "Two");
    restart();
    expect([player.now?.title, player.now?.at, titles()]).toEqual(["Three", 0, "Four Five"]);
    here.artists.songs = [];
    player = here.start();
    here.artists.songs = SONGS.slice(1, 2);
    here.settings.set("player", "{broken");
    restart();
    expect(player.now).toBeNull();
  });

  it("asks nothing of a catalogue that is still empty, and keeps the stored queue", () => {
    begun();
    const text = here.settings.get("player");
    here.artists.songs = [];
    player = here.start();
    here.catalogue();
    expect([player.now, here.settings.get("player")]).toEqual([null, text]);
  });

  it("writes about every ten seconds while it plays, not at each event", () => {
    const set = jest.spyOn(here.store, "set");
    begun();
    const before = set.mock.calls.length;
    for (let i = 0; i < 40; i++) { here.time.now += 500; sound.runs(0.5); }
    expect(set.mock.calls.length - before).toBe(2);
  });
});

describe("test 37: the sleep timer", () => {
  // No timer may run: if the player waited with one, these tests would fail
  beforeEach(() => { jest.useFakeTimers(); });
  afterEach(() => { expect(jest.getTimerCount()).toBe(0); jest.useRealTimers(); });

  it("stops after its minutes, by the events of the phone alone", () => {
    begun();
    player.setSleep(15);
    expect(player.sleep).toBe(15);
    here.time.now += 14 * 60_000 + 1;
    sound.runs(1);
    expect([player.sleep, player.now?.playing]).toEqual([1, true]);
    here.time.now += 60_000;
    expect(sound.playing).toBe(true);
    sound.runs(1);
    expect([player.sleep, both()]).toEqual([null, "One paused, then Two Three Four Five"]);
    player.toggle();
    here.time.now += 1000;
    sound.runs(1);
    expect(player.now?.playing).toBe(true);
  });

  it("can be switched off, and one that ran out during a pause does not stop the next start", () => {
    begun();
    player.setSleep(30);
    player.setSleep(null);
    here.time.now += 31 * 60_000;
    sound.runs(1);
    expect([player.sleep, player.now?.playing]).toEqual([null, true]);
    player.setSleep(15);
    player.pause();
    here.time.now += 16 * 60_000;
    player.toggle();
    sound.runs(1);
    expect([player.sleep, player.now?.playing]).toEqual([null, true]);
  });

  it("one that ran out during a long pause does not stop a start by the lock screen. After a call that nobody took it does", () => {
    begun();
    player.setSleep(15);
    sound.headphonesOut();
    here.time.now += 60 * 60_000;
    sound.lockScreenPlay(true);
    sound.runs(1);
    expect([player.sleep, both()]).toEqual([null, "One playing, then Two Three Four Five"]);
    player.setSleep(15);
    here.time.now += 14.8 * 60_000;
    sound.call();
    here.time.now += 40_000;
    sound.hangUp();
    expect([player.sleep, both()]).toEqual([null, "One paused, then Two Three Four Five"]);
  });

  it("at the end of the song the phone has nothing more to play, and the next song waits, paused", () => {
    begun(ALL, key(2));
    player.setRepeat("all");
    player.setSleep("song");
    expect([player.sleep, titles(), sound.after, sound.mode]).toEqual(["song", "Three Four Five", [], "none"]);
    sound.ends();
    expect(player.now).toMatchObject({ title: "Three", playing: false, at: 0 });
    expect([player.sleep, player.repeat]).toEqual([null, "all"]);
    player.toggle();
    sound.runs(1);
    expect([both(), sound.mode]).toEqual(["Three playing, then Four Five", "all"]);
  });

  it("taken back before the end of the song, the next song follows", () => {
    begun(ALL, key(4));
    player.setSleep("song");
    player.setSleep(null);
    sound.ends();
    expect([both(), sound.loads]).toEqual(["Five playing, then ", 1]);
  });

  it("a tap on next, or the lock screen, makes it the end of the new song", () => {
    begun(ALL, key(2));
    player.setSleep("song");
    player.next();
    sound.runs(1);
    expect([player.now?.title, sound.after, player.sleep]).toEqual(["Three", [], "song"]);
    sound.lockScreenPrevious();
    expect([player.now?.title, sound.after, titles()]).toEqual(["Two", [], "Three Four Five"]);
    sound.ends();
    expect(player.now).toMatchObject({ title: "Three", playing: false });
  });

  it("repeat one song and the end of the song: it stops there", () => {
    begun(ALL, key(2));
    player.setRepeat("single");
    player.setSleep("song");
    sound.ends();
    expect(player.now).toMatchObject({ title: "Two", playing: false, at: 0 });
  });

  it("without a song there is no timer", () => {
    player.setSleep(15);
    expect(player.sleep).toBeNull();
  });
});

describe("test 38: a song that cannot be played", () => {
  it("says so, and 'Try again' goes on at the same place", () => {
    begun(ALL, key(2));
    sound.runs(40);
    sound.fails();
    expect(player.now).toMatchObject({ title: "Two", playing: false, waiting: false, at: 41, error: FAILED });
    player.retry();
    expect(player.now).toMatchObject({ title: "Two", playing: true, waiting: true, at: 41, error: "" });
    sound.runs(1);
    expect([both(), sound.at, sound.loads]).toEqual(["Two playing, then Three Four Five", 42, 2]);
    player.retry();
    expect(sound.loads).toBe(2);
  });

  it("one whose file is gone is passed over, and the count begins anew with every song that plays", () => {
    begun();
    player.setRepeat("all");
    for (let i = 0; i < 4; i++) { player.next(); sound.gone(); sound.runs(1); }
    expect([both(), player.now?.error]).toEqual(["Four playing, then Five", ""]);
    expect(here.heard).toEqual(["One", "Three", "Five", "Two", "Four"]);
  });

  it("three in a row that are gone, and it stops and says so", () => {
    begun(ALL, key(1));
    player.setRepeat("all");
    sound.gone();
    sound.gone();
    expect(player.now).toMatchObject({ title: "Three", playing: true, error: "" });
    sound.gone();
    expect(player.now).toMatchObject({ title: "Three", playing: false, error: FAILED });
  });

  it("the last one of the queue that is gone stops too, and so does the only one that repeats", () => {
    begun([key(1)]);
    player.setRepeat("all");
    sound.gone();
    expect(player.now).toMatchObject({ title: "One", playing: false, error: FAILED });
    player.next();
    expect(player.now).toMatchObject({ playing: true, error: "" });
  });
});

describe("test 39: clips, calls and other sounds", () => {
  it("a song that the lock screen or a headset starts stops the clip too", () => {
    begun();
    here.clips.start(1002);
    sound.lockScreenPlay(true);
    expect([both(), here.clips.playing]).toEqual(["One playing, then Two Three Four Five", 0]);
  });

  it("a song that turns out to be gone after a pause makes way for the next one in silence, and the clip goes on", () => {
    begun();
    here.clips.start(1002);
    sound.gone();
    expect(player.now).toMatchObject({ title: "Two", playing: false, waiting: false, at: 0, error: "" });
    expect([sound.playing, sound.loads, here.clips.playing]).toEqual([false, 1, 1002]);
    player.toggle();
    sound.runs(1);
    expect(both()).toBe("Two playing, then Three Four Five");
  });

  it("a clip pauses the song, and it stays paused after the clip. A song stops the clip", () => {
    begun();
    here.clips.start(1002);
    expect(both()).toBe("One paused, then Two Three Four Five");
    here.clips.stop();
    sound.runs(1);
    expect(both()).toBe("One paused, then Two Three Four Five");
    here.clips.start(1002);
    player.toggle();
    sound.runs(1);
    expect([both(), here.clips.playing]).toEqual(["One playing, then Two Three Four Five", 0]);
  });

  it("a song that starts again from the notification or a headset stops the clip. A late event from before the clip does not", () => {
    begun();
    here.clips.start(1002);
    sound.tell({ playing: true }); // it was on its way while the clip began
    expect([player.now?.playing, here.clips.playing]).toEqual([false, 1002]);
    here.time.now += 3_000;
    sound.lockScreenPlay(true);
    expect([both(), here.clips.playing]).toEqual(["One playing, then Two Three Four Five", 0]);
  });

  it("after a call the song goes on by itself, except if a clip has started since", () => {
    begun();
    sound.call();
    expect(player.now?.playing).toBe(false);
    sound.hangUp();
    expect(player.now?.playing).toBe(true);
    sound.call();
    here.clips.start(1002);
    sound.hangUp();
    expect(player.now?.playing).toBe(false);
  });

  it("headphones and another music app pause it for good", () => {
    begun();
    for (const stop of [() => sound.headphonesOut(), () => sound.otherApp()]) {
      stop();
      sound.hangUp();
      expect(both()).toBe("One paused, then Two Three Four Five");
      player.toggle();
      sound.runs(1);
    }
    expect(both()).toBe("One playing, then Two Three Four Five");
  });
});

describe("the catalogue changes while the app runs", () => {
  it("songs that left it leave the queue, and the song that is on goes on", () => {
    begun(ALL, key(3));
    here.catalogue(3, 5);
    expect([both(), sound.loads]).toEqual(["Three playing, then Five", 1]);
    player.setRepeat("all");
    sound.ends();
    sound.runs(1);
    sound.ends();
    sound.runs(1);
    expect(both()).toBe("Three playing, then Five");
  });

  it("if the song that is on leaves, the next one is on", () => {
    begun(ALL, key(3));
    here.catalogue(1, 2, 4, 5);
    expect(both()).toBe("Four playing, then Five");
    player.pause();
    here.catalogue(1, 2);
    expect([player.now?.title, player.now?.playing, titles()]).toEqual(["Two", false, ""]);
  });

  it("a new title is shown at once", () => {
    begun();
    here.renamed((title) => `${title}!`);
    expect([player.now?.title, titles(), sound.loads]).toEqual(["One!", "Two! Three! Four! Five!", 1]);
  });

  it("without any song there is no player any more", () => {
    begun();
    here.catalogue();
    expect([player.now, player.queue, sound.closed, here.settings.has("player")]).toEqual([null, [], true, false]);
    here.catalogue(1);
    expect(player.now).toBeNull();
    begun();
    expect(both()).toBe("One playing, then ");
  });
});

it("every song that begins to play is kept as heard, once", () => {
  begun(ALL, key(4));
  sound.runs(1);
  player.pause();
  player.toggle();
  sound.runs(1);
  sound.ends();
  sound.runs(1);
  player.previous();
  sound.runs(1);
  expect(here.heard).toEqual(["Four", "Five", "Four"]);
});

it("test 41: switched off, there is no song, and nothing is made, asked or kept", () => {
  here = phone(false);
  here.settings.set("player", JSON.stringify({ songs: ALL, at: 0, seconds: 0 }));
  player = here.start();
  const told = jest.fn();
  player.watch(told);
  player.play(ALL);
  for (const act of [() => player.toggle(), () => player.pause(), () => player.next(), () => player.previous(), () => player.seek(5), () => player.retry(), () => player.playNext(key(1)),
    () => player.addToQueue(key(1)), () => player.shuffle(true), () => player.setRepeat("all"), () => player.setSleep(15)]) act();
  here.catalogue(1, 2);
  here.clips.start(1);
  expect([player.on, player.now, player.queue, player.shuffled, player.repeat, player.sleep]).toEqual([false, null, [], false, "none", null]);
  expect([here.made, here.heard, told.mock.calls]).toEqual([[], [], []]);
});

it("tells everybody who watches, until they stop", () => {
  const told = jest.fn();
  const end = player.watch(told);
  player.play(ALL);
  expect(told).toHaveBeenCalled();
  end();
  const { length } = told.mock.calls;
  player.pause();
  expect(told.mock.calls.length).toBe(length);
});

it("a phone that cannot keep anything still plays", async () => {
  jest.spyOn(here.store, "set").mockRejectedValue(new Error("full"));
  jest.spyOn(here.store, "heard").mockRejectedValue(new Error("full"));
  begun();
  await Promise.resolve();
  expect(both()).toBe("One playing, then Two Three Four Five");
});
