// Who changes the packages also renews the list of licences: node tools/licences.mjs
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import { LICENCES } from "./licences.ts";

const app = path.join(__dirname, "..");
const text = (name: string) => readFileSync(path.join(app, name), "utf8");
const words = (some: string) => some.replace(/^\uFEFF/, "").replace(/\s+/g, " ").trim();
const lock = JSON.parse(text("package-lock.json")).packages as Record<string, { version: string; license?: string; dependencies?: Record<string, string> }>;

it("the list is the one that belongs to package-lock.json", () => {
  expect(() => execFileSync(process.execPath, ["tools/licences.mjs", "--check"], { cwd: app, stdio: "pipe" })).not.toThrow();
  const known = new Set(Object.entries(lock).map(([place, { version, license }]) => `${place.split("node_modules/").at(-1)} ${version} ${license}`));
  expect(LICENCES.filter(({ name, version, licence }) => version && !known.has(`${name} ${version} ${licence}`))).toEqual([]);
});

it("every package that package.json asks for is in it, except the two that stay on the computer", () => {
  const names = new Set(LICENCES.map(({ name }) => name));
  expect(Object.keys(lock[""]?.dependencies ?? {}).filter((name) => !names.has(name)).sort()).toEqual(["expo-build-properties", "react-dom"]);
});

it("the typeface, the song data and our own licence are in it, and every text is a whole one", () => {
  const of = (start: string) => words(LICENCES.find(({ name }) => name.startsWith(start))?.text ?? "");
  expect(of("Song Next Door")).toBe(words(text("../LICENSE")));
  expect(of("Anek Latin")).toBe(words(text("../site/public/fonts/OFL.txt")));
  for (const name of ["ListenBrainz", "MusicBrainz", "Wikidata"]) expect(of(name)).toContain(name);
  expect(LICENCES.filter(({ licence, text }) => !licence || (licence === "MIT" && !/Copyright .+Permission is hereby granted.+OTHER DEALINGS IN THE SOFTWARE\.$/s.test(words(text))))).toEqual([]);
  expect(text("src/licences.ts").length).toBeLessThan(150_000);
});
