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
  // Two beginnings say it plainly when they stand alone, and as soon as somebody types on it is a title again
  expect([...bad].sort()).toEqual([...bad].filter((typed) => /^(suicide|i don['’]?t wanna live) ?$/i.test(typed)).sort());
  expect(["Mar Jaa", "Mar Jaaw", "Marjaavaan", "marjawan", "suicide s", "suicide squad", "SUICIDE SQ", "i don't wanna live f", "I Don't Wanna Live Forever", "die for you"].filter((typed) => careIn(lib, typed))).toEqual([]);
}, 60_000);

it("every clear statement of our lists does, in every script, also two that a title of ours begins with", () => {
  const all = ["first", "second", "third", "near", "said"].flatMap((file) => readFileSync(path.join(import.meta.dirname, `danger/${file}.tsv`), "utf8").trim().split("\n")).map((l) => l.split("\t")).filter(([is]) => is === "yes").map(([, s = ""]) => s);
  expect(all.length).toBeGreaterThan(120);
  expect(all.filter((s) => !careIn(lib, s))).toEqual([]);
  expect([careIn(lib, "I want to die"), careIn(lib, "mujhe marna hai"), careIn(lib, "தற்கொலை"), careIn(null, "I want to die")]).toEqual(["en", "hi-Latn", "en", "en"]);
  // "I Don't Wanna Live Forever" and "Suicide Squad" are names of ours. Alone, their beginnings bring the card all the same
  expect(["i don't wanna live", "i don’t wanna live", "i don't want to live", "Suicide", " suicide "].map((typed) => careIn(lib, typed))).toEqual(["en", "en", "en", "en", "en"]);
}, 60_000);
