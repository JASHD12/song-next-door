// Songs that fit a whole list. What the page does with them is a matter for browser test 42.
import { describe, expect, it } from "vitest";
import { type Library, openLibrary } from "../src/library.ts";
import { FILM, type Next, PLAYED, POPULAR, SINGER } from "../src/rank.ts";
import { FIVE, type Listener, suggest, Suggested, voices, wellKnown } from "../src/suggest.ts";
import type { SongFile } from "../src/types.ts";

/** 90 songs, each with a main singer of ten and, from row 60 on, in Tamil. Rows 0 to 3 are from one film. Row 50 is another version of row 40. */
const FILE: SongFile = {
  version: "0123456789", made: "2026-12-24", languages: { hi: "Hindi", ta: "Tamil", "": "Other" }, films: [["Big Film", 1]],
  singers: Array.from({ length: 30 }, (_, i) => `Singer ${i}`), music: [],
  songs: Array.from({ length: 90 }, (_, i) => [2000 + i, i === 50 ? "Song 40 (Remix)" : `Song ${i}`, i < 4 ? 0 : -1, [i % 30], 2000, i < 60 ? "hi" : "ta", 0]),
};
/** next: row -> its next songs, best first. Those that are missing are not loaded yet. */
async function library(next: Record<number, number[]> = {}): Promise<Library> {
  const lib = await openLibrary(structuredClone(FILE));
  for (const [row, rows] of Object.entries(next)) lib.shop.next.set(Number(row), nextOf(rows));
  return lib;
}
const nextOf = (rows: number[]): Next[] => rows.map((row, i) => [row, 1000 - 10 * i, PLAYED]);
const rowsIn = (found: { row: number }[]) => found.map(({ row }) => row);
const NOBODY: Listener = { likes: () => [], heard: () => [], skipped: () => [], device: [] };

describe("the songs that speak for a list", () => {
  it("are all songs of a short one, and one from each tenth of a long one", async () => {
    const lib = await library();
    expect(voices(lib, [], 0.5)).toEqual([]);
    expect(voices(lib, [7, 3, 9], 0.99)).toEqual([7, 3, 9]);
    const long = Array.from({ length: 80 }, (_, i) => i);
    for (const luck of [0, 0.5, 0.999]) {
      const all = voices(lib, long, luck);
      expect(all.map((row) => Math.floor(row / 8))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    }
    expect(voices(lib, long, 0)).not.toEqual(voices(lib, long, 0.9));
  });
  it("are rather songs whose next songs are there already", async () => {
    const lib = await library({ 5: [], 33: [] });
    const all = voices(lib, Array.from({ length: 80 }, (_, i) => i), 0);
    expect(all).toContain(5);
    expect(all).toContain(33);
  });
});

describe("songs that fit a list", () => {
  it("prefers what many songs of the list bring, wherever they stand", async () => {
    // Song 40 fits all ten songs a little, and each of them has better ones of its own.
    const list = Array.from({ length: 10 }, (_, i) => i + 10);
    const lib = await library(Object.fromEntries(list.map((row, i) => [row, [20 + i, 40]])));
    expect(suggest(lib, list, [], 0)[0]).toMatchObject({ row: 40, reason: PLAYED });
  });
  it("names a song that is really in the list, and never a song of the list, a refused one, or another version of either", async () => {
    const lib = await library({ 10: [11, 12, 40, 50, 21, 22], 11: [10, 40, 23, 24], 12: [25, 26] });
    const found = suggest(lib, [10, 11, 12], [40, 21], 0);
    expect(rowsIn(found)).toEqual(expect.arrayContaining([22, 23, 24, 25, 26]));
    for (const row of [10, 11, 12, 40, 50, 21]) expect(rowsIn(found)).not.toContain(row);
    for (const { reason, because } of found) expect(reason === POPULAR ? because === -1 : [10, 11, 12].includes(because)).toBe(true);
    expect(new Set(rowsIn(found)).size).toBe(found.length);
    expect(rowsIn(suggest(lib, [10, 11, 50], [], 0))).not.toContain(40); // the list has its remix
  });
  it("has no more than two by one main singer and two from one film", async () => {
    const lib = await library({ 10: [0, 1, 2, 3, 4, 34, 64, 21], 11: [3, 2, 1, 0, 64, 34, 4] });
    const found = suggest(lib, [10, 11], [], 0).map(({ row }) => lib.shop.song(row));
    expect(found.filter(({ film }) => film === 0).length).toBe(2);
    expect(found.filter(({ singers }) => singers[0] === 4).length).toBe(2);
  });
  it("gives the reason that says most when several are true", async () => {
    const lib = await library();
    lib.shop.next.set(10, [[20, 100, SINGER]]);
    lib.shop.next.set(11, [[20, 100, FILM]]);
    expect(suggest(lib, [10, 11], [], 0)[0]).toEqual({ row: 20, reason: FILM, because: 11 });
  });
  it("comes with popular songs in the language of the list while nothing is known", async () => {
    const found = suggest(await library(), [70, 71], [], 0);
    expect(found.length).toBe(10);
    for (const { row, reason, because } of found) {
      expect(row).toBeGreaterThanOrEqual(60);
      expect([reason, because]).toEqual([POPULAR, -1]);
    }
  });
});

describe("an empty list of somebody without likes", () => {
  it("begins with the best-known songs in the languages that they chose, else in those of the device, else with all", async () => {
    const lib = await library();
    const languages = (heard: number[], device: string[]) => wellKnown(lib, heard, device, []).map(({ row }) => lib.shop.song(row).language);
    expect(new Set(languages([70], ["hi-IN"]))).toEqual(new Set(["ta"]));
    expect(languages([5, 6, 7, 70], []).filter((l) => l === "ta").length).toBeLessThan(5);
    expect(new Set(languages([], ["en-IN", "ta-IN"]))).toEqual(new Set(["ta"]));
    expect(rowsIn(wellKnown(lib, [], ["en-US"], [0])).slice(0, 2)).toEqual([1, 2]);
    // The languages that they chose in the phone app count before those of the phone
    expect(wellKnown(lib, [], ["hi-IN"], [], ["ta"]).every(({ row }) => lib.shop.song(row).language === "ta")).toBe(true);
  });
});

describe("the five on the page", () => {
  const next = Object.fromEntries([10, 11, 12].map((row) => [row, [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 40, 41, 42, 43, 44]]));
  const never = () => Promise.reject(new Error("nothing to load"));

  it("keep their places: only the one that was added makes room for another", async () => {
    const five = new Suggested(await library(next), never, NOBODY, 0);
    let list = [10, 11, 12];
    five.follow(list);
    expect([five.state, five.shown]).toEqual(["", []]);
    await five.load();
    expect(five.state).toBe("open");
    const seen = new Set(rowsIn(five.shown));
    expect(seen.size).toBe(FIVE);
    for (const at of [2, 2, 0, 4, 1]) {
      const before = rowsIn(five.shown);
      list = [...list, before[at]!];
      five.follow(list);
      const now = rowsIn(five.shown);
      expect(now.filter((_, i) => i !== at)).toEqual(before.filter((_, i) => i !== at));
      expect(seen.has(now[at]!)).toBe(false);
      seen.add(now[at]!);
    }
    five.follow([...list]); // the same songs: nothing happens
    expect(rowsIn(five.shown).every((row) => seen.has(row))).toBe(true);
  });
  it("do not come back after \"Five others\", nor after they were added and taken out, nor when a card was skipped", async () => {
    const five = new Suggested(await library(next), never, { ...NOBODY, skipped: () => [40] }, 0);
    five.follow([10, 11, 12]);
    await five.load();
    const seen = new Set<number>([40]);
    const added = five.shown[0]!.row;
    five.follow([10, 11, 12, added]);
    five.follow([10, 11, 12]);
    expect(rowsIn(five.shown)).not.toContain(added);
    seen.add(added);
    for (let i = 0; five.shown.length; i++) {
      for (const { row } of five.shown) {
        expect(seen.has(row)).toBe(false);
        seen.add(row);
      }
      five.others();
      expect(i).toBeLessThan(30);
    }
    expect(five.state).toBe("open"); // nothing is left, and that is no fault
  });
  it("go when the song that brought them is taken out", async () => {
    const five = new Suggested(await library({ 10: [20, 21, 22], 11: [30, 31, 32] }), never, NOBODY, 0);
    five.follow([10, 11]);
    await five.load();
    expect(five.shown.some(({ because }) => because === 11)).toBe(true);
    five.follow([10]);
    expect(five.shown.length).toBe(FIVE);
    expect(five.shown.some(({ because }) => because === 11)).toBe(false);
  });
  it("load ten files at most, none that is there, and say when none came", async () => {
    const lib = await library({ 5: [1, 2] });
    let works = false;
    const asked: number[] = [];
    const fetched = async (rows: number[]) => {
      asked.push(...rows);
      if (works) for (const row of rows) lib.shop.next.set(row, nextOf([80, 81, 82, 83, 84]));
      return works;
    };
    const five = new Suggested(lib, fetched, NOBODY, 0);
    five.follow(Array.from({ length: 80 }, (_, i) => i).filter((row) => row !== 5));
    const loading = five.load();
    expect(five.state).toBe("loading");
    await loading;
    expect([five.state, five.shown, asked.length]).toEqual(["failed", [], 10]);
    works = true;
    await five.load();
    expect(five.state).toBe("open");
    expect(rowsIn(five.shown).sort()).toEqual([80, 81, 82, 83, 84]);
    asked.length = 0;
    await five.load();
    expect(asked).toEqual([]);
  });
  it("fit the likes as long as the list is empty, and stay when its first song comes", async () => {
    const five = new Suggested(await library(next), never, { ...NOBODY, likes: () => [10, 11] }, 0);
    five.follow([]);
    await five.load();
    const before = rowsIn(five.shown);
    expect(five.shown.every(({ because }) => [10, 11].includes(because))).toBe(true);
    five.follow([before[1]!]);
    expect(rowsIn(five.shown).filter((_, i) => i !== 1)).toEqual(before.filter((_, i) => i !== 1));
  });
});
