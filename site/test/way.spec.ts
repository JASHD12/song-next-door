// The way from one song to another: true at each step, never too short or too long, and the same for everybody.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import { FILM, type Next, PLAYED, SINGER } from "../src/rank.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { findWay } from "../src/way.ts";
import { ROW, small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop } = lib;
const pack = (row: number) => shop.song(row).id % 256;
const packs = Array.from({ length: 256 }, (_, n) => Object.entries(read<NextFile>(`${version}/next/${n}.json`)).map(([id, list]) => [shop.rowOf.get(Number(id)) ?? -1, list as Next[]] as const));
const next = new Map(packs.flat());
let loaded = new Set<number>();
const load = async (rows: number[]) => {
  for (const n of rows.map(pack)) {
    loaded.add(n);
    for (const [row, list] of packs[n]!) shop.next.set(row, list);
  }
  return true;
};
const find = (from: number, to: number, before: number[] = []) => {
  shop.next.clear();
  loaded = new Set();
  for (const n of before) for (const [row, list] of packs[n]!) shop.next.set(row, list);
  return findWay(lib, from, to, load, pack);
};
const often = (a: number, b: number) => next.get(a)?.some(([row, , reason]) => row === b && reason === PLAYED);
const pairs = Array.from({ length: 60 }, (_, i) => [((i + 1) * 7919) % 2000, ((i + 1) * 104_729 + 13) % 2000] as const).filter(([a, b]) => shop.base(a) !== shop.base(b));

describe("from song to song", () => {
  it("well-known songs have a way of 3 to 7 true steps, over few packs and without a title twice", async () => {
    for (const [from, to] of pairs) {
      const way = await find(from, to);
      if (!Array.isArray(way)) throw new Error(`no way from ${from} to ${to}`);
      expect(way.length).toBeGreaterThanOrEqual(3);
      expect(way.length).toBeLessThanOrEqual(7);
      expect(loaded.size).toBeLessThanOrEqual(10);
      expect(way.at(-1)?.row).toBe(to);
      const rows = [from, ...way.map(({ row }) => row)];
      expect(new Set(rows.map((row) => shop.base(row))).size).toBe(rows.length);
      way.forEach(({ row, reason, because }, i) => {
        expect(because).toBe(rows[i]);
        const [a, b] = [shop.song(because), shop.song(row)];
        if (reason === PLAYED) expect(often(because, row) || often(row, because)).toBe(true);
        else if (reason === FILM) expect(a.film >= 0 && a.film === b.film).toBe(true);
        else expect(reason === SINGER && a.singers.some((k) => b.singers.includes(k))).toBe(true);
      });
    }
  });

  it("it is the same way whatever else the page has loaded", async () => {
    for (const [from, to] of pairs.slice(0, 10)) expect(await find(from, to, [1, 2, 3, 50, 90, 200])).toEqual(await find(from, to));
  });

  it("without real links it goes over films and singers, and says when there is no way or no network", async () => {
    const few = await small();
    const go = (from: number, to: number, came = true) => findWay(few, from, to, async () => came, (row) => row);
    // Second Song, First Song (same film), Album Song (Asha), Duet (same album)
    const way = await go(ROW.sameFilm, ROW.duet);
    expect(Array.isArray(way) && way.length >= 3 && way.every(({ reason }) => reason !== PLAYED)).toBe(true);
    expect(await go(ROW.first, ROW.lonely)).toBeNull();
    expect(await go(ROW.first, ROW.first)).toBeNull();
    expect(await go(ROW.first, ROW.duet, false)).toBe("failed");
  });
});
