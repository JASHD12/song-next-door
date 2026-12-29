// Two of the engine's cards in a comparison, only with LEARN on. docs/ML-PLAN.md, section 9.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ARMS, LEARN, POOL } from "../src/learn/settings.ts";
import { compared, type Learned, learnedShop, poolOf, reordered } from "../src/learn/trial.ts";
import { type Library, openLibrary } from "../src/library.ts";
import { choose, deal, type Memory, NOTHING, skip } from "../src/memory.ts";
import { type Next, picks } from "../src/rank.ts";
import type { NextFile, SongFile } from "../src/types.ts";

const root = path.join(import.meta.dirname, "../..");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(root, name), "utf8")) as T;
const { version, pools } = read<{ version: string; pools: [row: number, pool: number[] | null, after: [number[], number[]] | null][] }>("check/learn.json");

let lib: Library;
beforeAll(async () => {
  expect(read<{ version: string }>("site/public/data/version.json").version, "python -m learn examples").toBe(version);
  lib = await openLibrary(read<SongFile>(`site/public/data/${version}/songs.json`));
  for (let n = 0; n < 256; n++) for (const [id, list] of Object.entries(read<NextFile>(`site/public/data/${version}/next/${n}.json`))) lib.shop.next.set(lib.shop.rowOf.get(Number(id))!, list);
});

/** The same row of numbers each time */
const dice = (seed: number) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const order = (pool: number[], rows: number[]) => rows.map((row) => pool.indexOf(row)).join("");

it("is off, and only the owner switches it on", () => {
  expect(LEARN).toBe("off");
});

it("the numbers are those of the Python part", () => {
  const python = readFileSync(path.join(root, "engine/learn/__init__.py"), "utf8");
  expect(Number(/^POOL = (\d+)/m.exec(python)![1])).toBe(POOL);
  expect(ARMS).toEqual(["draw", "today", "new"]);
});

it("finds the same pools as Python, and the same picks after a new order", () => {
  expect(pools.length).toBe(200);
  for (const [row, pool, after] of pools) {
    expect(poolOf(lib.shop, row).map((pick) => pick.row), `row ${row}`).toEqual(pool ?? []);
    if (!after) continue;
    const learned: Learned = { version, step: 1, before: 0, orders: { [lib.shop.song(row).id]: order(pool!, after[0]) } };
    expect(picks(learnedShop(lib.shop, learned), [row], [], [], POOL + 1).map((pick) => pick.row), `row ${row}`).toEqual(after[1]);
    expect(picks(lib.shop, [row], [], [], POOL + 1).slice(1).map((pick) => pick.row)).toEqual(pool); // today's engine is untouched
  }
});

it("a new order hands on places and points, and every song keeps its own reason", () => {
  const list: Next[] = [[1, 90, 0], [2, 80, 1], [3, 70, 2], [4, 60, 3]];
  expect(reordered(list, [4, 2])).toEqual([[1, 90, 0], [4, 80, 3], [3, 70, 2], [2, 60, 1]]);
  expect(reordered(list, [4, 9])).toBe(list); // a song that is not there: nothing happens
});

describe("the cards", () => {
  const START = 3;
  const run = (seed: number, m: Memory = choose(NOTHING, START), learned: Learned | null = null, onScreen = START) => {
    const random = dice(seed), always = deal(lib.shop, m, random);
    return { always, now: compared(lib.shop, learned, onScreen, m, always, random) };
  };

  it("card 1, the well-known song and the chart song stay; one card is drawn, each song of the pool as often", () => {
    const pool = poolOf(lib.shop, START).map(({ row }) => row);
    const drawn = new Map<number, number>(), places = new Map<number, number>();
    for (let seed = 1; seed <= 1800; seed++) {
      const { always, now } = run(seed);
      expect(now.cards[0]).toBe(always.cards[0]);
      expect(now.cards.length).toBe(5);
      expect(new Set(now.cards.map(({ row }) => lib.shop.base(row))).size).toBe(5);
      expect(now.cards.find(({ src }) => src === "popular")).toEqual(always.cards.find(({ src }) => src === "popular"));
      expect(now.memory).toEqual({ visit: [START], skipped: [], shown: now.cards.map(({ row }) => row) });
      const trials = now.cards.filter((card) => card.trial);
      expect(trials.length).toBe(1);
      const [card] = trials;
      expect(card!.trial).toMatchObject({ arm: "draw", step: 0 });
      expect(card!.src).toBe("engine");
      if (card!.trial!.chance === 167) drawn.set(card!.row, (drawn.get(card!.row) ?? 0) + 1);
      places.set(now.cards.indexOf(card!), (places.get(now.cards.indexOf(card!)) ?? 0) + 1);
    }
    // The fourth card of the engine or the well-known song may be one of the six. Then fewer are free, and the chance says so
    const all = [...drawn.values()].reduce((a, b) => a + b, 0);
    expect([...drawn.keys()].every((row) => pool.includes(row))).toBe(true);
    expect([...drawn.values()].every((n) => Math.abs(n / all - 1 / drawn.size) < 0.05)).toBe(true);
    expect([...places.keys()].sort()).toEqual([1, 2, 3, 4]);
    for (const n of places.values()) expect(Math.abs(n / 1800 - 0.25)).toBeLessThan(0.05);
  });

  it("the chance is one in as many songs as were free", () => {
    const pool = poolOf(lib.shop, START).map(({ row }) => row);
    let m = choose(NOTHING, START);
    m = skip({ ...m, shown: pool.slice(0, 3) }, pool[3]!);
    const { now } = run(5, m);
    const card = now.cards.find(({ trial }) => trial)!;
    expect(pool.slice(4)).toContain(card.row);
    expect([500, 1000]).toContain(card.trial!.chance);
  });

  it("two engines: the next pick of each on one page in half of the cases, in places by lot; with the same pick nothing is compared", () => {
    const pool = poolOf(lib.shop, START).map(({ row }) => row);
    const learned = (rows: number[]): Learned => ({ version, step: 4, before: 3, orders: { [lib.shop.song(START).id]: order(pool, rows) } });
    const turned = learned([...pool].reverse()), same = learned(pool);
    let pairs = 0, before = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const { cards } = run(seed, undefined, turned).now;
      const trials = cards.filter((card) => card.trial);
      expect(trials.every(({ trial }) => trial!.step === 4)).toBe(true);
      if (trials.length === 2) {
        pairs++;
        const [today, now] = ["today", "new"].map((arm) => trials.find((card) => card.trial!.arm === arm)!) as [typeof trials[0], typeof trials[0]];
        expect([today.trial!.chance, now.trial!.chance]).toEqual([500, 500]);
        expect(today.row).not.toBe(now.row);
        if (cards.indexOf(today) < cards.indexOf(now)) before++;
      } else expect(trials.map(({ trial }) => trial!.arm)).toEqual(["draw"]);
      expect(run(seed, undefined, same).now.cards.filter((card) => card.trial).map((card) => card.trial!.arm)).toEqual(["draw"]);
    }
    expect(Math.abs(pairs / 600 - 0.5)).toBeLessThan(0.08);
    expect(Math.abs(before / pairs - 0.5)).toBeLessThan(0.1);
  });

  it("nothing is compared when the newest song is another one than that on screen", () => {
    const { always, now } = run(1, choose(choose(NOTHING, START), 10));
    expect(now).toBe(always);
  });

  it("never more than two of one film or one main singer, over many songs and long visits", () => {
    for (let seed = 1; seed <= 300; seed++) {
      const row = (seed * 37) % 9000;
      let m = choose(choose(NOTHING, (seed * 91) % 9000), row);
      for (let i = 0; i < 3; i++) {
        const { now } = run(seed + i, m, null, row);
        const songs = now.cards.filter(({ src }) => src === "engine").map((card) => lib.shop.song(card.row));
        const most = (of: (number | undefined)[]) => Math.max(0, ...of.filter((x) => x !== undefined && x >= 0).map((x) => of.filter((y) => y === x).length));
        if (now.cards.some((card) => card.trial)) expect(Math.max(most(songs.map((s) => s.film)), most(songs.map((s) => s.singers[0]))), `song ${row}`).toBeLessThanOrEqual(2);
        m = now.memory;
      }
      expect(new Set(m.shown).size).toBe(m.shown.length);
    }
  });
});
