import { expect, test } from "vitest";
import { addAll, Places } from "../src/incoming.ts";
import { Shop, type Song, WORLD } from "../src/rank.ts";
import type { ChartSong } from "../src/types.ts";

test("a chart song is foreign if we know its singers from foreign songs only", () => {
  const old = (id: number, singer: number, language: string): Song => ({ id, title: `a${id}`, film: -1, singers: [singer], year: 2013, language, explicit: false });
  const shop = new Shop([old(5, 0, "hi"), old(6, 1, WORLD)], new Map([[0, []], [1, []]]));
  const chart = (id: number, credit: string, genre: string): ChartSong => ({ id, title: `t${id}`, credit, album: "", year: 2026, genre, explicit: false });
  addAll(shop, new Places([], ["Arijit Singh", "Shakira"], []), [chart(7, "Shakira & New", "Pop"), chart(8, "Shakira & Arijit Singh", "Pop"), chart(9, "New", "Pop"), chart(10, "Shakira", "Tamil")]);
  expect(shop.songs.slice(2).map(({ language }) => language)).toEqual([WORLD, "", "", "ta"]);
  expect([shop.next.get(2)?.map(([row]) => row), shop.next.get(3)?.some(([row]) => row === 1)]).toEqual([[1], false]);
});
