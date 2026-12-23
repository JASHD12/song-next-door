import { expect, it } from "vitest";
import { compare, counted, lines, type Vote } from "../compare.ts";

const vote = (sid: number, to_id: number, src: string, liked: boolean, card = 3): Vote => ({ sid: `s${sid}`, kind: liked ? "like" : "skip", to_id, card, src });
/** Page loads with four ratings each, two for each side. The shares say how many are liked; the two sides do not go together. */
const visits = (n: number, engine: number, popular: number) =>
  Array.from({ length: n }, (_, s) => [0, 1].flatMap((k) => {
    const i = 2 * s + k;
    return [vote(s, 10 + k, "engine", (i * 0.618034) % 1 < engine), vote(s, 20 + k, "popular", (i * 0.754878) % 1 < popular)];
  })).flat();

it("says nothing before 900 ratings, not even a hint", () => {
  const votes = visits(225, 0.9, 0.1).slice(1);
  expect(votes.length).toBe(899);
  expect(lines(compare(votes))).toEqual(["Not enough yet: 899 of 900 ratings."]);
  expect(lines(compare([]))).toEqual(["Not enough yet: 0 of 900 ratings."]);
});

it("sees a clear win for either side", () => {
  const win = compare(visits(225, 0.6, 0.4));
  if (!win.enough) throw new Error("not enough");
  expect([win.engine, win.popular].map((s) => [Math.round(100 * s.likes / s.ratings), s.ratings])).toEqual([[60, 450], [40, 450]]);
  expect(win.low).toBeGreaterThan(0);
  expect(win.low).toBeLessThan(win.lead);
  expect(win.high).toBeGreaterThan(win.lead);
  expect(win.verdict).toBe("Visitors like the engine's picks more often than popular songs.");
  const loss = compare(visits(225, 0.4, 0.6));
  expect(loss.enough && loss.verdict).toBe("Visitors like popular songs more often than the engine's picks.");
});

it("sees no difference, and says when to stop", () => {
  const once = lines(compare(visits(225, 0.51, 0.5)));
  expect(once.slice(-2)).toEqual(["No clear difference.", "Look once more at 1800 ratings, then stop."]);
  expect(lines(compare(visits(450, 0.5, 0.5))).at(-1)).toContain("Stop here.");
});

it("one busy visitor does not make a clear win", () => {
  // Nearly all likes of the engine come from one page load, so the range must stay wide.
  const crowd = visits(200, 0.5, 0.5);
  const fan = Array.from({ length: 200 }, (_, i) => vote(9999, 1000 + i, i % 2 ? "engine" : "popular", i % 2 === 1));
  const result = compare([...crowd, ...fan]);
  if (!result.enough) throw new Error("not enough");
  expect(result.lead).toBeGreaterThan(0.1);
  expect(result.verdict).toBe("No clear difference.");
});

it("counts only what it should", () => {
  const some = [
    vote(1, 1, "engine", true), vote(1, 2, "popular", false, 2), vote(1, 3, "popular", true, 5),
    vote(1, 4, "engine", true, 1), // the large card
    vote(1, 5, "new", true), // a chart song
    { ...vote(1, 6, "engine", true), kind: "clip" }, { ...vote(1, 6, "engine", true), kind: "open" },
    vote(1, 7, "engine", true), vote(1, 7, "engine", false), // both a like and a skip
    vote(2, 7, "engine", false), // the same song by somebody else counts
  ];
  expect(counted(some).map((v) => [v.sid, v.to_id])).toEqual([["s1", 1], ["s1", 2], ["s1", 3], ["s2", 7]]);
});

it("the same votes give the same range, and one side alone gives no verdict", () => {
  const votes = visits(230, 0.55, 0.45);
  expect(compare(votes)).toEqual(compare(votes));
  expect(lines(compare(votes.concat(votes).map((v, i) => ({ ...v, sid: `s${i}`, src: "engine" }))))).toEqual(["1840 ratings, but all of them for one side. There is nothing to compare."]);
});
