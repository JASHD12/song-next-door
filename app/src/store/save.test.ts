// "Save my library" and "Restore": test 21 of HANDOVER-APP.md. The file comes from outside, so most of this is about files that are not right.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, describe, expect, it, jest } from "@jest/globals";
import type { Kept, Key, Store } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { openLibrary } from "../shared.ts";
import { MOST } from "./save.ts";
import { openStore } from "./store.ts";

jest.mock("expo-sqlite", () => require("../test/sqlite.ts"));

const NOW = Date.UTC(2027, 1, 1, 10);
let time = NOW;
const folder = mkdtempSync(path.join(tmpdir(), "save-"));
afterAll(() => rmSync(folder, { recursive: true }));
let files = 0;
const newFile = () => path.join(folder, `library${++files}.db`);
const open = (file = ":memory:") => openStore(file, () => time);

/** The file as section 5 of the handover shows it, word for word */
const EXAMPLE = `{"app": "song-next-door", "format": 1, "made": "2027-02-01T10:00:00Z",
 "songs": {"a:1073359419": {"title": "Tum Hi Ho", "singers": ["Arijit Singh"], "film": "Aashiqui 2", "year": 2013, "language": "hi"}},
 "likes": [["a:1073359419", 1801476000000]], "history": [], "playlists": [{"name": "Night", "made": 1801476000000, "songs": ["a:1073359419"]}]}`;

type Facts = Omit<Kept, "key">;
interface Saved { app: string; format: number; made: string; songs: Record<string, Facts>; likes: [string, number][]; history: [string, number][]; playlists: { name: string; made: number; songs: string[] }[] }

const facts = (n: number): Facts => ({ title: `Song ${n}`, singers: ["Asha", "Music Man"], film: "Big Film", year: 2001, language: "hi" });
const song = (n: number, changes: Partial<Kept> = {}): Kept => ({ key: `a:${n}`, ...facts(n), ...changes });
const own: Kept = { key: "o:test000001", title: "Own Song", singers: ["Farah"], film: "", year: 2026, language: "" };
const numbers = (from: number, count: number) => Array.from({ length: count }, (_, i) => from + i);
/** A right file with the songs 1 to 9, and what a test changes in it */
const file = (changes: Partial<Saved> = {}): Saved => ({
  app: "song-next-door", format: 1, made: "2027-02-01T10:00:00Z",
  songs: Object.fromEntries(numbers(1, 9).map((n) => [`a:${n}`, facts(n)])),
  likes: [["a:1", 1000], ["a:2", 2000]], history: [["a:3", 3000]], playlists: [{ name: "Night", made: 4000, songs: ["a:4", "a:1"] }],
  ...changes,
});
const text = (changes: Partial<Saved> = {}) => JSON.stringify(file(changes));

/** Everything that the pages can ask for */
async function all(store: Store) {
  const playlists = [];
  for (const { id } of await store.playlists()) playlists.push(await store.playlist(id));
  return { likes: await store.likes(), history: await store.history(), times: await store.times?.(), playlists: playlists.map((one) => ({ ...one?.playlist, id: 0, songs: one?.songs })) };
}
const names = async (store: Store) => Promise.all((await store.playlists()).map(async ({ id, name }) => [name, ...((await store.playlist(id))?.songs ?? []).map(({ key }) => key)].join(" ")));
/** Every row of the database, past the store */
function rows(name: string) {
  const db = new DatabaseSync(name);
  try { return ["songs", "likes", "skips", "history", "playlists", "playlist_songs", "settings"].map((table) => db.prepare(`SELECT * FROM ${table}`).all().map((row) => ({ ...row }))); } finally { db.close(); }
}

/** A phone with something in every table */
async function lived(name?: string): Promise<Store> {
  time = NOW - 100_000;
  const store = await open(name);
  const strange = song(5, { title: `O'Brien's "Best" 🎵`, singers: ["முன்பே வா", "तुम ही हो"], film: "two\nlines\\", year: 0, language: "ta" });
  for (const one of [song(1), own, strange, song(2)]) await store.like(one); // all in the same millisecond
  time += 1000;
  await store.like(song(3));
  for (const n of [7, 1, 8]) await store.heard(song(n));
  await store.heard(own);
  for (const [name, inside] of [["Night", [2, 5, 1]], ["Empty", []], ["Night", [3, 9]], ["முன்பே", [9, 2]]] as const) {
    const id = await store.makePlaylist(name);
    for (const n of inside) await store.addTo(id, n === 5 ? strange : song(n));
    if (inside.length === 3) await store.move(id, "a:1", 0);
    time += 1000;
  }
  await store.skip(song(11));
  await store.set("languages", "hi,ta");
  time = NOW;
  return store;
}

describe("test 21: there and back", () => {
  it("the example of the handover is read, and written in the same way", async () => {
    const store = await open();
    expect(await store.restore(EXAMPLE)).toBe(true);
    expect(await store.likes()).toEqual([{ key: "a:1073359419", title: "Tum Hi Ho", singers: ["Arijit Singh"], film: "Aashiqui 2", year: 2013, language: "hi" }]);
    expect(store.isLiked("a:1073359419")).toBe(true);
    expect(JSON.parse(await store.save())).toEqual(JSON.parse(EXAMPLE));
  });

  it("an empty app has the same library afterwards, with every order and time", async () => {
    const store = await lived();
    const before = await all(store);
    const saved = await store.save();
    const other = await open();
    expect(await other.restore(saved)).toBe(true);
    expect(await all(other)).toEqual(before);
    expect(before.playlists).toHaveLength(4);
    expect(await other.save()).toBe(saved);
    // What was skipped, and the settings, belong to the phone
    expect([await other.skips(), await other.find("a:11"), other.setting("languages")]).toEqual([[], null, undefined]);
    expect(saved).not.toContain('"a:11"');
  });

  it("restoring twice doubles nothing, on both phones", async () => {
    const [first, second] = [newFile(), newFile()];
    const [store, other] = [await lived(first), await open(second)];
    const saved = await store.save();
    await other.restore(saved);
    const [here, there] = [rows(first), rows(second)];
    for (const one of [store, other, other]) expect(await one.restore(saved)).toBe(true);
    expect([rows(first), rows(second)]).toEqual([here, there]);
  });

  it("an empty library can be saved and restored too", async () => {
    const saved = await (await open()).save();
    expect(JSON.parse(saved)).toEqual({ app: "song-next-door", format: 1, made: "2027-02-01T10:00:00Z", songs: {}, likes: [], history: [], playlists: [] });
    const store = await lived();
    const before = await all(store);
    expect(await store.restore(saved)).toBe(true);
    expect(await all(store)).toEqual(before);
  });
});

describe("it only adds", () => {
  it("what the phone has stays as it is, and a playlist with the same name gets the songs that it does not have", async () => {
    time = NOW;
    const store = await open();
    const newer = song(1, { title: "The phone's own title" });
    await store.like(newer);
    await store.heard(newer);
    await store.set("welcome", "done");
    await store.skip(song(2));
    const night = await store.makePlaylist("Night");
    for (const one of [song(8), newer]) await store.addTo(night, one);
    expect(await store.restore(text({ playlists: [{ name: "Night", made: 5, songs: ["a:4", "a:1", "a:5"] }, { name: "night", made: 5, songs: [] }] }))).toBe(true);
    expect(await names(store)).toEqual(["Night a:8 a:1 a:4 a:5", "night"]);
    expect([await store.likes(), await store.history()]).toEqual([[newer, song(2)], [newer, song(3)]]);
    expect(await store.times?.()).toEqual({ liked: new Map([["a:1", NOW], ["a:2", 2000]]), heard: new Map([["a:1", NOW], ["a:3", 3000]]) });
    expect([await store.skips(), store.setting("welcome"), store.isLiked("a:2")]).toEqual([["a:2"], "done", true]);
    await store.addTo(night, song(9)); // the places go on without a gap
    await store.move(night, "a:9", 0);
    expect((await names(store))[0]).toBe("Night a:9 a:8 a:1 a:4 a:5");
  });

  it("songs that nothing in the file points to are left out", async () => {
    const name = newFile();
    const store = await open(name);
    await store.restore(text());
    expect(rows(name)[0]?.map(({ key }) => key)).toEqual(["a:1", "a:2", "a:3", "a:4"]);
  });

  it("the history takes as many as there is room for, the newest, and never pushes out the phone's own", async () => {
    time = NOW;
    const store = await open();
    for (const n of numbers(1, 197)) await store.heard(song(n));
    const old = numbers(190, 20);
    const saved = text({ songs: Object.fromEntries(old.map((n) => [`a:${n}`, facts(n)])), likes: [], playlists: [], history: old.map((n) => [`a:${n}`, n]) });
    for (let twice = 0; twice < 2; twice++) {
      expect(await store.restore(saved)).toBe(true);
      expect((await store.history()).map(({ key }) => key)).toEqual([...numbers(1, 197).reverse(), 209, 208, 207].map((n) => `a:${n}`));
    }
  });

  it("the same playlist twice is one, and two that only share their name stay two", async () => {
    const night = { name: "Night", made: 4000, songs: ["a:4", "a:1"] };
    const saved = text({ playlists: [night, { ...night, songs: ["a:5", "a:1", "a:5"] }, { name: "Night", made: 5000, songs: ["a:6"] }] });
    const store = await open();
    for (let twice = 0; twice < 2; twice++) {
      expect(await store.restore(saved)).toBe(true);
      expect(await names(store)).toEqual(["Night a:6", "Night a:4 a:1 a:5"]);
    }
  });

  it("a song that is named twice comes once", async () => {
    const store = await open();
    await store.restore(text({ likes: [["a:1", 5], ["a:2", 6], ["a:1", 7]], history: [["a:1", 5], ["a:1", 4]] }));
    expect([(await store.likes()).map(({ key }) => key), (await store.history()).length]).toEqual([["a:1", "a:2"], 1]);
  });

  it("times that are still to come become now, or such a song would be the newest for years", async () => {
    time = NOW;
    const store = await open();
    const later = NOW + 1e10;
    const saved = text({ likes: [["a:1", later], ["a:2", later + 1], ["a:3", 5]], history: [["a:3", Number.MAX_SAFE_INTEGER]], playlists: [{ name: "Night", made: later, songs: ["a:4"] }, { name: "Night", made: later + 1, songs: ["a:5"] }] });
    for (let twice = 0; twice < 2; twice++) {
      expect(await store.restore(saved)).toBe(true);
      expect(await store.times?.()).toEqual({ liked: new Map([["a:1", NOW], ["a:2", NOW], ["a:3", 5]]), heard: new Map([["a:3", NOW]]) });
      expect((await store.playlists()).map(({ made, count }) => [made, count])).toEqual([[NOW, 1], [NOW, 1]]);
      time += 1000;
    }
    time = NOW + 5000;
    await store.like(song(9));
    expect((await store.likes()).map(({ key }) => key)).toEqual(["a:9", "a:2", "a:1", "a:3"]);
  });

  it("long texts are cut at 300 letters, and what a database cannot keep goes", async () => {
    const strange = `${"x".repeat(299)}🎵 and more`;
    const saved = text({
      songs: { "a:1": { title: strange, singers: Array(60).fill("ம".repeat(400)) as string[], film: "a\0b\ud83dc", year: 9999, language: "bho" } },
      likes: [["a:1", 1]], history: [], playlists: [{ name: strange, made: 1, songs: ["a:1"] }, { name: "", made: 2, songs: [] }],
    });
    const store = await open();
    for (let twice = 0; twice < 2; twice++) {
      expect(await store.restore(saved)).toBe(true);
      expect(await store.likes()).toEqual([{ key: "a:1", title: "x".repeat(299), singers: Array(50).fill("ம".repeat(300)), film: "abc", year: 9999, language: "bho" }]);
      expect(await names(store)).toEqual(["", `${"x".repeat(299)} a:1`]);
    }
  });

  it("names that mean something in JavaScript or in SQL are only names", async () => {
    const store = await open();
    const odd = ["__proto__", "constructor", "'); DROP TABLE songs; --", "<b>bold</b>"];
    const songs = Object.fromEntries(odd.map((title, i) => [`a:${i + 1}`, { ...facts(1), title, singers: [title], film: title }]));
    expect(await store.restore(text({ songs, history: [], playlists: odd.map((name, made) => ({ name, made, songs: ["a:1"] })) }))).toBe(true);
    expect((await store.playlists()).map(({ name }) => name)).toEqual([...odd].reverse());
    expect((await store.likes()).map(({ title }) => title)).toEqual([odd[1], odd[0]]);
    expect(({} as { title?: string }).title).toBeUndefined();
  });

  it("fields that we do not know are passed over", async () => {
    const store = await open();
    const saved = { ...file(), settings: { send: "yes" }, skips: [["a:9", 1]], songs: { ...file().songs, "a:1": { ...facts(1), cover: "https://example.com/x.jpg" } } };
    expect(await store.restore(JSON.stringify(saved))).toBe(true);
    expect([(await store.likes())[1], store.setting("send"), await store.skips()]).toEqual([song(1), undefined, []]);
  });
});

describe("a file that is not right changes nothing", () => {
  /** One phone for all of them: nobody may leave anything behind */
  const phone = (() => {
    let made: Promise<[Store, string]> | undefined;
    return () => (made ??= (async () => { const name = newFile(); return [await lived(name), name]; })());
  })();
  async function refused(...texts: string[]) {
    const [store, name] = await phone();
    const before = rows(name);
    const told = jest.fn();
    const stop = store.watch(told);
    for (const one of texts) expect([one.slice(0, 200), await store.restore(one)]).toEqual([one.slice(0, 200), false]);
    stop();
    expect(told).not.toHaveBeenCalled();
    expect(rows(name)).toEqual(before);
  }

  it("broken: no text, no JSON, or one that ends anywhere in the middle", async () => {
    const right = text();
    await refused("", " ", "null", "[]", "{}", "1", '"song-next-door"', "hello", "\0", "[".repeat(100_000), right + right, `${right}}`, ...numbers(0, right.length).map((end) => right.slice(0, end)));
    expect(await (await open()).restore(right)).toBe(true);
  });

  it("foreign: of another app, or of a newer version of ours", async () => {
    await refused(
      '{"name": "some-package", "version": "1.0.0", "dependencies": {}}',
      ...[undefined, "Song Next Door", "spotify", null, ["song-next-door"]].map((app) => JSON.stringify({ ...file(), app })),
      ...[undefined, 0, 2, 1.5, "1", null, [1]].map((format) => JSON.stringify({ ...file(), format })),
    );
  });

  it("huge: more than 5 MB, 20,000 songs or 500 playlists", async () => {
    const many = (n: number) => Object.fromEntries(numbers(1, n).map((i) => [`a:${i}`, { ...facts(1), title: "" }]));
    const lists = (n: number) => numbers(1, n).map((made) => ({ name: "", made, songs: [] }));
    const long = (letter: string, count: number) => JSON.stringify({ ...file(), more: letter.repeat(count) });
    await refused(long("x", MOST), long("ம", MOST / 2), " ".repeat(MOST * 10), text({ songs: many(20_001) }), text({ playlists: lists(501) }));
    const store = await open();
    expect(await store.restore(text({ songs: many(20_000), playlists: lists(500) }))).toBe(true);
    expect(await store.playlists()).toHaveLength(500);
  });

  const WRONG = [undefined, null, true, 0, 1, -1, 1.5, 1e300, "", "text", [], {}, ["a"], [null], [[]], [["a:1"]], [["a:1", 1, 1]], [["a:1", "1"]], [{}], { a: 1 }];
  type Any = Record<string, never>;
  const PLACES: [where: string, set: (it: Saved, value: never) => void, right: unknown[]][] = [
    ["app", (it, value) => { it.app = value; }, []],
    ["format", (it, value) => { it.format = value; }, [1]],
    ["made", (it, value) => { it.made = value; }, ["", "text"]],
    ["songs", (it, value) => { it.songs = value; }, []],
    ["a song", (it, value) => { it.songs["a:9"] = value; }, [undefined]], // undefined: without this song, that nobody asks for
    ...(["title", "film"] as const).map((name): typeof PLACES[number] => [name, (it, value) => { (it.songs["a:9"] as unknown as Any)[name] = value; }, ["", "text"]]),
    ["singers", (it, value) => { (it.songs["a:9"] as Facts).singers = value; }, [[], ["a"]]],
    ["year", (it, value) => { (it.songs["a:9"] as Facts).year = value; }, [0, 1]],
    ["language", (it, value) => { (it.songs["a:9"] as Facts).language = value; }, [""]],
    ["likes", (it, value) => { it.likes = value; }, [[]]],
    ["history", (it, value) => { it.history = value; }, [[]]],
    ["a like", (it, value) => { it.likes[1] = value; }, []],
    ["the song of a like", (it, value) => { (it.likes[1] as unknown[])[0] = value; }, []],
    ["the time of a like", (it, value) => { (it.likes[1] as unknown[])[1] = value; }, [0, 1]],
    ["the time in the history", (it, value) => { (it.history[0] as unknown[])[1] = value; }, [0, 1]],
    ["playlists", (it, value) => { it.playlists = value; }, [[]]],
    ["a playlist", (it, value) => { it.playlists[0] = value; }, []],
    ["the name of a playlist", (it, value) => { (it.playlists[0] as unknown as Any)["name"] = value; }, ["", "text"]],
    ["the time of a playlist", (it, value) => { (it.playlists[0] as unknown as Any)["made"] = value; }, [0, 1]],
    ["the songs of a playlist", (it, value) => { (it.playlists[0] as unknown as Any)["songs"] = value; }, [[]]],
    ["a song in a playlist", (it, value) => { (it.playlists[0] as unknown as { songs: unknown[] }).songs[1] = value; }, []],
  ];
  it.each(PLACES)("wrong things in the place of: %s", async (_, set, right) => {
    const texts = WRONG.map((value): [unknown, string] => { const it = file(); set(it, value as never); return [value, JSON.stringify(it)]; });
    const isRight = (value: unknown) => right.some((one) => JSON.stringify(one) === JSON.stringify(value));
    await refused(...texts.filter(([value]) => !isRight(value)).map(([, one]) => one));
    for (const [value, one] of texts) if (isRight(value)) expect([value, await (await open()).restore(one)]).toEqual([value, true]);
  });

  it("wrong keys, languages and years, and songs that the file does not have", async () => {
    const key = (name: string) => `{"app":"song-next-door","format":1,"made":"","songs":{${JSON.stringify(name)}:${JSON.stringify(facts(1))}},"likes":[],"history":[],"playlists":[]}`;
    await refused(
      ...["", "a:", "a:0", "a:01", "a:-1", "a:1.5", "a:1e3", "a:1 ", " a:1", "a:1\n", "A:1", "b:1", "1", "a:12345678901234567890", "a:१", "o:", "o:short", "o:TEST000001", "o:test0000012", "o:../../../x", "__proto__", "constructor"].map(key),
      ...["h", "hind", "HI", "h1", "hi,ta", "hi\n", "__proto__"].map((language) => text({ songs: { ...file().songs, "a:9": { ...facts(9), language } } })),
      text({ songs: { ...file().songs, "a:9": { ...facts(9), year: 10_000 } } }),
      text({ likes: [["a:10", 1]] }), text({ history: [["a:10", 1]] }), text({ playlists: [{ name: "Night", made: 1, songs: ["a:1", "a:10"] }] }), text({ likes: [["toString", 1]] }),
    );
    for (const right of ["a:1", "a:123456789012345", "o:test000001"]) expect([right, await (await open()).restore(key(right))]).toEqual([right, true]);
  });

  it("a phone that cannot store it says so, and has nothing of it", async () => {
    const [store, name] = await phone();
    const before = rows(name);
    const db = new DatabaseSync(name);
    db.exec("CREATE TRIGGER full BEFORE INSERT ON playlist_songs BEGIN SELECT RAISE(ABORT, 'database or disk is full'); END");
    // Not the answer "this is not a saved library": the file is right, and must not be thrown away
    await expect(store.restore(text())).rejects.toThrow("disk is full");
    expect([rows(name), store.isLiked("a:2")]).toEqual([before, true]);
    db.exec("DROP TRIGGER full");
    db.close();
    expect(await store.restore(text())).toBe(true);
  });
});

it("all our songs, each of them liked and in a playlist, are saved and restored within seconds, and no language is refused", async () => {
  time = NOW;
  const { shop, places } = await openLibrary(builtIn());
  const songs: Kept[] = shop.songs.map((_, row) => {
    const { id, title, singers, film, year, language } = shop.song(row);
    return { key: `a:${id}` as Key, title, singers: singers.map((k) => places.singers[k] ?? ""), film: places.films[film] ?? "", year, language };
  });
  expect(songs.length).toBeGreaterThan(5000);
  const keys = songs.map(({ key }) => key);
  const saved = text({ songs: Object.fromEntries(songs.map(({ key, ...rest }) => [key, rest])), likes: keys.map((key, i) => [key, i]), history: [], playlists: [{ name: "All", made: 1, songs: keys }] });
  const from = performance.now();
  const store = await open();
  expect(await store.restore(saved)).toBe(true);
  expect(await store.save()).toHaveLength(saved.length);
  expect(await store.restore(await store.save())).toBe(true);
  const took = performance.now() - from;
  expect(await store.likes()).toEqual(songs.toReversed());
  expect((await store.playlists())[0]?.count).toBe(songs.length);
  if (process.env["SHOW_TIMES"]) console.log(`${songs.length} songs, ${saved.length} letters, ${Math.round(took)} ms`);
  expect(took).toBeLessThan(10_000);
}, 60_000);
