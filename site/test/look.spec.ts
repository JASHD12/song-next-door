// How titles are painted on their walls, and which colour a wall gets. Section 7.7 of HANDOVER.md.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dividable } from "../src/art.tsx";
import { sign } from "../src/sign.ts";
import { ROOM } from "../src/song.tsx";
import type { SongFile } from "../src/types.ts";
import { COLOURS, Paint } from "../src/wall.ts";

const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
const data = new URL("../public/data/", import.meta.url);
const version = readdirSync(data).find((name) => !name.includes("."));
const { songs } = JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile;

/** What stands before a :has() and hangs on a part of the page that every letter typed into the search changes: the whole page, or what each line of a list has */
const DEAR = /^(:|(html|body|main|\*|#app|\.(line|facts|name|found))(?![\w-]))/;
/** The simple selectors with :has() in this style sheet that the browser would work out anew with every letter */
const dear = (sheet: string): string[] => [...sheet.replace(/\/\*[^]*?\*\//g, "").matchAll(/([^{};]+)\{/g)].flatMap(([, rule = ""]) => {
  const all = [""];
  let depth = 0;
  for (const c of rule.trim()) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (!depth && /[\s,>+~]/.test(c)) all.push("");
    else all[all.length - 1] += c;
  }
  return all.filter((one) => one.includes(":has(") && !rule.trim().startsWith("@") && DEAR.test(one));
});
describe("no :has() makes typing slow: classes on <html> say what is on the page, see on-root.ts", () => {
  const folder = new URL("../src/", import.meta.url);
  for (const name of readdirSync(folder).filter((name) => name.endsWith(".css"))) it(name, () => expect(dear(readFileSync(new URL(name, folder), "utf8"))).toEqual([]));
  it("whatever the style sheet leaves room for says that it is there", () => {
    const missing = readdirSync(folder).filter((name) => name.endsWith(".tsx")).flatMap((name) => {
      const code = readFileSync(new URL(name, folder), "utf8");
      return Object.entries({ stay: "bar", onward: "onward", queue: "queue" }).filter(([part, says]) => new RegExp(`class=("|{[^}>]*["\`])${part}[" \`]`).test(code) && !code.includes(`useOnRoot("${says}")`)).map(([part]) => `${name}: ${part}`);
    });
    expect(missing).toEqual([]);
  });
  it("the look for them finds what it must, and leaves the others alone", () => {
    const bad = ["html:has(.stay)", ":root:has(.dock)", "body:has(.queue)", "#app:has(.keep)", "main:has(> .notice)", "html.light:not(:has(.keep))", ".facts:has(.explicit)", ":has(.x)", "*:has(b)"];
    expect(dear(bad.map((one) => `${one} .a > b { top: 0; }`).join("\n"))).toEqual(bad);
    expect(dear("@media (min-width: 1rem) { a, html:has(.a > b, i) p { top: 0; } }")).toEqual(["html:has(.a > b, i)"]);
    expect(dear(".card .choices:has(.dots) { top: 0; } main .shared:not(:has(> ol)) { top: 0; } /* html:has(b) { */")).toEqual([]);
  });
});

describe("a title on its wall", () => {
  const read = (classes: string) => { const [, stretch, size] = /^w(\d+) s([\d-]+)$/.exec(classes) ?? []; return { stretch: Number(stretch), size: Number(size?.replace("-", ".")) }; };
  it("short ones get wide letters, long ones narrow and smaller ones", () => {
    const [short, long] = [read(sign("Husn", ROOM.next)), read(sign("Teri Baaton Mein Aisa Uljha Jiya Title Song", ROOM.next))];
    expect(short.stretch).toBeGreaterThan(long.stretch);
    expect(short.size).toBeGreaterThan(long.size);
  });
  it("a wall with more room gets larger letters", () => expect(read(sign("Tum Hi Ho", 0.4)).size).toBeGreaterThan(read(sign("Tum Hi Ho", 0.1)).size));
  it("letters of other alphabets and a title without letters do no harm", () => {
    for (const title of ["आओ हुज़ूर तुमको", "", "...", "ಚಿನ್ನ"]) expect(sign(title, ROOM.song)).toMatch(/^w\d+ s[\d-]+$/);
  });
  it("the style sheet has a size and a width for every title that we have, on every wall", () => {
    const missing = new Set<string>();
    for (const [, title] of songs) for (const room of Object.values(ROOM)) {
      const [width, size] = sign(title, room).split(" ");
      if (!css.includes(`.${width} {`)) missing.add(`${width}`);
      if (!css.includes(`.${size}{`)) missing.add(`${size} for ${title}`);
    }
    expect([...missing]).toEqual([]);
  });
});

describe("the colour of a wall", () => {
  const song = (id: number, film = -1) => ({ id, film });
  it("songs from one film share it, and others on the page have another one", () => {
    const paint = new Paint();
    expect(paint.page([song(1, 3), song(2, 9), song(3, 3), song(4)]).map((c, _, all) => all.indexOf(c))).toEqual([0, 1, 0, 3]);
    for (let i = 0; i < 500; i++) {
      const page = [0, 1, 2, 3, 4, 5].map((k) => song(i * 7 + k * k, (i * k) % 5 ? (i * k) % 13 : -1));
      const colours = paint.page(page);
      page.forEach((a, x) => page.forEach((b, y) => {
        if (x < y) expect(colours[x] === colours[y], `${i}: ${x} and ${y}`).toBe(a.film >= 0 && a.film === b.film);
      }));
    }
  });
  it("a house keeps its colour when the visitor goes there", () => {
    const paint = new Paint();
    const before = paint.page([song(0, 1), song(0, 7), song(0, 13)]); // three films that would all like the same colour
    expect(paint.page([song(5, 13)])).toEqual([before[2]]);
  });
  it("there are never more colours than the style sheet has", () => {
    const colours = new Paint().page(Array.from({ length: 50 }, (_, i) => song(i, i)));
    expect(Math.max(...colours)).toBe(COLOURS - 1);
    for (let c = 0; c < COLOURS; c++) expect(css.split(`.c${c} { --wall:`)).toHaveLength(3); // by day and by night
  });
});

it("a long name may be divided near its middle, where it can be spoken, and a short one never", () => {
  const seen = (name: string) => dividable(name).replaceAll("\u00ad", "-");
  expect(["S. P. Balasubrahmanyam", "Anirudh Ravichander", "M.S. Subbulakshmi", "Radha Vishwanathan", "Arijit Singh", "Sukhwinder Singh"].map(seen)).toEqual(
    ["S. P. Balasubrah-manyam", "Anirudh Ravichan-der", "M.S. Subbu-lakshmi", "Radha Vishwa-nathan", "Arijit Singh", "Sukhwinder Singh"]);
});
