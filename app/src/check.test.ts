// The app must give the same answers as the Python engine, for every fixed example in check/. The same as site/test/check.spec.ts.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, beforeAll } from "@jest/globals";
import { addChart, type ChartSong, five, fold, type Library, type Next, type NextFile, openLibrary, picks, type SongFile } from "./shared.ts";

const root = path.join(__dirname, "../..");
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

const { version } = read<{ version: string }>("site/public/data/version.json");
const folds = read<{ version: string; cases: [string, string][] }>("check/fold.json");
const searches = read<{ version: string; cases: [string, number[]][] }>("check/search.json");
const nexts = read<{ version: string; chart: ChartSong[]; cases: NextCase[] }>("check/next.json");

describe("same answers as the engine", () => {
  let lib: Library;
  const id = (row: number) => (row < 0 ? -1 : lib.shop.song(row).id);
  const row = (n: number) => lib.shop.rowOf.get(n) ?? -1;
  // One comparison for all: thousands of single ones would be slow in Jest
  const answers = (cases: NextCase[]) =>
    cases.map((c) => {
      const [visit, skipped, shown] = [c.visit.map(row), c.skipped.map(row), c.shown.map(row)];
      return {
        picks: picks(lib.shop, visit, skipped, shown).map((p) => [id(p.row), p.reason, id(p.because)]),
        cards: five(lib.shop, visit, skipped, shown, c.luck).map((p) => [id(p.row), p.reason, id(p.because), p.src]),
      };
    });
  const right = (cases: NextCase[]) => cases.map((c) => ({ picks: c.picks, cards: c.cards }));

  beforeAll(async () => {
    lib = await openLibrary(read<SongFile>(`site/public/data/${version}/songs.json`));
    for (let n = 0; n < 256; n++) {
      for (const [song, found] of Object.entries(read<NextFile>(`site/public/data/${version}/next/${n}.json`))) lib.shop.next.set(row(Number(song)), found as Next[]);
    }
  }, 60_000);

  it("all files belong to one data version", () => expect([folds.version, searches.version, nexts.version, lib.file.version]).toEqual([version, version, version, version]));
  it("spellings", () => expect(folds.cases.map(([text]) => [text, fold(text)])).toEqual(folds.cases));
  it("search", () => expect(searches.cases.map(([text]) => [text, lib.index.find(text).map(id)])).toEqual(searches.cases), 60_000);
  it("next songs", () => {
    const cases = nexts.cases.filter((c) => !c.chart);
    expect(cases.length).toBeGreaterThan(100);
    expect(answers(cases)).toEqual(right(cases));
  }, 60_000);
  // Must stay last: it adds the chart songs.
  it("next songs when the chart has new ones", () => {
    expect(addChart(lib, nexts.chart).length).toBeGreaterThan(3);
    const cases = nexts.cases.filter((c) => c.chart);
    expect(cases.length).toBeGreaterThan(100);
    expect(answers(cases)).toEqual(right(cases));
  }, 60_000);
});
