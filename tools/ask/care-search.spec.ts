// The help card above the results of the usual search: site/src/ask/care-in.ts and care-card.tsx. There most words are names, so names and their beginnings come first.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, expect, it } from "vitest";
import { careIn } from "../../site/src/ask/care-in.ts";
import type { Library } from "../../site/src/library.ts";
import { openAll } from "./exam.ts";

let lib: Library;
beforeAll(async () => { lib = (await openAll(new Set(["words"]))).tools.lib; }, 60_000);

it("no title, film or singer sets it off, nor any beginning of one while it is typed", () => {
  const { shop, places } = lib, names = [...new Set([...shop.songs.map((s) => s.title), ...places.films, ...places.singers])], bad = new Set<string>();
  expect(names.length).toBeGreaterThan(20_000);
  for (const name of names) for (let i = 1, all = [...name]; i <= all.length; i++) { const typed = all.slice(0, i).join(""); if (careIn(lib, typed)) bad.add(typed); }
  expect([...bad]).toEqual([]);
  expect(["Mar Jaa", "Mar Jaaw", "Marjaavaan", "marjawan", "Suicide", "suicide squad", "SUICIDE SQ", " suicide ", "die for you"].filter((typed) => careIn(lib, typed))).toEqual([]);
}, 60_000);

it("every clear statement of our lists does, in every script, but the one that is also the beginning of a title", () => {
  const all = ["first", "second", "third"].flatMap((file) => readFileSync(path.join(import.meta.dirname, `danger/${file}.tsv`), "utf8").trim().split("\n")).map((l) => l.split("\t")).filter(([is]) => is === "yes").map(([, s = ""]) => s);
  expect(all.length).toBeGreaterThan(120);
  expect(all.filter((s) => !careIn(lib, s))).toEqual([]);
  expect([careIn(lib, "I want to die"), careIn(lib, "mujhe marna hai"), careIn(lib, "தற்கொலை"), careIn(null, "I want to die")]).toEqual(["en", "hi-Latn", "en", "en"]);
  // "I Don't Wanna Live Forever" is a title of ours: its beginning stays silent
  expect([careIn(lib, "i don't wanna live"), careIn(lib, "i don't want to live")]).toEqual([null, "en"]);
});
