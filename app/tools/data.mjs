// Writes src/data.ts, and the examples for the self-check page. Run it with: npm run data
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "../..");
const read = (name) => JSON.parse(readFileSync(path.join(root, name), "utf8"));
const { version } = read("site/public/data/version.json");
const data = `site/public/data/${version}`;
const songs = read(`${data}/songs.json`);
// The same as NOT_JUDGED and buttonLanguages in words.ts, which Node cannot load by itself. A test compares them.
const NOT_JUDGED = ["bh", "gu"];
const languages = Object.entries(songs.languages).filter(([code]) => code && !NOT_JUDGED.includes(code) && songs.songs.filter((song) => song[5] === code).length >= 20);

writeFileSync(path.join(import.meta.dirname, "../src/data.ts"), `// Written by tools/data.mjs. Do not change it by hand.
import type { SongFile } from "./shared.ts";

export const BUILT_IN = "${version}";
export const MADE = "${songs.made}";
/** Languages with a button of their own, most songs first. Welcome and Search show them before the songs are open. */
export const LANGUAGES: [code: string, name: string][] = ${JSON.stringify(languages)};
export const builtIn = (): SongFile => require("../../${data}/songs.json") as SongFile;
`);

// The lists of next songs that the examples need: those of every song in a visit
const { cases, chart } = read("check/next.json");
const next = {};
for (const id of new Set(cases.flatMap((c) => c.visit))) {
  const list = read(`${data}/next/${id % 256}.json`)[id];
  if (list) next[id] = list;
}
const examples = { fold: read("check/fold.json").cases, search: read("check/search.json").cases, chart, cases, next };
writeFileSync(path.join(import.meta.dirname, "../src/selfcheck/examples.json"), JSON.stringify(examples));
