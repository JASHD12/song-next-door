import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { check, databaseId, setting } from "../ready.ts";

const ready = { contact: "https://example.com/issues", address: "https://song-next-door.example.workers.dev", databaseId: "7a1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", tracked: [], keys: [],
  videos: { version: "0123456789", made: "2026-12-24" }, version: "0123456789", now: Date.parse("2026-12-30") };

it("lets a finished site go online", () => {
  expect(check(ready)).toEqual({ problems: [], reminders: [] });
  expect(check({ ...ready, contact: "songs@example.com" }).problems).toEqual([]);
});

it("names each thing that is missing", () => {
  const one = (more: object) => check({ ...ready, ...more }).problems;
  expect(one({ contact: "" })).toEqual([expect.stringContaining("CONTACT")]);
  expect(one({ contact: "ask me" })).toEqual([expect.stringContaining("CONTACT")]);
  expect(one({ contact: 'https://x.test/"><script>' })).toEqual([expect.stringContaining("CONTACT")]);
  expect(one({ databaseId: "00000000-0000-0000-0000-000000000001" })).toEqual([expect.stringContaining("database_id")]);
  expect(one({ databaseId: "" })).toEqual([expect.stringContaining("database_id")]);
  expect(one({ tracked: ["data/plays.parquet"] })).toEqual([expect.stringContaining("data/plays.parquet")]);
  expect(one({ keys: ["docs/NOTES.md"] })).toEqual([expect.stringContaining("Google key stands in a file that git tracks: docs/NOTES.md")]);
  expect(one({ address: "https://x.workers.dev/" })).toEqual([expect.stringContaining("ADDRESS")]);
  expect(check({ ...ready, contact: "", address: "", databaseId: "", tracked: ["raw/x"] }).problems.length).toBe(3);
});

it("an empty address is only a reminder", () => {
  const { problems, reminders } = check({ ...ready, address: "" });
  expect([problems.length, reminders.length]).toEqual([0, 1]);
});

it("reminds of the list of videos when there is none, when it does not fit, and in time before it is too old", () => {
  const on = (day: string, videos: typeof ready.videos | null = ready.videos) => check({ ...ready, videos, now: Date.parse(day) });
  for (const day of ["2026-12-24", "2027-01-12"]) expect(on(day).reminders).toEqual([]);
  expect(on("2027-01-13").reminders).toEqual([expect.stringContaining("20 days old. After 30 days")]);
  expect(on("2027-01-23").reminders).toEqual([expect.stringContaining("goes online without full songs")]);
  expect(on("2026-12-24", null).reminders).toEqual([expect.stringContaining("There is no list of videos")]);
  expect(on("2026-12-24", { version: "9876543210", made: "2026-12-24" }).reminders).toEqual([expect.stringContaining("older list of songs")]);
  expect(on("2027-02-24").problems).toEqual([]); // never a reason to stop: the rest of the site is fine
});

it("reads the real files", () => {
  const read = (file: string) => readFileSync(path.join(import.meta.dirname, "../..", file), "utf8");
  expect(setting(read("site/src/settings.ts"), "NAME")).toBe("Song Next Door");
  expect(() => setting(read("site/src/settings.ts"), "CONTACT")).not.toThrow();
  expect(databaseId(read("wrangler.jsonc"))).toMatch(/^[0-9a-f-]{36}$/);
  expect(() => setting("export const CONTACT = 5;", "CONTACT")).toThrow("CONTACT");
});
