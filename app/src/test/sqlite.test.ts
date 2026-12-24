import { expect, it, jest } from "@jest/globals";
import { openDatabaseAsync } from "expo-sqlite";

jest.mock("expo-sqlite", () => require("./sqlite.ts"));

it("a database for tests: values, foreign keys, and a transaction that fails leaves nothing", async () => {
  const db = await openDatabaseAsync(":memory:");
  await db.execAsync("PRAGMA foreign_keys = ON; CREATE TABLE songs (key TEXT PRIMARY KEY, title TEXT NOT NULL); CREATE TABLE likes (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);");
  await db.runAsync("INSERT INTO songs VALUES (?, ?)", "a:1", "One");
  await expect(db.runAsync("INSERT INTO likes VALUES (?, ?)", "a:2", 5)).rejects.toThrow(/FOREIGN KEY/);
  await expect(db.withTransactionAsync(async () => { await db.runAsync("INSERT INTO likes VALUES (?, ?)", "a:1", 5); throw new Error("stop"); })).rejects.toThrow("stop");
  expect(await db.getAllAsync("SELECT * FROM likes")).toEqual([]);
  expect(await db.getFirstAsync("SELECT title FROM songs WHERE key = ?", "a:1")).toEqual({ title: "One" });
});
