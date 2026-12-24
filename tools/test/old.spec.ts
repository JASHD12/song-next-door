import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";
import { clean } from "../old.ts";
import { empty, RULES } from "../youtube.ts";

const DAY = 86_400_000, NOW = Date.parse("2026-12-24T12:00:00Z");
const day = (ago: number) => new Date(NOW - ago * DAY).toISOString().slice(0, 10);
let root = "", raw = "", list = "";
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "song-old-"));
  raw = path.join(root, "raw/youtube");
  list = path.join(root, "site/public/data/videos.json");
  for (const folder of [raw, path.dirname(list)]) mkdirSync(folder, { recursive: true });
});
afterEach(() => rmSync(root, { recursive: true, force: true }));
const run = () => { const said: string[] = []; clean(root, NOW, (line) => said.push(line)); return said.join("\n"); };

const video = (at: string) => ({ id: "x", film: true, singer: true, loose: false, kind: "topic", channel: "UC", at });
/** The folder as a run left it so many days ago */
const leave = (ago: number) => {
  writeFileSync(path.join(raw, "state.json"), JSON.stringify({ ...empty("v"), channels: { UC: { at: day(ago), done: true, uploads: 1, songs: 1 } }, searched: { 1: day(ago), 2: day(ago) }, found: { 1: [video(day(ago))] } }));
  writeFileSync(path.join(raw, "check.tsv"), "titles of YouTube");
  utimesSync(path.join(raw, "check.tsv"), (NOW - ago * DAY) / 1000, (NOW - ago * DAY) / 1000);
  writeFileSync(list, JSON.stringify({ version: "v", made: day(ago), videos: ["x"] }));
};

it("nobody made a list for a month: everything from YouTube goes from the owner's computer, and what we did ourselves stays", () => {
  leave(31);
  const said = run();
  expect(said).toContain("raw/youtube/check.tsv");
  expect(said).toContain("site/public/data/videos.json");
  expect([existsSync(path.join(raw, "check.tsv")), existsSync(list)]).toEqual([false, false]);
  // Song 1 is open again, because its video is gone. Song 2 was looked for in vain.
  expect(JSON.parse(readFileSync(path.join(raw, "state.json"), "utf8"))).toMatchObject({ rules: RULES, channels: {}, found: {}, searched: { 2: day(31) } });
  expect(JSON.parse(readFileSync(path.join(raw, "state.json"), "utf8")).searched).not.toHaveProperty("1");
  expect(run()).toBe("");
});

it("what is younger stays as it is", () => {
  leave(19);
  const before = readFileSync(path.join(raw, "state.json"), "utf8");
  expect(run()).toBe("");
  expect(readFileSync(path.join(raw, "state.json"), "utf8")).toBe(before);
  expect([existsSync(path.join(raw, "check.tsv")), existsSync(list)]).toEqual([true, true]);
});

it("broken and half files go, and an empty computer is fine", () => {
  writeFileSync(path.join(raw, "state.json"), "{ half");
  writeFileSync(path.join(raw, "state.json.new"), "{");
  writeFileSync(list, "{}");
  run();
  expect(readdirSync(raw)).toEqual([]);
  expect(existsSync(list)).toBe(false);
  rmSync(path.join(root, "raw"), { recursive: true });
  expect(run()).toBe("");
});
