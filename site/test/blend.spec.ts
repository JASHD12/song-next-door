// A mix of chosen songs: it fits all of them, and every reason is true.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { songsBehind, songsPage } from "../src/behind.ts";
import { blend, BLEND, helpers, madeOf } from "../src/blend.ts";
import { openLibrary } from "../src/library.ts";
import { FILM, type Next, PLAYED, POPULAR, SINGER, WORLD } from "../src/rank.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { ROW, small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop } = lib;
const next = new Map<number, Next[]>();
for (let n = 0; n < 256; n++) for (const [id, found] of Object.entries(read<NextFile>(`${version}/next/${n}.json`))) next.set(shop.rowOf.get(Number(id)) ?? -1, found as Next[]);

/** As the page does it: only the lists that it asks for are there */
function mix(from: number[]) {
  shop.next.clear();
  for (const row of from) shop.next.set(row, next.get(row) ?? []);
  const more = helpers(shop, from);
  for (const row of more) shop.next.set(row, next.get(row) ?? []);
  return { songs: blend(lib, from), lists: from.length + more.length };
}
/** Always the same made-up choices */
const choices = (count: number, most = 2000) => Array.from({ length: 40 }, (_, i) => Array.from({ length: count }, (_, k) => ((i + 1) * 7919 + k * 104_729 + i * k * 31) % most)).filter((rows) => new Set(rows.map((row) => shop.base(row))).size === count);

describe("a mix of chosen songs", () => {
  for (const count of [2, 3, 4, 5]) it(`${count} songs: 30 others, no title twice, and each chosen song is the reason for some of the first ten`, () => {
    for (const from of choices(count)) {
      const { songs, lists } = mix(from);
      expect(lists).toBeLessThanOrEqual(10);
      expect(songs).toHaveLength(BLEND);
      expect(new Set([...from, ...songs.map(({ row }) => row)].map((row) => shop.base(row))).size).toBe(BLEND + count);
      for (const row of from) expect(songs.slice(0, 10).filter(({ because }) => because === row).length, `${from}: ${row}`).toBeGreaterThan(0);
    }
  });

  // Found by the first visitors: "Kabira" and "Munbe Vaa" gave 29 Hindi songs and one Tamil one. In 126 of these 200 pairs one language had fewer than 10 of 30.
  it("songs of two languages: 200 pairs of well-known songs, and each language has half of the mix, from the first ten on", () => {
    const codes = ["hi", "ta", "pa", "te", "ml", "kn", "bn", "ur", "mr", WORLD];
    let seed = 7;
    const drawn = (below: number) => (seed = (seed * 48_271) % 2_147_483_647) % below;
    for (let i = 0; i < 200; i++) {
      const a = drawn(codes.length);
      const two = [codes[a]!, codes[(a + 1 + drawn(codes.length - 1)) % codes.length]!];
      const from = two.map((code) => shop.popular(code)[drawn(40)]!);
      const { songs } = mix(from);
      expect(songs).toHaveLength(BLEND);
      for (const code of two) for (const [part, least] of [[songs, 13], [songs.slice(0, 10), 4]] as const) expect(part.filter(({ row }) => shop.song(row).language === code).length, `${two} ${from}`).toBeGreaterThanOrEqual(least);
      for (const { row, reason, because } of songs) if (because < 0) expect([reason, shop.popular(shop.song(row).language).indexOf(row) < 500]).toEqual([POPULAR, true]);
    }
    const [kabira, munbe] = ["kabira", "munbe vaa"].map((text) => lib.index.find(text, 1)[0]!) as [number, number];
    expect(madeOf(lib, mix([kabira, munbe]).songs)).toEqual([["hi", 15], ["ta", 15]]);
  }, 60_000);

  it("two Hindi songs and a Tamil one: two thirds and one third", () => {
    const [a, b, c] = [shop.popular("hi")[3]!, shop.popular("hi")[11]!, shop.popular("ta")[5]!];
    const made = new Map(madeOf(lib, mix([a, c, b]).songs));
    expect(Math.abs(made.get("ta")! - 10)).toBeLessThanOrEqual(1);
    expect(made.get("hi")! + made.get("ta")!).toBe(BLEND);
  });

  it("every reason is true", () => {
    for (const from of [...choices(2), ...choices(5, shop.shipped)]) for (const { row, reason, because } of mix(from).songs) {
      if (because < 0) continue;
      const [a, b] = [shop.song(because), shop.song(row)];
      expect(from).toContain(because);
      if (reason === PLAYED) expect(next.get(because)?.find(([other]) => other === row)?.[2]).toBe(PLAYED);
      if (reason === FILM) expect(a.film >= 0 && a.film === b.film).toBe(true);
      if (reason === SINGER) expect(a.singers.some((k) => b.singers.includes(k))).toBe(true);
      expect(b.language === WORLD && a.language !== WORLD, "a foreign song after an Indian one").toBe(false);
    }
  });

  it("the weakest fit counts: what fits both stands before what fits only one very well", async () => {
    const few = await small();
    // The first song is the best next one of one, the other is a middling one of both
    few.shop.next.set(ROW.first, [[7, 1000, PLAYED], [8, 300, PLAYED]]);
    few.shop.next.set(ROW.otherSinger, [[ROW.tamil, 1000, PLAYED], [8, 300, PLAYED]]);
    expect(blend(few, [ROW.first, ROW.otherSinger])[0]?.row).toBe(8);
  });

  it("does with few songs, and with songs that have no list", async () => {
    const few = await small();
    const songs = blend(few, [ROW.first, ROW.lonely]);
    expect(songs.length).toBeGreaterThan(0);
    expect(new Set(songs.map(({ row }) => row)).size).toBe(songs.length);
    expect(songs.every(({ row }) => row !== ROW.first && row !== ROW.lonely)).toBe(true);
  });
});

describe("the songs behind the #", () => {
  const behind = (address: string, most = 5) => songsBehind(new URL(address, "https://example.org"), most);
  it("are read as they were written, also with %23", () => {
    expect(songsPage("blend", [])).toBe("/?my=blend");
    expect(songsPage("way", [12, 34])).toBe("/?my=way#12-34");
    expect(behind(songsPage("blend", [12, 34, 56]))).toEqual([12, 34, 56]);
    expect(behind("/?my=blend%2312-34")).toEqual([12, 34]);
    expect(behind("/?my=way#0-34", 2)).toEqual([0, 34]);
  });
  it("anything else is no song, and too many are cut", () => {
    for (const address of ["/?my=blend", "/?my=blend#", "/?my=blend#<b>x</b>", "/?my=blend#---", "/?my=blend#99999999999999999999999"]) expect(behind(address), address).toEqual([]);
    expect(behind("/?my=blend#1-2-3-4-5-6-7")).toHaveLength(5);
  });
});
