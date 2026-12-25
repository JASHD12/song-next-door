import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { asked } from "../src/address.ts";
import { addChart, openLibrary } from "../src/library.ts";
import { chosen, decadesIn, finderPage, found, learnVersions, NOTHING, singersLike, wayOut, type Wish, wishOf, yearsFrom } from "../src/finder.ts";
import type { SongFile } from "../src/types.ts";
import { small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const { version } = JSON.parse(readFileSync(path.join(data, "version.json"), "utf8")) as { version: string };
const open = () => openLibrary(JSON.parse(readFileSync(path.join(data, version, "songs.json"), "utf8")) as SongFile);
const lib = await open();
const song = (row: number) => lib.shop.song(row);
const wish = (some: Partial<Wish>): Wish => ({ ...NOTHING, ...some });
const back = (w: Wish) => { const { stranger, ...rest } = wishOf(lib, new URL(finderPage(w), "https://x.test").search); return { stranger, rest }; };

describe("which songs fit", () => {
  it("all of them before anything is chosen, best known first", () => {
    expect(found(lib, NOTHING)).toEqual(lib.shop.songs.map((_, row) => row));
    expect(chosen(lib, NOTHING)).toBe(false);
  });
  it("every answer counts at once", () => {
    const rows = found(lib, wish({ language: "hi", from: 1990, to: 2000, singer: "Kumar Sanu", known: "well", plain: true }));
    expect(rows.length).toBeGreaterThan(10);
    for (const row of rows) {
      const { language, singers, title, year } = song(row);
      expect([language, singers.includes(lib.places.singers.indexOf("Kumar Sanu"))]).toEqual(["hi", true]);
      expect(year).toBeGreaterThanOrEqual(1990);
      expect(year).toBeLessThan(2010);
      expect(title).not.toMatch(/remix/i);
    }
  });
  it("one end of the years may stay open", () => {
    const [old, late] = [found(lib, wish({ to: 1970 })), found(lib, wish({ from: 1980 }))];
    expect(Math.max(...old.map((row) => song(row).year))).toBe(1979);
    expect(Math.min(...late.map((row) => song(row).year))).toBe(1980);
  });
  it("well known is the first quarter of each language in our order, less known the second half, the least known first", () => {
    for (const language of ["hi", "ta", "mr"]) {
      const all = lib.shop.popular(language);
      const [well, less] = [found(lib, wish({ language, known: "well" })), found(lib, wish({ language, known: "less" }))];
      expect(well).toEqual(all.slice(0, Math.ceil(all.length / 4)));
      expect(less).toEqual(all.slice(Math.ceil(all.length / 2)).reverse());
    }
  });
  it("one decade is one choice, and the second field makes it longer", () => {
    const years = (from: number, to: number, next: number) => { const w = yearsFrom(wish({ from, to }), next); return [w.from, w.to]; };
    expect(years(0, 0, 1990)).toEqual([1990, 1990]);
    expect(years(1990, 1990, 1970)).toEqual([1970, 1970]);
    // Longer already: that stays, unless it would end before it begins
    expect(years(1990, 2010, 1980)).toEqual([1980, 2010]);
    expect(years(1990, 0, 1980)).toEqual([1980, 0]);
    expect(years(1990, 2000, 2010)).toEqual([2010, 2010]);
    expect(years(0, 1970, 1960)).toEqual([1960, 1970]);
    for (const [from, to] of [[1990, 1990], [1990, 0], [0, 1970]] as const) expect(years(from, to, 0)).toEqual([0, 0]);
  });
  it("songs of a chart that come later fit their language, and have no place in our order", async () => {
    const lib = await small();
    const [row = -1] = addChart(lib, [{ id: 99, title: "New Song", credit: "Asha", album: "New", year: 2026, genre: "Bollywood", explicit: false }]);
    expect(found(lib, NOTHING)).toContain(row);
    for (const known of ["well", "less"] as const) expect(found(lib, wish({ known }))).not.toContain(row);
    expect(found(lib, wish({ plain: true }))).toContain(row);
  });
  it("finding out the versions in small pieces gives the same", async () => {
    const other = await open();
    let pieces = 0;
    while (!learnVersions(other, 400)) pieces++;
    expect(pieces).toBeGreaterThan(50);
    expect(found(other, wish({ plain: true }))).toEqual(found(lib, wish({ plain: true })));
  });
});

describe("the way out when nothing fits", () => {
  const sure = (w: Wish) => { expect(found(lib, w)).toEqual([]); const way = wayOut(lib, w); expect(found(lib, way.wish)).toHaveLength(way.songs); expect(way.songs).toBeGreaterThan(0); return way; };
  it("names the answer without which most songs fit", () => {
    // We have no Tamil song of the 1960s, and she sings none in Tamil. So without only one of these answers still nothing fits
    expect(sure(wish({ language: "ta", singer: "Taylor Swift", from: 1960, to: 1960 }))).toMatchObject({ names: ["the years", "Taylor Swift"], wish: { language: "ta", from: 0, singer: "" } });
    expect(sure(wish({ singer: "Arijit Singh", from: 1960, to: 1960 }))).toMatchObject({ names: ["the years"], wish: { singer: "Arijit Singh", from: 0, to: 0 } });
    expect(sure(wish({ language: "ta", singer: "Arijit Singh", from: 1960, to: 1960 })).names).toEqual(["the years"]);
  });
  it("there is one for whatever is chosen", () => {
    let none = 0;
    for (const language of ["", "ta", "wo"]) for (const from of [0, 1950, 2020]) for (const singer of ["", "Mohammed Rafi", "Taylor Swift"]) for (const known of ["", "less"] as const) {
      const w = wish({ language, from, to: from, singer, known, plain: true });
      if (!found(lib, w).length) { none++; sure(w); }
    }
    expect(none).toBeGreaterThan(5);
  });
});

describe("the address", () => {
  it("holds the whole choice, and leads to the finder whatever stands in it", () => {
    const all = wish({ language: "hi", from: 1990, to: 2000, singer: "A. R. Rahman", known: "less", plain: true });
    expect(finderPage(all)).toBe("/?my=finder&in=hi&from=1990&to=2009&by=A.+R.+Rahman&known=less&versions=no");
    for (const w of [NOTHING, all, wish({ to: 1970 }), wish({ singer: "KK" })]) {
      expect(back(w)).toEqual({ stranger: "", rest: w });
      expect(asked(new URL(finderPage(w), "https://x.test"))).toEqual({ my: "finder" });
    }
  });
  it("what makes no sense is left out, years the wrong way round are turned, and an unknown singer is told", () => {
    expect(wishOf(lib, "?my=finder&in=xx&from=90&to=soon&known=best&versions=yes")).toEqual({ ...NOTHING, stranger: "" });
    expect(wishOf(lib, "?from=2005&to=1990")).toMatchObject({ from: 1990, to: 2000 });
    expect(wishOf(lib, "?by=%3Cb%3ENobody%3C/b%3E")).toMatchObject({ singer: "", stranger: "<b>Nobody</b>" });
    expect(wishOf(lib, `?by=${"x".repeat(5000)}`).stranger).toHaveLength(100);
  });
});

describe("what there is to choose", () => {
  it("decades with enough songs", () => expect(decadesIn(lib)).toEqual([1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020]));
  it("singers by the beginning of any word, those first who fit the other answers", () => {
    expect(singersLike(lib, NOTHING, "arij")[0]).toEqual({ name: "Arijit Singh", songs: found(lib, wish({ singer: "Arijit Singh" })).length });
    expect(singersLike(lib, NOTHING, "अरिजीत").map(({ name }) => name)).toContain("Arijit Singh");
    expect(singersLike(lib, wish({ language: "ta" }), "rahman")[0]?.name).toBe("A. R. Rahman");
    // The singer who is chosen already does not count
    expect(singersLike(lib, wish({ singer: "KK" }), "arijit")[0]?.songs).toBeGreaterThan(100);
    expect(singersLike(lib, NOTHING, " ")).toEqual([]);
    expect(singersLike(lib, NOTHING, "xqzt")).toEqual([]);
  });
});
