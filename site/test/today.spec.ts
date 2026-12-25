// "Ten for today": from the likes, new to the visitor, each with its reason, others on the next day.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import { type Mine, readMine, type Saved } from "../src/mine.ts";
import type { Next } from "../src/rank.ts";
import { filled, newDay, type Plan, planOf, songsOf, swapped, TEN, type Ten, tenOf, whyToday } from "../src/today.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { reasonText } from "../src/words.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop } = lib;
const next = new Map<number, Next[]>();
for (let n = 0; n < 256; n++) for (const [id, found] of Object.entries(read<NextFile>(`${version}/next/${n}.json`))) next.set(shop.rowOf.get(Number(id)) ?? -1, found as Next[]);

const NOON = new Date(2026, 11, 24, 12).getTime();
const TODAY = "2026-12-24";
const kept = (rows: number[]): Saved[] => rows.map((row, i) => ({ id: shop.song(row).id, title: "x", singer: "", at: NOON - (24 + i) * 3_600_000 }));
const mine = (likes: number[], more: Partial<Mine> = {}): Mine => ({ ...readMine(null), likes: kept(likes), ...more });
/** Only the lists of the seeds are there, as on the page */
const make = (m: Mine, day = TODAY, gone: number[] = []) => {
  const plan = planOf(lib, m, day)!;
  shop.next.clear();
  for (const row of plan.seeds) shop.next.set(row, next.get(row) ?? []);
  return { plan, songs: filled(lib, plan, m, [], gone) };
};
const some = (code: string, count: number, from = 0) => shop.popular(code).slice(from, from + count);
const VISITORS: [string, number[]][] = [
  ["five Hindi songs", some("hi", 5)], ["Hindi and Tamil", [...some("hi", 5), ...some("ta", 5)]], ["Marathi", some("mr", 6)], ["many tastes", ["hi", "ta", "pa", "te", "ml", "wo"].flatMap((code) => some(code, 8, 20))], ["English", some("en", 5)],
];

describe("ten for today", () => {
  it.each(VISITORS)("%s: ten different songs that are new to the visitor, with a true reason, from ten files at most", (_, likes) => {
    const lately = kept(some("hi", 30, 40));
    const m = mine(likes, { lately, lists: [{ id: 1, name: "x", made: 0, songs: kept(some("ta", 30, 40)) }] });
    const { plan, songs } = make(m);
    expect(plan.seeds.length).toBeLessThanOrEqual(10);
    expect(songs).toHaveLength(TEN);
    expect(new Set(songs.map(({ row }) => shop.base(row))).size).toBe(TEN);
    const had = [...m.likes, ...m.lately, ...m.lists[0]!.songs].map(({ id }) => id);
    for (const { row, reason, because } of songs) {
      expect(had).not.toContain(shop.song(row).id);
      if (because >= 0) expect(likes).toContain(because);
      if (reason === 0) expect(next.get(because)!.some(([other, , why]) => other === row && why === 0)).toBe(true);
      expect(reasonText(lib, { row, reason, because, src: "engine" })).not.toBe("");
    }
    const singers = songs.map(({ row }) => shop.song(row).singers[0]);
    for (const one of singers) expect(singers.filter((other) => other === one).length).toBeLessThanOrEqual(2);
  });
  it("most of them come from a like, and every group of likes has a part", () => {
    const { songs } = make(mine([...some("hi", 5), ...some("ta", 5)]));
    expect(songs.filter(({ because }) => because >= 0).length).toBeGreaterThanOrEqual(8);
    expect(new Set(songs.map(({ row }) => shop.song(row).language)).size).toBeGreaterThan(1);
  });
  it("two weeks without a song twice", () => {
    let ten: Ten | undefined;
    const seen: number[] = [];
    for (let day = 10; day < 24; day++) {
      const m = mine(some("hi", 12));
      const date = `2027-01-${day}`;
      const gone = ten ? [...ten.songs.map(([id]) => id), ...ten.gone] : [];
      ten = newDay(lib, date, make(m, date, gone).songs, ten);
      expect(ten.songs).toHaveLength(TEN);
      seen.push(...ten.songs.map(([id]) => id));
    }
    expect(new Set(seen).size).toBe(14 * TEN);
  });
  it("a song that the visitor does not want makes room for another one, thirty times", () => {
    const m = mine(some("hi", 5));
    const { plan, songs } = make(m);
    let ten = newDay(lib, TODAY, songs);
    for (let n = 0; n < 30; n++) {
      const [id] = ten.songs[n % TEN]!;
      const have = songsOf(lib, ten);
      const row = shop.rowOf.get(id)!;
      const other = filled(lib, plan, m, have.filter((song) => song.row !== row), ten.gone, [row])[TEN - 1]!;
      expect(ten.gone).not.toContain(shop.song(other.row).id);
      const before = ten.songs;
      ten = swapped(lib, ten, id, other);
      expect(ten.songs.filter((song, i) => song !== before[i])).toHaveLength(1);
      expect(ten.gone[0]).toBe(id);
    }
    expect(new Set(ten.songs.map(([id]) => id)).size).toBe(TEN);
  });
  it("needs five likes, of songs that we know", () => {
    expect(planOf(lib, mine(some("hi", 4)), TODAY)).toBeNull();
    expect(planOf(lib, { likes: [1, 2, 3, 4, 5].map((id) => ({ id, title: "x", singer: "", at: 1 })), lately: [] }, TODAY)).toBeNull();
  });
  it("on a skipped song it does not insist", () => {
    const m = mine(some("hi", 5));
    const { plan, songs } = make(m);
    const out = songs.map(({ row }) => row);
    expect(filled(lib, plan as Plan, m, [], [], out).some(({ row }) => out.includes(row))).toBe(false);
  });
});

describe("from chosen singers, when there are too few likes", () => {
  const place = (name: string) => lib.places.singers.indexOf(name);
  const tasteOf = (names: string[], languages: string[] = []) => ({ singers: names.map(place), languages });
  const from = (m: Mine, taste?: ReturnType<typeof tasteOf>, last?: Ten, day = TODAY) => {
    const plan = planOf(lib, m, day, taste, last)!;
    shop.next.clear();
    for (const row of plan.seeds) shop.next.set(row, next.get(row) ?? []);
    const gone = last ? [...last.songs.map(([id]) => id), ...last.gone] : [];
    return { plan, ten: newDay(lib, day, filled(lib, plan, m, [], gone), last, plan.taste) };
  };
  it.each([[["Arijit Singh"]], [["Sid Sriram", "S. Janaki"]], [["Lata Mangeshkar", "Diljit Dosanjh", "A. R. Rahman", "Shreya Ghoshal", "Kishore Kumar"]]])("%s: ten songs with true reasons, and each singer has a part", (names) => {
    const { plan, ten } = from(mine(some("hi", 2)), tasteOf(names));
    expect(plan.seeds.length).toBeLessThanOrEqual(10);
    expect(ten.from).toEqual({ singers: names, languages: [] });
    const songs = songsOf(lib, ten);
    expect(songs).toHaveLength(TEN);
    const singersOf = (row: number) => shop.song(row).singers.map((k) => lib.places.singers[k]!);
    for (const song of songs) {
      expect(some("hi", 2)).not.toContain(song.row);
      const says = whyToday(lib, song, ten.from);
      const [, chosen] = /^You chose (.+)$/.exec(says) ?? [];
      if (chosen) expect(names.includes(chosen) && singersOf(song.row).includes(chosen)).toBe(true);
      // The song that brought it is one of theirs
      if (song.because >= 0) expect(singersOf(song.because).some((name) => names.includes(name))).toBe(true);
      if (song.reason === 0 && song.because >= 0) expect(next.get(song.because)!.some(([other, , why]) => other === song.row && why === 0)).toBe(true);
      expect(says).not.toBe("");
    }
    for (const name of names) expect(songs.some(({ row }) => singersOf(row).includes(name))).toBe(true);
    const mains = songs.map(({ row }) => shop.song(row).singers[0]);
    for (const one of mains) expect(mains.filter((other) => other === one).length).toBeLessThanOrEqual(2);
  });
  it("the next days know the singers without being told again, and for a week no song comes twice", () => {
    let ten = from(mine([]), tasteOf(["Arijit Singh", "Shreya Ghoshal"], ["hi"])).ten;
    const seen = ten.songs.map(([id]) => id);
    for (let day = 25; day < 31; day++) {
      ten = from(mine([]), undefined, tenOf({ ten: JSON.parse(JSON.stringify(ten)) }), `2026-12-${day}`).ten;
      expect(ten.from).toEqual({ singers: ["Arijit Singh", "Shreya Ghoshal"], languages: ["hi"] });
      seen.push(...ten.songs.map(([id]) => id));
    }
    expect([seen.length, new Set(seen).size]).toEqual([70, 70]);
  });
  it("another one for a song that is not wanted", () => {
    const { plan, ten } = from(mine([]), tasteOf(["Arijit Singh"]));
    const have = songsOf(lib, ten).slice(1);
    const all = filled(lib, plan, mine([]), have, ten.gone, [songsOf(lib, ten)[0]!.row]);
    expect([all.length, all.slice(0, 9)]).toEqual([TEN, have]);
    expect(all[9]!.row).not.toBe(songsOf(lib, ten)[0]!.row);
  });
  it("five likes are worth more, languages alone are not enough, and a singer whom we do not have is none", () => {
    expect(planOf(lib, mine(some("hi", 5)), TODAY, tasteOf(["Arijit Singh"]))?.taste).toBeUndefined();
    expect(planOf(lib, mine([]), TODAY, tasteOf([], ["hi"]))).toBeNull();
    expect(planOf(lib, mine([]), TODAY, undefined, { day: TODAY, songs: [], gone: [], from: { singers: ["Nobody At All"], languages: ["hi"] } })).toBeNull();
  });
});

describe("in the record", () => {
  const record = (ten: unknown, may = "yes") => tenOf(readMine(JSON.stringify({ may, ten })));
  it("comes back as it was, only after a yes", () => {
    const ten = newDay(lib, TODAY, make(mine(some("hi", 5))).songs);
    expect(record(ten)).toEqual(ten);
    expect(songsOf(lib, record(ten)!)).toEqual(songsOf(lib, ten));
    expect(record(ten, "")).toBeUndefined();
  });
  it("what makes no sense is left out", () => {
    for (const broken of [undefined, null, 7, {}, { day: "today" }, { day: "<b>" }]) expect(record(broken)).toBeUndefined();
    expect(record({ day: TODAY, songs: [[1, 9, -4], "x", [0, 0, 0], [2]], gone: ["x", 5, -1] })).toEqual({ day: TODAY, songs: [[1, 0, 0], [2, 0, 0]], gone: [5] });
    expect(record({ day: TODAY, songs: Array(50).fill([1, 0, 0]), gone: Array(5000).fill(1) })).toMatchObject({ songs: { length: 10 }, gone: { length: 200 } });
    expect(record({ day: TODAY, from: { singers: ["A", 7, "", "x".repeat(999)], languages: "hi" } })).toEqual({ day: TODAY, songs: [], gone: [], from: { singers: ["A"], languages: [] } });
    expect(record({ day: TODAY, from: { singers: [] } })).toEqual({ day: TODAY, songs: [], gone: [] });
    expect(songsOf(lib, { day: TODAY, songs: [[1, 0, 0]], gone: [] })).toEqual([]);
  });
});
