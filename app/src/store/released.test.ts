// Test 22 of HANDOVER-APP.md: a library of every released version opens in today's app, with everything in it.
// released/1.db was written by the app with the first tables. Whoever adds a step to tables.ts adds the next file, before the release:
//   MAKE_DATABASE=1 npx jest src/store/released.test.ts      writes the file of today's version, if there is none yet
// A file that is there never changes again: there are phones with such a library.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, beforeAll, expect, it, jest } from "@jest/globals";
import { openDatabaseAsync } from "expo-sqlite";
import type { Kept, Store } from "../contracts.ts";
import { openStore } from "./store.ts";
import { Newer, prepare, STEPS } from "./tables.ts";

jest.mock("expo-sqlite", () => require("../test/sqlite.ts"));

const BEGIN = Date.UTC(2027, 1, 1, 10);
const HOUR = 60 * 60 * 1000;
const released = path.join(__dirname, "released");
const folder = mkdtempSync(path.join(tmpdir(), "released-"));
afterAll(() => rmSync(folder, { recursive: true }));

const SONGS: Kept[] = [
  { key: "a:1073359419", title: "Tum Hi Ho", singers: ["Arijit Singh"], film: "Aashiqui 2", year: 2013, language: "hi" },
  { key: "a:1002", title: "முன்பே வா", singers: ["Asha", "O'Brien's \"Best\""], film: "", year: 0, language: "ta" },
  { key: "a:1003", title: "Only Skipped 🎵", singers: ["Bela"], film: "Big Film", year: 1999, language: "" },
  { key: "o:test000001", title: "Own Song", singers: ["Farah"], film: "", year: 2026, language: "en" },
];
const [hum, tamil, skipped, own] = SONGS as [Kept, Kept, Kept, Kept];

/** Something in every table. It never changes either: all files are filled with it */
async function fill(file: string): Promise<void> {
  let time = BEGIN;
  const store = await openStore(file, () => time);
  const later = () => { time += HOUR; };
  for (const song of [hum, tamil, own]) { await store.like(song); later(); }
  for (const song of [own, hum]) { await store.heard(song); later(); }
  await store.skip(skipped);
  const night = await store.makePlaylist("Night");
  later();
  await store.makePlaylist("Empty");
  for (const song of [hum, own, tamil]) await store.addTo(night, song);
  await store.move(night, tamil.key, 0);
  await store.set("languages", "hi,ta");
  await store.set("visit", '{"songs":[1002],"tap":1}');
}

async function everythingIsThere(store: Store): Promise<void> {
  expect([store.trouble, await store.likes(), await store.history(), await store.skips()]).toEqual([undefined, [own, tamil, hum], [hum, own], [skipped.key]]);
  expect(await store.times?.()).toEqual({ liked: new Map([[hum.key, BEGIN], [tamil.key, BEGIN + HOUR], [own.key, BEGIN + 2 * HOUR]]), heard: new Map([[own.key, BEGIN + 3 * HOUR], [hum.key, BEGIN + 4 * HOUR]]) });
  const lists = await store.playlists();
  expect(lists.map(({ name, made, count }) => [name, made, count])).toEqual([["Empty", BEGIN + 6 * HOUR, 0], ["Night", BEGIN + 5 * HOUR, 3]]);
  expect((await store.playlist(lists[1]?.id ?? 0))?.songs).toEqual([tamil, hum, own]);
  expect([store.setting("languages"), store.setting("visit"), store.isLiked(tamil.key), await store.find(skipped.key)]).toEqual(["hi,ta", '{"songs":[1002],"tap":1}', true, skipped]);
}

beforeAll(async () => {
  const today = path.join(released, `${STEPS.length}.db`);
  if (!process.env["MAKE_DATABASE"] || existsSync(today)) return;
  const made = path.join(folder, "made.db");
  const db = new DatabaseSync(made);
  db.exec("PRAGMA page_size = 1024; VACUUM"); // a smaller file for git. Phones have pages of 4096
  db.close();
  await fill(made);
  mkdirSync(released, { recursive: true });
  copyFileSync(made, today);
});

it("there is a file of every version", () => {
  expect(readdirSync(released).sort()).toEqual(STEPS.map((_, i) => `${i + 1}.db`).sort());
});

it.each(STEPS.map((_, i) => i + 1))("the library of version %i opens with everything in it, and goes on", async (version) => {
  const file = path.join(folder, `${version}.db`);
  copyFileSync(path.join(released, `${version}.db`), file);
  const before = new DatabaseSync(file);
  expect(before.prepare("PRAGMA user_version").get()).toEqual({ user_version: version });
  before.close();
  const now = () => BEGIN + 24 * HOUR;
  await everythingIsThere(await openStore(file, now));
  const store = await openStore(file, now); // now with all steps behind it
  await everythingIsThere(store);
  await store.unlike(own.key);
  await store.takeOut((await store.playlists())[1]?.id ?? 0, own.key);
  await store.clearHistory();
  expect([await store.find(own.key), (await store.likes()).length]).toEqual([null, 2]);
});

it("version 1 has exactly the tables of the handover", () => {
  const db = new DatabaseSync(path.join(released, "1.db"), { readOnly: true });
  const tables = db.prepare("SELECT sql FROM sqlite_schema WHERE type = 'table'").all().map(({ sql }) => `${String(sql)};`);
  db.close();
  const handover = readFileSync(path.join(__dirname, "../../../HANDOVER-APP.md"), "utf8");
  expect(tables).toHaveLength(7);
  for (const table of tables) expect(handover).toContain(table);
});

it("a later step is taken once, all of it or nothing, and an older app leaves that library alone", async () => {
  const file = path.join(folder, "steps.db");
  await fill(file);
  const look = () => { const db = new DatabaseSync(file); try { return [db.prepare("PRAGMA user_version").get()?.["user_version"], db.prepare("SELECT count(*) AS n FROM playlist_songs").get()?.["n"], db.prepare("SELECT name FROM sqlite_schema WHERE name = 'plays'").all().length]; } finally { db.close(); } };
  const open = async (steps: readonly string[]) => { const db = await openDatabaseAsync(file); try { await prepare(db, steps); } finally { await db.closeAsync(); } };
  // Building a table anew must not delete what points to it
  const second = `CREATE TABLE plays (key TEXT PRIMARY KEY); CREATE TABLE fresh (id INTEGER PRIMARY KEY, name TEXT NOT NULL, made INTEGER NOT NULL, colour INTEGER);
    INSERT INTO fresh SELECT id, name, made, 1 FROM playlists; DROP TABLE playlists; ALTER TABLE fresh RENAME TO playlists;`;
  await expect(open([...STEPS, `${second} INSERT INTO nowhere VALUES (1);`])).rejects.toThrow("no such table");
  expect(look()).toEqual([STEPS.length, 3, 0]);
  for (let twice = 0; twice < 2; twice++) {
    await open([...STEPS, second]);
    expect(look()).toEqual([STEPS.length + 1, 3, 1]);
  }
  const bytes = readFileSync(file);
  await expect(open(STEPS)).rejects.toThrow(Newer);
  expect(readFileSync(file).equals(bytes)).toBe(true);
});
