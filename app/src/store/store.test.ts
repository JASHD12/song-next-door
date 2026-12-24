// The library on the phone: tests 19, 20 and 23 of HANDOVER-APP.md, broken and foreign files, many calls at once, and a large library.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, jest } from "@jest/globals";
import type { Kept, Key, Store } from "../contracts.ts";
import { openLibrary, type SongFile } from "../shared.ts";
import { FILE } from "../test/small.ts";
import { keepList } from "../share-list.tsx";
import { openStore } from "./store.ts";

/** As on a phone: every answer takes a moment, and meanwhile other calls reach the same connection */
jest.mock("expo-sqlite", () => {
  const { openDatabaseAsync } = require("../test/sqlite.ts") as typeof import("../test/sqlite.ts");
  const moment = () => new Promise<void>((done) => setImmediate(done));
  const phone = (db: object): object => new Proxy(db, {
    get: (_, name, self) => {
      // Word for word what expo-sqlite does
      if (name === "withTransactionAsync") return async (task: () => Promise<void>) => {
        try { await self.execAsync("BEGIN"); await task(); await self.execAsync("COMMIT"); } catch (e) { try { await self.execAsync("ROLLBACK"); } catch { /* the first error counts */ } throw e; }
      };
      const call = Reflect.get(db, name);
      return typeof call === "function" ? async (...values: unknown[]) => { await moment(); return call.apply(db, values); } : call;
    },
  });
  return { openDatabaseAsync: async (name: string) => phone(await openDatabaseAsync(name)) };
});

/** The real ones have tests of their own. This restore likes the song that its text names, and knows no other text than such a key */
jest.mock("./save.ts", () => ({
  writeLibrary: async (db: { getAllAsync(sql: string): Promise<unknown[]> }, now: number) => JSON.stringify([now, await db.getAllAsync("SELECT key FROM likes")]),
  readLibrary: async (db: { withTransactionAsync(task: () => Promise<void>): Promise<void>; runAsync(sql: string, ...values: unknown[]): Promise<unknown> }, text: string) => {
    if (!text.startsWith("a:")) return false;
    await db.withTransactionAsync(async () => {
      await db.runAsync("INSERT INTO songs VALUES (?, 'Restored', '[]', '', 0, '')", text);
      await db.runAsync("INSERT INTO likes VALUES (?, 5)", text);
      await db.runAsync("INSERT INTO settings VALUES ('languages', 'ta')");
    });
    return true;
  },
}));

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2027, 1, 1);
let time = START;
const now = () => time;

const folder = mkdtempSync(path.join(tmpdir(), "library-"));
afterAll(() => rmSync(folder, { recursive: true }));
let files = 0;
const newFile = () => path.join(folder, `library${++files}.db`);

const open = (name = ":memory:") => openStore(name, now, async (from, to) => renameSync(from, to));
/** Looks into the file itself, past the store */
const look = (file: string, sql: string) => {
  const db = new DatabaseSync(file);
  try { return db.prepare(sql).all().map((row) => ({ ...row })); } finally { db.close(); }
};

const song = (n: number, changes: Partial<Kept> = {}): Kept => ({ key: `a:${n}`, title: `Song ${n}`, singers: ["Asha", "Music Man"], film: "Big Film", year: 2001, language: "hi", ...changes });
const own: Kept = { key: "o:test000001", title: "Own Song", singers: ["Farah"], film: "", year: 2026, language: "ta" };
const keys = (songs: Kept[]) => songs.map(({ key }) => key);
const keysIn = async (store: Store, id: number) => keys((await store.playlist(id))?.songs ?? []);
const numbers = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);

describe("likes and skips", () => {
  it("likes come newest first and once each, and isLiked knows them at once", async () => {
    const store = await open();
    for (const n of [1, 2, 3]) await store.like(song(n));
    await store.like(song(1)); // keeps its place
    expect(await store.likes()).toEqual([song(3), song(2), song(1)]);
    expect([1, 2, 3, 4].map((n) => store.isLiked(`a:${n}`))).toEqual([true, true, true, false]);
    await store.unlike("a:2");
    await store.unlike("a:9");
    expect(keys(await store.likes())).toEqual(["a:3", "a:1"]);
    expect(store.isLiked("a:2")).toBe(false);
  });

  it("watchers hear of a change when it is done, until they stop", async () => {
    const store = await open();
    const heard: boolean[] = [];
    const tell = () => { heard.push(store.isLiked("a:1")); };
    const [stop, stopToo] = [store.watch(tell), store.watch(tell)];
    const liking = store.like(song(1));
    expect([store.isLiked("a:1"), heard]).toEqual([false, []]);
    await liking;
    expect(heard).toEqual([true, true]);
    stop();
    stop();
    await store.unlike("a:1");
    expect(heard).toEqual([true, true, false]);
    stopToo();
    await store.set("welcome", "done");
    expect(heard).toHaveLength(3);
  });

  it("nobody hears of the place in the queue, which is kept every ten seconds while a song plays", async () => {
    const file = newFile();
    const store = await open(file);
    const told = jest.fn();
    store.watch(told);
    await store.set("player", "a");
    await store.set("player", "b");
    expect([store.setting("player"), look(file, "SELECT value FROM settings WHERE name = 'player'"), told.mock.calls.length]).toEqual(["b", [{ value: "b" }], 0]);
    await store.set("player", null);
    expect([store.setting("player"), told.mock.calls.length]).toEqual([undefined, 0]);
    await store.set("visit", "1");
    expect(told).toHaveBeenCalledTimes(1);
  });

  it("skips are kept for 30 days, also in an app that nobody opened meanwhile", async () => {
    time = START;
    const file = newFile();
    const store = await open(file);
    await store.skip(song(1));
    time += DAY;
    await store.skip(song(2));
    await store.like(song(2));
    expect(await store.skips()).toEqual(["a:2", "a:1"]);
    time = START + 30 * DAY - 1;
    expect(await store.skips()).toEqual(["a:2", "a:1"]);
    time++;
    expect(await store.skips()).toEqual(["a:2"]);
    expect(await store.find("a:1")).toEqual(song(1));
    time += DAY;
    const later = await open(file);
    expect([await later.skips(), await later.find("a:1"), await later.find("a:2")]).toEqual([[], null, song(2)]);
    expect(look(file, "SELECT * FROM skips")).toEqual([]);
    // Skipped again: 30 days from then on
    await later.skip(song(2));
    time += 29 * DAY;
    await later.skip(song(2));
    time += 29 * DAY;
    expect(await later.skips()).toEqual(["a:2"]);
  });

  it("the facts of a song are renewed when it is stored again, wherever it is", async () => {
    const store = await open();
    const id = await store.makePlaylist("Night");
    await store.like(song(1, { title: "Old title", year: 0 }));
    await store.addTo(id, song(1));
    expect(await store.likes()).toEqual([song(1)]);
    const newest = song(1, { title: "New title", singers: ["Bela"], film: "", year: 1999, language: "" });
    await store.addTo(id, newest); // already in the list, and still renewed
    await store.heard(newest);
    expect([await store.likes(), await store.history(), (await store.playlist(id))?.songs, await store.find("a:1")]).toEqual([[newest], [newest], [newest], newest]);
  });

  it("a song that nothing points to any more is forgotten, and not before", async () => {
    const file = newFile();
    const store = await open(file);
    const id = await store.makePlaylist("Night");
    await store.like(own);
    await store.heard(own);
    await store.skip(own);
    await store.addTo(id, own);
    await store.unlike(own.key);
    await store.clearHistory();
    time += 31 * DAY;
    await store.skip(song(1)); // throws out the old skip
    expect([await store.skips(), await store.find(own.key)]).toEqual([["a:1"], own]);
    await store.takeOut(id, own.key);
    expect(await store.find(own.key)).toBeNull();
    expect(look(file, "SELECT key FROM songs")).toEqual([{ key: "a:1" }]);
  });
});

describe("history, test 23", () => {
  it("keeps the newest 200, each song once, and can be emptied", async () => {
    const file = newFile();
    const store = await open(file);
    await store.like(song(2));
    for (const n of numbers(1, 205)) await store.heard(song(n));
    await store.heard(song(100)); // comes to the top, all in the same millisecond
    const history = await store.history();
    expect(keys(history)).toEqual([100, ...numbers(6, 200).reverse().filter((n) => n !== 100)].map((n) => `a:${n}`));
    expect(history).toHaveLength(200);
    // Song 1 is forgotten, song 2 is still liked
    expect([await store.find("a:1"), await store.find("a:2")]).toEqual([null, song(2)]);
    await store.clearHistory();
    expect([await store.history(), await store.likes()]).toEqual([[], [song(2)]]);
    expect(look(file, "SELECT count(*) AS count FROM songs")).toEqual([{ count: 1 }]);
  });

  it("goes by the time, not by the order of the calls alone", async () => {
    time = START;
    const store = await open();
    await store.heard(song(1));
    time += 1000;
    await store.heard(song(2));
    time -= 500; // somebody has set the clock back
    await store.heard(song(3));
    expect(keys(await store.history())).toEqual(["a:2", "a:3", "a:1"]);
  });

  it("songs that were heard while the clock was a day ahead do not keep the new ones out", async () => {
    time = START + DAY;
    const store = await open();
    for (const n of numbers(1, 200)) { await store.heard(song(n)); time += 1000; }
    time = START; // the clock is right again
    await store.heard(song(201));
    time += 1000;
    await store.heard(song(202));
    expect(keys(await store.history())).toEqual(numbers(3, 200).reverse().map((n) => `a:${n}`));
  });
});

it("knows when each song was liked and last heard, and nothing of the others", async () => {
  time = START;
  const store = await open();
  await store.like(song(1));
  await store.heard(song(1));
  time += 1000;
  await store.like(song(1)); // it was liked before
  await store.heard(song(1));
  await store.like(own);
  await store.skip(song(2));
  expect(await store.times?.()).toEqual({ liked: new Map([["a:1", START], [own.key, START + 1000]]), heard: new Map([["a:1", START + 1000]]) });
  await store.unlike("a:1");
  await store.clearHistory();
  expect(await store.times?.()).toEqual({ liked: new Map([[own.key, START + 1000]]), heard: new Map() });
});

describe("playlists", () => {
  it("newest first, with name, time and number of songs", async () => {
    time = START;
    const store = await open();
    const night = await store.makePlaylist("Night");
    const same = await store.makePlaylist("Night");
    time += 5;
    const day = await store.makePlaylist("Day");
    expect(new Set([night, same, day]).size).toBe(3);
    await store.addTo(night, song(1));
    await store.addTo(night, own);
    await store.renamePlaylist(same, "Rain");
    expect(await store.playlists()).toEqual([
      { id: day, name: "Day", made: START + 5, count: 0 }, { id: same, name: "Rain", made: START, count: 0 }, { id: night, name: "Night", made: START, count: 2 },
    ]);
    expect(await store.playlist(night)).toEqual({ playlist: { id: night, name: "Night", made: START, count: 2 }, songs: [song(1), own] });
    expect(await store.playlist(99)).toBeNull();
  });

  it("a new one with songs is there with all of them or not at all, also when the phone ends the app in the middle", async () => {
    const file = newFile();
    const store = await open(file);
    const { db } = store as unknown as { db: { runAsync(sql: string, ...values: unknown[]): Promise<unknown> } };
    const run = db.runAsync;
    let room = 100;
    db.runAsync = async (...all) => { if (room-- <= 0) throw new Error("full"); return run(...all); };
    const songs = [...numbers(1, 200).map((n) => song(n)), song(7)];
    await expect(keepList(store, "Night", songs)).rejects.toThrow("full");
    // Nothing can be cleaned up afterwards, as when the app is gone
    expect([look(file, "SELECT * FROM playlists"), look(file, "SELECT * FROM playlist_songs"), look(file, "SELECT * FROM songs")]).toEqual([[], [], []]);
    db.runAsync = run;
    const told = jest.fn();
    store.watch(told);
    const id = await keepList(store, "Night", songs);
    expect([await keysIn(store, id), told.mock.calls.length]).toEqual([keys(songs.slice(0, 200)), 1]);
    await store.addTo(id, song(201));
    expect((await keysIn(store, id)).at(-1)).toBe("a:201");
  });

  it("deleting one keeps its songs in other lists, test 23", async () => {
    const file = newFile();
    const store = await open(file);
    const [night, day] = [await store.makePlaylist("Night"), await store.makePlaylist("Day")];
    for (const n of [1, 2, 3, 4]) await store.addTo(night, song(n));
    await store.addTo(day, song(1));
    await store.like(song(2));
    await store.heard(song(3));
    await store.deletePlaylist(night);
    expect([await store.playlist(night), await keysIn(store, day), keys(await store.likes()), keys(await store.history())]).toEqual([null, ["a:1"], ["a:2"], ["a:3"]]);
    expect(await store.find("a:4")).toBeNull();
    expect(look(file, "SELECT * FROM playlist_songs")).toEqual([{ playlist: day, key: "a:1", place: 0 }]);
  });

  it("a song goes to any place, and places beyond the ends are the ends", async () => {
    const store = await open();
    const id = await store.makePlaylist("Night");
    for (const n of [1, 2, 3, 4]) await store.addTo(id, song(n));
    await store.addTo(id, song(2)); // already in it
    const after = async (n: number, place: number) => { await store.move(id, `a:${n}`, place); return (await keysIn(store, id)).join(" "); };
    expect(await after(1, 2)).toBe("a:2 a:3 a:1 a:4");
    expect(await after(4, 0)).toBe("a:4 a:2 a:3 a:1");
    expect(await after(4, 99)).toBe("a:2 a:3 a:1 a:4");
    expect(await after(1, -1)).toBe("a:1 a:2 a:3 a:4");
    expect(await after(3, 2)).toBe("a:1 a:2 a:3 a:4");
    expect(await after(1, 1.2)).toBe("a:2 a:1 a:3 a:4");
    await store.takeOut(id, "a:1");
    expect(await keysIn(store, id)).toEqual(["a:2", "a:3", "a:4"]);
  });

  it("a list or a song that is gone meanwhile does no harm, and leaves nothing behind", async () => {
    const file = newFile();
    const store = await open(file);
    const id = await store.makePlaylist("Night");
    await store.addTo(id, song(1));
    await store.addTo(99, song(2));
    await store.takeOut(id, "a:2");
    await store.takeOut(99, "a:1");
    await store.move(id, "a:2", 0);
    await store.move(99, "a:1", 0);
    await store.renamePlaylist(99, "Nothing");
    await store.deletePlaylist(99);
    expect([await store.playlists(), await keysIn(store, id)]).toEqual([[expect.objectContaining({ id, name: "Night", count: 1 })], ["a:1"]]);
    expect(look(file, "SELECT key FROM songs")).toEqual([{ key: "a:1" }]);
  });

  it("after 400 changes in any order, every song is where it should be, without a gap", async () => {
    const file = newFile();
    const store = await open(file);
    const id = await store.makePlaylist("Night");
    const other = await store.makePlaylist("Day");
    for (const n of [7, 8, 9]) await store.addTo(other, song(n));
    let seed = 1;
    const random = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    let list: Key[] = [];
    for (let i = 0; i < 400; i++) {
      const key: Key = `a:${1 + random(30)}`;
      const place = random(32);
      const what = random(5);
      if (what === 0) { await store.takeOut(id, key); list = list.filter((k) => k !== key); }
      else if (what < 3) { await store.addTo(id, song(Number(key.slice(2)))); if (!list.includes(key)) list.push(key); }
      else { await store.move(id, key, place); if (list.includes(key)) list = list.filter((k) => k !== key).toSpliced(place, 0, key); }
      if (i % 10 === 0) expect(await keysIn(store, id)).toEqual(list);
    }
    expect(list.length).toBeGreaterThan(10);
    expect(look(file, `SELECT key, place FROM playlist_songs WHERE playlist = ${id} ORDER BY place`)).toEqual(list.map((key, place) => ({ key, place })));
    expect(await keysIn(store, other)).toEqual(["a:7", "a:8", "a:9"]);
  });
});

describe("a restart", () => {
  it("names with quotes, Tamil letters and 300 letters come back as they were", async () => {
    const file = newFile();
    const names = [`O'Brien's "Best"`, "'); DROP TABLE songs; --", "முன்பே வா", "तुम ही हो", "🎵 100% ?1 :a $b", "two\nlines\\", "ம".repeat(300), "x".repeat(300)];
    const songs = names.map((name, i) => song(i + 1, { title: name, singers: [name, "Asha"], film: name, language: "ta" }));
    let store = await open(file);
    for (const [i, name] of names.entries()) {
      const id = await store.makePlaylist(name);
      for (const one of songs.slice(0, i + 1)) await store.addTo(id, one);
    }
    await store.renamePlaylist(1, `${names[0]} again`);
    for (const one of songs) await store.like(one);
    await store.set("visit", names.join());
    store = await open(file);
    expect(await store.likes()).toEqual([...songs].reverse());
    expect((await store.playlists()).map(({ name }) => name).sort()).toEqual([`${names[0]} again`, ...names.slice(1)].sort());
    expect((await store.playlist(names.length))?.songs).toEqual(songs);
    expect(store.setting("visit")).toBe(names.join());
  });

  it("settings are kept, changed and deleted", async () => {
    const file = newFile();
    const store = await open(file);
    expect(store.setting("languages")).toBeUndefined();
    await store.set("languages", "hi");
    await store.set("languages", "hi,ta");
    await store.set("send", "no");
    await store.set("send", null);
    await store.set("usual_app", null);
    await store.set("welcome", "");
    for (const one of [store, await open(file)]) expect((["languages", "send", "usual_app", "welcome"] as const).map((name) => one.setting(name))).toEqual(["hi,ta", undefined, undefined, ""]);
  });

  it("a no to sending counts at once, also if it cannot be written, and a restored file does not undo it", async () => {
    const store = await open(newFile());
    await store.set("send", "yes");
    const { db } = store as unknown as { db: { execAsync(sql: string): Promise<void> } };
    await db.execAsync("PRAGMA query_only = 1");
    const written = store.set("send", "no");
    expect(store.setting("send")).toBe("no");
    await expect(written).rejects.toThrow();
    expect(store.setting("send")).toBe("no");
    await expect(store.set("send", "yes")).rejects.toThrow();
    expect(store.setting("send")).toBe("no");
    await db.execAsync("PRAGMA query_only = 0");
    expect(await store.restore("a:77")).toBe(true);
    expect(store.setting("send")).toBe("no");
    // A yes that was still on its way when the no came
    await Promise.all([store.set("send", "yes"), store.set("send", "no")]);
    expect(store.setting("send")).toBe("no");
  });

  /** The same songs in another list, all of them in other rows. gone: numbers of songs that it does not have */
  const newList = (gone: number[] = []): SongFile => ({ ...FILE, version: "9876543210", songs: [...FILE.songs].reverse().filter(([id]) => !gone.includes(id)) });
  const number = (key: Key) => Number(key.slice(2));

  it("everything survives it, also a new song list whose rows are all different, test 19", async () => {
    const file = newFile();
    const before = await openLibrary(structuredClone(FILE));
    const facts = (row: number): Kept => {
      const { id, title, singers, film, year, language } = before.shop.song(row);
      return { key: `a:${id}`, title, singers: singers.map((k) => before.places.singers[k] ?? ""), film: before.places.films[film] ?? "", year, language };
    };
    const store = await open(file);
    for (const row of [0, 3, 6]) await store.like(facts(row));
    const id = await store.makePlaylist("Night");
    for (const row of [8, 1, 4]) await store.addTo(id, facts(row));
    await store.move(id, facts(4).key, 0);
    for (const row of [2, 5]) await store.heard(facts(row));
    await store.skip(facts(7));
    const visit = JSON.stringify({ songs: [1003, 1006], tap: time });
    await store.set("visit", visit);

    const again = await open(file);
    const after = await openLibrary(newList());
    const rows = (songs: Kept[]) => songs.map(({ key }) => after.shop.rowOf.get(number(key)));
    expect(again.trouble).toBeUndefined();
    expect(rows(await again.likes())).toEqual([2, 5, 8]);
    expect(rows((await again.playlist(id))?.songs ?? [])).toEqual([4, 0, 7]);
    expect(rows(await again.history())).toEqual([3, 6]);
    expect((await again.skips()).map((key) => after.shop.rowOf.get(number(key)))).toEqual([1]);
    expect(again.setting("visit")).toBe(visit);
    expect(["a:1001", "a:1004", "a:1007", "a:1002"].map((key) => again.isLiked(key as Key))).toEqual([true, true, true, false]);
    expect(await again.likes()).toEqual([6, 3, 0].map(facts));
  });

  it("a song that has left our list stays readable, and can still be moved, liked and deleted, test 20", async () => {
    const file = newFile();
    const gone: Kept = { key: "a:1004", title: "Duet", singers: ["Bela", "Asha"], film: "Small Album", year: 2005, language: "hi" };
    const first = await open(file);
    const id = await first.makePlaylist("Night");
    for (const one of [song(1001), gone, song(1002)]) await first.addTo(id, one);

    const { shop } = await openLibrary(newList([1004]));
    expect(shop.rowOf.has(number(gone.key))).toBe(false);
    const store = await open(file);
    expect([await store.find(gone.key), (await store.playlist(id))?.songs[1]]).toEqual([gone, gone]);
    await store.move(id, gone.key, 2);
    expect(await keysIn(store, id)).toEqual(["a:1001", "a:1002", "a:1004"]);
    // Its page has only the stored facts, and stores them again
    await store.like((await store.find(gone.key)) as Kept);
    await store.takeOut(id, gone.key);
    expect([await keysIn(store, id), await store.likes()]).toEqual([["a:1001", "a:1002"], [gone]]);
    await store.unlike(gone.key);
    expect(await store.find(gone.key)).toBeNull();
  });
});

describe("many calls at the same moment", () => {
  it("never mix, and each sees what came before it", async () => {
    const store = await open();
    const id = await store.makePlaylist("Night");
    const all = numbers(1, 60).flatMap((n) => [store.like(song(n)), store.addTo(id, song(n)), store.heard(song(n)), store.skip(song(n)), store.set("visit", String(n))]);
    const [likes, moved, counts] = [store.likes(), store.move(id, "a:60", 0), store.playlists()];
    const gone = store.unlike("a:1");
    await Promise.all([...all, moved, gone]);
    expect([(await likes).length, (await counts)[0]?.count, (await store.likes()).length]).toEqual([60, 60, 59]);
    expect(await keysIn(store, id)).toEqual([60, ...numbers(1, 59)].map((n) => `a:${n}`));
    expect([(await store.history()).length, (await store.skips()).length, store.setting("visit")]).toEqual([60, 60, "60"]);
  });

  it("one that fails takes nothing else with it, and leaves nothing behind", async () => {
    const file = newFile();
    const store = await open(file);
    const told = jest.fn();
    store.watch(told);
    const bad = song(2, { film: null as unknown as string });
    const results = await Promise.allSettled([store.like(song(1)), store.like(bad), store.heard(bad), store.like(song(3)), store.likes()]);
    expect(results.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "rejected", "fulfilled", "fulfilled"]);
    expect([keys(await store.likes()), store.isLiked("a:2"), told.mock.calls.length]).toEqual([["a:3", "a:1"], false, 2]);
    expect(look(file, "SELECT key FROM songs ORDER BY key")).toEqual([{ key: "a:1" }, { key: "a:3" }]);
  });
});

describe("save and restore", () => {
  it("a restore renews what is answered from memory and tells the watchers, and one that is refused does not", async () => {
    const store = await open();
    await store.like(song(1));
    const told = jest.fn();
    store.watch(told);
    expect(await store.restore("no library")).toBe(false);
    expect([told.mock.calls.length, store.setting("languages")]).toEqual([0, undefined]);
    const [restored] = [store.restore("a:7"), store.unlike("a:1")]; // they wait for each other too
    expect(await restored).toBe(true);
    expect([store.isLiked("a:7"), store.setting("languages")]).toEqual([true, "ta"]);
    await store.like(song(8));
    expect([keys(await store.likes()), told.mock.calls.length]).toEqual([["a:8", "a:7"], 3]);
    time = START;
    expect(await store.save()).toBe(JSON.stringify([START, [{ key: "a:7" }, { key: "a:8" }]]));
  });
});

describe("a file that cannot be used", () => {
  /** A library with enough in it to have many pages. Gives the bytes of its file */
  const full = async (file: string) => {
    const store = await open(file);
    for (const n of numbers(1, 300)) await store.like(song(n, { title: `Song ${n} ${"long ".repeat(20)}` }));
    return readFileSync(file);
  };
  const broken: [what: string, make: (file: string) => Promise<Buffer>][] = [
    ["is no database", async () => Buffer.from("This is not a database. ".repeat(500))],
    ["is full of zeros at its beginning", async (file) => (await full(file)).fill(0, 0, 4096)],
    ["was cut in the middle", async (file) => (await full(file)).subarray(0, 30_000)],
    ["is damaged where nobody looks at the start", async (file) => { const bytes = await full(file); return bytes.fill("damaged!", 12 * 4096, 13 * 4096); }],
    ["belongs to something else", async (file) => { const db = new DatabaseSync(file); db.exec("CREATE TABLE songs (a, b)"); db.close(); return readFileSync(file); }],
    ["has our version, but not our tables", async (file) => { const db = new DatabaseSync(file); db.exec("CREATE TABLE x (a); PRAGMA user_version = 1"); db.close(); return readFileSync(file); }],
  ];

  it.each(broken)("one that %s is put aside, unchanged, and a new library begins", async (_, make) => {
    time = START;
    const file = newFile();
    const bytes = await make(file);
    writeFileSync(file, bytes);
    const store = await open(file);
    expect([store.trouble, await store.likes()]).toEqual(["broken", []]);
    const aside = file.replace(".db", `-broken-${START}.db`);
    expect(readFileSync(aside).equals(bytes)).toBe(true);
    await store.like(song(1));
    const again = await open(file);
    expect([again.trouble, await again.likes()]).toEqual([undefined, [song(1)]]);
  });

  it("an empty file is a new library, and nothing is wrong with it", async () => {
    const file = newFile();
    writeFileSync(file, "");
    const store = await open(file);
    await store.like(song(1));
    expect([store.trouble, (await (await open(file)).likes()).length]).toEqual([undefined, 1]);
  });

  /** Everything works, but nothing goes into the file, or beside it */
  const onlyInMemory = async (store: Store, file: string) => {
    const there = readdirSync(path.dirname(file));
    await store.like(song(1));
    await store.set("languages", "ta");
    expect([keys(await store.likes()), store.isLiked("a:1"), store.setting("languages")]).toEqual([["a:1"], true, "ta"]);
    expect(readdirSync(path.dirname(file))).toEqual(there);
  };

  it("one of a newer app is not touched, and the app works without it, test 22", async () => {
    const file = newFile();
    const first = await open(file);
    await first.like(song(5));
    const db = new DatabaseSync(file);
    db.exec("CREATE TABLE tomorrow (a); PRAGMA user_version = 99");
    db.close();
    const bytes = readFileSync(file);
    const store = await open(file);
    expect([store.trouble, await store.likes()]).toEqual(["newer", []]);
    await onlyInMemory(store, file);
    expect(readFileSync(file).equals(bytes)).toBe(true);
  });

  it("without a way to open or to rename it, the app works all the same", async () => {
    const inTheWay = newFile();
    mkdirSync(inTheWay); // a folder with this name
    const closed = await open(inTheWay);
    expect(closed.trouble).toBe("closed");
    await onlyInMemory(closed, inTheWay);

    const file = newFile();
    writeFileSync(file, "This is not a database. ".repeat(500));
    const stuck = await openStore(file, now, async () => { throw new Error("no permission"); });
    expect(stuck.trouble).toBe("closed");
    await onlyInMemory(stuck, file);
    expect(readFileSync(file, "utf8")).toMatch(/^This is not a database/);
  });
});

it("5,000 likes and a playlist of 1,000 songs: nobody has to wait", async () => {
  time = START;
  const file = newFile();
  const first = await open(file);
  const big = await first.makePlaylist("Big");
  await first.addTo(big, song(1));
  // Straight into the file, because 6,000 taps would take a while
  const db = new DatabaseSync(file);
  db.exec("BEGIN");
  const add = db.prepare("INSERT OR IGNORE INTO songs VALUES (?, ?, ?, ?, ?, ?)");
  const put = (n: number) => { const s = song(n, { title: `A title as long as they usually are ${n}` }); add.run(s.key, s.title, JSON.stringify(s.singers), s.film, s.year, s.language); return s.key; };
  for (const n of numbers(1, 5000)) db.prepare("INSERT INTO likes VALUES (?, ?)").run(put(n), n);
  for (const n of numbers(1, 999)) db.prepare("INSERT INTO playlist_songs VALUES (?, ?, ?)").run(big, put(10_000 + n), n);
  for (const list of numbers(2, 10)) { db.prepare("INSERT INTO playlists VALUES (?, 'Other', 1)").run(list); for (const n of numbers(1, 1000)) db.prepare("INSERT INTO playlist_songs VALUES (?, ?, ?)").run(list, `a:${n}`, n - 1); }
  db.exec("COMMIT");
  db.close();

  const took: Record<string, number> = {};
  const timed = async <T>(what: string, work: () => Promise<T>): Promise<T> => { const from = performance.now(); const result = await work(); took[what] = Math.round(performance.now() - from); return result; };
  const store = await timed("open", () => open(file));
  expect((await timed("likes", () => store.likes())).length).toBe(5000);
  expect((await timed("playlist", () => store.playlist(big)))?.songs.length).toBe(1000);
  expect((await timed("playlists", () => store.playlists())).map(({ count }) => count)).toEqual(Array(11).fill(1000));
  await timed("like", () => store.like(song(20_000)));
  await timed("unlike", () => store.unlike("a:4000"));
  await timed("heard", () => store.heard(song(20_001)));
  await timed("skip", () => store.skip(song(20_002)));
  await timed("move", () => store.move(big, "a:1", 999));
  await timed("take out", () => store.takeOut(big, "a:10500"));
  expect((await keysIn(store, big)).at(-1)).toBe("a:1");
  await timed("delete the list", () => store.deletePlaylist(big));
  expect(await store.find("a:10001")).toBeNull();
  if (process.env["SHOW_TIMES"]) console.log(JSON.stringify(took));
  // On a free machine all of them stay under 50 ms. The limit leaves room for a busy one
  for (const [what, ms] of Object.entries(took)) expect([what, ms < 500]).toEqual([what, true]);
}, 60_000);

describe("songs that had a wrong number", () => {
  // 1001 is 1 now, 1002 is 2, and 1003 is 3
  const MOVED = new Map([[1001, 1], [1002, 2], [1003, 3]]);
  const keys = (songs: Kept[]) => songs.map(({ key }) => key);

  it("their likes, skips, history and places in playlists go to the right number, and stay there", async () => {
    const file = newFile();
    const store = await open(file);
    for (const n of [5, 1001, 6]) { time += 1000; await store.like(song(n)); }
    await store.skip(song(1002));
    for (const n of [1003, 7]) { time += 1000; await store.heard(song(n)); }
    const list = await store.makePlaylist("Party", [song(5), song(1001), song(1002), song(6)]);
    const told = jest.fn();
    store.watch(told);
    await store.renumber(MOVED);
    for (const now of [store, await open(file)]) {
      expect([keys(await now.likes()), await now.skips(), keys(await now.history()), await keysIn(now, list)]).toEqual([["a:6", "a:1", "a:5"], ["a:2"], ["a:7", "a:3"], ["a:5", "a:1", "a:2", "a:6"]]);
      expect([now.isLiked("a:1"), now.isLiked("a:1001"), (await now.find("a:1"))?.title, await now.find("a:1001")]).toEqual([true, false, song(1001).title, null]);
    }
    expect(told).toHaveBeenCalledTimes(1);
    await store.renumber(MOVED);
    expect(told).toHaveBeenCalledTimes(1); // nothing left to do
    await store.takeOut(list, "a:1");
    expect(look(file, "SELECT place FROM playlist_songs ORDER BY place")).toEqual([0, 1, 2].map((place) => ({ place })));
  });

  it("with both numbers in a list, the song stays once, where the right one was, and the places have no holes", async () => {
    const file = newFile();
    const store = await open(file);
    for (const n of [1, 5, 1001]) { time += 1000; await store.like(song(n)); }
    const list = await store.makePlaylist("Party", [1001, 5, 1002, 2, 1, 6].map((n) => song(n)));
    await store.renumber(MOVED);
    expect([keys(await store.likes()), await keysIn(store, list)]).toEqual([["a:5", "a:1"], ["a:5", "a:2", "a:1", "a:6"]]);
    expect(look(file, "SELECT place FROM playlist_songs ORDER BY place")).toEqual([0, 1, 2, 3].map((place) => ({ place })));
    expect(look(file, "PRAGMA foreign_key_check")).toEqual([]);
  });

  it("a saved library from before brings them under the right number", async () => {
    const store = await open();
    await store.renumber(MOVED);
    expect(await store.restore("a:1003")).toBe(true);
    expect([keys(await store.likes()), store.isLiked("a:3")]).toEqual([["a:3"], true]);
  });
});
