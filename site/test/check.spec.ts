// The website must give the same answers as the Python engine, for every fixed example in check/.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fold } from "../src/fold.ts";
import { addChart, openLibrary } from "../src/library.ts";
import { five, picks, type Next } from "../src/rank.ts";
import type { ChartSong, NextFile, SongFile } from "../src/types.ts";

const root = path.join(import.meta.dirname, "../..");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(root, name), "utf8")) as T;

interface NextCase {
  chart: boolean;
  visit: number[];
  skipped: number[];
  shown: number[];
  luck: number;
  picks: [id: number, reason: number, because: number][];
  cards: [id: number, reason: number, because: number, src: string][];
}

const version = read<{ version: string }>("site/public/data/version.json").version;
const folds = read<{ version: string; cases: [string, string][] }>("check/fold.json");
const searches = read<{ version: string; cases: [string, number[]][] }>("check/search.json");
const nexts = read<{ version: string; chart: ChartSong[]; chart_rows: unknown[]; chart_next: [id: number, score: number, reason: number][][]; cases: NextCase[] }>("check/next.json");

async function library() {
  const lib = await openLibrary(read<SongFile>(`site/public/data/${version}/songs.json`));
  for (let n = 0; n < 256; n++) {
    for (const [id, found] of Object.entries(read<NextFile>(`site/public/data/${version}/next/${n}.json`))) {
      lib.shop.next.set(lib.shop.rowOf.get(Number(id)) ?? -1, found as Next[]);
    }
  }
  return lib;
}

describe("same answers as the engine", async () => {
  const lib = await library();
  const { shop, index, places } = lib;
  const id = (row: number) => (row < 0 ? -1 : shop.song(row).id);
  const row = (n: number) => shop.rowOf.get(n) ?? -1;
  const same = (cases: NextCase[]) => {
    for (const c of cases) {
      const [visit, skipped, shown] = [c.visit.map(row), c.skipped.map(row), c.shown.map(row)];
      expect(picks(shop, visit, skipped, shown).map((p) => [id(p.row), p.reason, id(p.because)]), JSON.stringify(c.visit)).toEqual(c.picks);
      expect(five(shop, visit, skipped, shown, c.luck).map((p) => [id(p.row), p.reason, id(p.because), p.src])).toEqual(c.cards);
    }
    expect(cases.length).toBeGreaterThan(100);
  };

  it("all files belong to one data version", () => {
    expect([folds.version, searches.version, nexts.version, lib.file.version]).toEqual([version, version, version, version]);
  });
  it("spellings", () => {
    for (const [text, folded] of folds.cases) expect(fold(text), text).toBe(folded);
  });
  it("search", () => {
    for (const [text, ids] of searches.cases) expect(index.find(text).map(id), text).toEqual(ids);
  });
  it("next songs", () => same(nexts.cases.filter((c) => !c.chart)));
  // Must stay last: it adds the chart songs to the shop.
  it("next songs when the chart has new ones", () => {
    const added = addChart(lib, nexts.chart);
    const rows = shop.songs.slice(shop.shipped);
    expect(rows.map((s) => [s.id, s.title, s.film < 0 ? "" : places.films[s.film], s.singers.map((k) => places.singers[k]), s.year, s.language, Number(s.explicit)])).toEqual(nexts.chart_rows);
    const next = rows.map((s) => (shop.next.get(row(s.id)) ?? []).slice(0, 30).map(([r, points, why]) => [id(r), points, why]));
    expect(next).toEqual(nexts.chart_next);
    same(nexts.cases.filter((c) => c.chart));
    // Search finds them by title and by film, and still finds the others.
    expect(added.length).toBeGreaterThan(3);
    for (const r of added) expect(index.find(shop.song(r).title), shop.song(r).title).toContain(r);
    expect(index.find("test film").map(id)).toContain(1);
    expect(index.find("tumhi ho").map(id)[0]).toBe(1073359419);
  });
});
