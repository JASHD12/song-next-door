import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { appConfig, check, checkApp, checkBranch, databaseId, setting, tryDatabaseId } from "../ready.ts";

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

it("at Cloudflare only main and the branch for tries go online, and that one only with a database of its own", () => {
  const live = ready.databaseId, own = "11111111-2222-4333-8444-555555555555", at = (branch: string | undefined, trying = own) => checkBranch({ branch, live, trying });
  for (const branch of [undefined, "main", "ask-try"]) expect(at(branch)).toEqual([]);
  expect(at("main", "<REPLACE_ME>")).toEqual([]); // the live site does not wait for it
  for (const branch of ["", "gh-pages", "ask-try-2", "Main"]) expect(at(branch)).toEqual([expect.stringContaining("only the branches")]);
  for (const id of ["", "<REPLACE_ME>", "song-next-door-try"]) expect(at("ask-try", id)).toEqual([expect.stringContaining("no database yet")]);
  expect(at("ask-try", live)).toEqual([expect.stringContaining("database of the live site")]);
  expect(tryDatabaseId(`{\n  "database_id": "${live}",\n  "previews": {\n    "database_id": "${own}"\n  }\n}`)).toBe(own);
  expect(tryDatabaseId(`{ "database_id": "${live}" }`)).toBe("");
});

const PRINT = Array.from({ length: 32 }, () => "14").join(":");
const app = {
  app: { clips: "", oldest: "2,2", id: "com.songnextdoor.app", fingerprints: PRINT, team: "ABCDE12345" },
  config: { names: ["com.songnextdoor.app", "com.songnextdoor.app"], newest: { android: 3, ios: 2 } },
  trying: [],
};

it("says nothing about an app that is finished, nor about one that is not in this copy", () => {
  expect(checkApp(app)).toEqual({ problems: [], reminders: [] });
  expect(checkApp({ ...app, config: null })).toEqual({ problems: [], reminders: [] });
  expect(checkApp({ ...app, app: { ...app.app, clips: "android,ios" } })).toEqual({ problems: [], reminders: [] });
});

it("reminds of what only the stores can give, and lets the site go online without it", () => {
  const { problems, reminders } = checkApp({ ...app, app: { ...app.app, fingerprints: "", team: "" } });
  expect(problems).toEqual([]);
  expect(reminders).toEqual([expect.stringContaining("APP_FINGERPRINTS"), expect.stringContaining("APP_TEAM")]);
  expect(checkApp({ ...app, app: { ...app.app, id: "" } })).toEqual({ problems: [], reminders: [expect.stringContaining("APP_ID")] });
});

it("stops lines about the app that make no sense", () => {
  const one = (more: object, rest: object = {}) => checkApp({ ...app, ...rest, app: { ...app.app, ...more } }).problems;
  expect(one({ clips: "yes" })).toEqual([expect.stringContaining("APP_CLIPS")]);
  expect(one({ oldest: "2" })).toEqual([expect.stringContaining("APP_OLDEST")]);
  expect(one({ fingerprints: "14:6D" })).toEqual([expect.stringContaining("APP_FINGERPRINTS")]);
  expect(one({ team: "me" })).toEqual([expect.stringContaining("APP_TEAM")]);
  // The newest builds are 3 and 2: whoever has them must not be asked for a newer one.
  expect(one({ oldest: "3,2" })).toEqual([]);
  expect(one({ oldest: "4,2" })).toEqual([expect.stringContaining("APP_OLDEST")]);
  expect(one({ oldest: "3,3" })).toEqual([expect.stringContaining("APP_OLDEST")]);
  // The names in the stores can never change, so the line here is the wrong one.
  expect(one({ id: "com.example.other" })).toEqual([expect.stringContaining("com.songnextdoor.app")]);
  expect(one({}, { config: { ...app.config, names: ["com.songnextdoor.app", "com.example.other"] } })).toEqual([expect.stringContaining("APP_ID")]);
  // Left over from a test, it would switch clips on for everybody.
  expect(one({}, { trying: ["VITE_APP_CLIPS"] })).toEqual([expect.stringContaining("VITE_APP_CLIPS")]);
});

it("reads the app's names and builds", () => {
  const source = 'android: {\n  package: "com.a.b", // never after\n  versionCode: 12, // one higher\n},\nios: { bundleIdentifier: "com.a.c", buildNumber: "7" }';
  expect(appConfig(source)).toEqual({ names: ["com.a.b", "com.a.c"], newest: { android: 12, ios: 7 } });
  expect(appConfig("")).toEqual({ names: ["", ""], newest: null });
});

const config = path.join(import.meta.dirname, "../../app/app.config.ts");
it.skipIf(!existsSync(config))("the app has the same name here and in app/app.config.ts, and its builds can be read there", () => {
  const { names, newest } = appConfig(readFileSync(config, "utf8"));
  const id = setting(readFileSync(path.join(import.meta.dirname, "../../site/src/settings.ts"), "utf8"), "APP_ID");
  expect(names).toEqual([id, id]);
  expect(newest).not.toBeNull();
});
