import { describe, expect, it } from "vitest";
import { choose, deal, NOTHING, skip } from "../src/memory.ts";
import { small } from "./small.ts";

it("a song that comes on screen or is liked goes to the end of the visit, once", () => {
  let m = choose(choose(choose(NOTHING, 1), 2), 3);
  expect(m.visit).toEqual([1, 2, 3]);
  m = choose(m, 1);
  expect(m.visit).toEqual([2, 3, 1]);
});

it("a skipped song that is chosen after all is no longer skipped", () => {
  const m = choose({ visit: [1], skipped: [5, 6], shown: [5, 6, 7] }, 5);
  expect(m).toEqual({ visit: [1, 5], skipped: [6], shown: [5, 6, 7] });
});

describe("five new cards", async () => {
  const { shop } = await small();
  // The next songs of the first one, best first. The fifth card is a popular song that is not among them.
  shop.next.set(0, [[1, 60, 1], [2, 50, 2], [3, 40, 2], [4, 30, 0]]);
  const start = choose(NOTHING, 0);
  it("the first card is the engine's best; the others change places; all are remembered as shown", () => {
    const orders = new Set<string>();
    // Every way the dice can fall: one of two popular songs, then the first, second and third place of the four cards that change places.
    const dice = [0, 0.5].flatMap((a) => [0, 0.25, 0.5, 0.75].flatMap((b) => [0, 0.34, 0.67].flatMap((c) => [0, 0.5].map((d) => [a, b, c, d]))));
    for (const throws of dice) {
      const { cards, memory } = deal(shop, start, () => throws.shift() ?? 0);
      expect(cards[0]!.row).toBe(1);
      expect(cards.length).toBe(5);
      expect(cards.map((c) => c.row)).toEqual(expect.arrayContaining([1, 2, 3, 4]));
      expect(memory.shown).toEqual(cards.map((c) => c.row));
      orders.add(cards.map((c) => c.row).join());
    }
    expect(orders.size).toBe(48); // all 24 orders, with either popular song
  });
  it("a card that was shown does not come again, and when all were shown there is none", () => {
    let m = start;
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      const dealt = deal(shop, m);
      seen.push(...dealt.cards.map((c) => c.row));
      m = dealt.memory;
    }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).not.toContain(0);
    expect(deal(shop, m).cards).toEqual([]);
  });
});

it("a skipped song is remembered once", () => {
  expect(skip(skip(skip(NOTHING, 3), 4), 3).skipped).toEqual([4, 3]);
});
