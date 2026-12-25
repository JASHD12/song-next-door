import { expect, it } from "vitest";
import { again, stored, waits } from "../src/step.ts";
import { afterSkips } from "../src/told.ts";
import type { Card } from "../src/rank.ts";
import { ROW, small } from "./small.ts";

const card = (row: number, src: Card["src"] = "engine"): Card => ({ row, reason: 0, because: 0, src });

it("after a skip: names the song that made way, but only if it did", async () => {
  const lib = await small();
  // Duet and Album Song: by Bela and Asha. Second Song by Bela was skipped, so Duet counts half and falls behind three others
  lib.shop.next.set(ROW.first, [[ROW.sameFilm, 100, 0], [ROW.duet, 60, 0], [ROW.otherSinger, 50, 0], [7, 40, 0], [8, 39, 0], [ROW.sameAlbum, 38, 0]]);
  const memory = { visit: [ROW.first], skipped: [ROW.sameFilm], shown: [ROW.sameFilm] };
  const cards = [ROW.otherSinger, 7, 8, ROW.sameAlbum].map((row) => card(row));
  expect(afterSkips(lib, memory, [ROW.sameFilm], cards)).toBe("You skipped “Second Song”, so “Duet” had to wait.");
  // It came all the same, as the card drawn by lot: then it did not make way
  expect(afterSkips(lib, memory, [ROW.sameFilm], [...cards, card(ROW.duet, "popular")])).toBe("You skipped “Second Song”. It will not come again, and songs by Bela or from Big Film count less now.");
  expect(afterSkips(lib, { ...memory, skipped: [ROW.lonely] }, [ROW.lonely], [card(ROW.duet), ...cards])).toBe("You skipped “Lonely Song”. It will not come again.");
  expect(afterSkips(lib, { ...memory, skipped: [ROW.lonely, ROW.tamil] }, [ROW.lonely, ROW.tamil], [card(ROW.duet), ...cards])).toBe("You skipped “Lonely Song” and “Tamil Song”. They will not come again.");
  expect(afterSkips(lib, memory, [], cards)).toBe("");
});

it("cards in the browser's history: numbers and reasons only, likes and skips only if they may be kept, and they come back as they were", async () => {
  const lib = await small();
  const cards = [{ card: { row: ROW.duet, reason: 2, because: ROW.first, src: "engine" }, mark: "liked" }, { card: { row: ROW.tamil, reason: 4, because: -1, src: "popular" }, mark: "skipped" }] as Parameters<typeof stored>[1];
  expect(stored(lib, cards, false)).toEqual([[1004, 2, 1001, "engine", ""], [1007, 4, 0, "popular", ""]]);
  expect(again(lib, stored(lib, cards, true))).toEqual(cards);
  expect([waits(lib, stored(lib, cards, true)), waits(lib, [[5, 4, 0, "new", ""]])]).toEqual([false, true]);
  expect(again(lib, [[5, 4, 0, "new", ""], [1004, 0, 5, "engine", ""]])).toEqual([]);
});
