import { expect, it } from "vitest";
import { add, back, coming, EMPTY, forth, jump, lineUp, onlyOwn, play, playAll, playing, playNext, type Queue, remove, repeat, shuffle, up } from "../src/queue.ts";
import { type Pick, PLAYED } from "../src/rank.ts";

const picks = (...rows: number[]): Pick[] => rows.map((row) => ({ row, reason: PLAYED, because: 1 }));
/** Heard songs, the one that plays in brackets, songs to come. Our picks have a star. */
const text = (q: Queue) => q.songs.map((e, i) => (i === q.at ? `[${e.row}]` : `${e.row}${e.own ? "" : "*"}`)).join(" ");
const step = (q: Queue) => forth(q) ?? q;

/** 1 was heard, 2 plays, 3 and 4 are the visitor's own, 50 to 52 are ours */
const full = lineUp(step(playAll(EMPTY, [1, 2, 3, 4])), picks(50, 51, 52));

it("begins empty, and a song that is played stands alone", () => {
  expect([playing(EMPTY), coming(EMPTY), forth(EMPTY), back(EMPTY)]).toEqual([undefined, [], null, null]);
  expect(text(play(EMPTY, 7))).toBe("[7]");
  expect(text(full)).toBe("1 [2] 3 4 50* 51* 52*");
});

it("a song that is played now keeps the visitor's own songs and drops our picks", () => {
  expect(text(play(full, 9))).toBe("1 2 [9] 3 4");
  expect(text(play(full, 4))).toBe("1 2 [4] 3");
  expect(text(play(full, 51))).toBe("1 2 [51] 3 4");
  expect(text(playAll(full, [7, 8]))).toBe("1 2 [7] 8");
  expect(playAll(full, [])).toBe(full);
});

it("own songs always come before our picks, and no song comes twice", () => {
  expect(text(playNext(full, 9))).toBe("1 [2] 9 3 4 50* 51* 52*");
  expect(text(add(full, 9))).toBe("1 [2] 3 4 9 50* 51* 52*");
  expect(text(playNext(full, 4))).toBe("1 [2] 4 3 50* 51* 52*");
  expect(text(add(full, 3))).toBe("1 [2] 4 3 50* 51* 52*");
  expect(text(add(full, 51))).toBe("1 [2] 3 4 51 50* 52*");
  expect(text(onlyOwn(full))).toBe("1 [2] 3 4");
});

it("removes and moves songs to come, and never one that was heard or plays", () => {
  expect(text(remove(full, 2))).toBe("1 [2] 4 50* 51* 52*");
  for (const i of [0, 1, 99]) expect(text(remove(full, i))).toBe(text(full));
  expect(text(up(full, 3))).toBe("1 [2] 4 3 50* 51* 52*");
  for (const i of [0, 1, 2, 99]) expect(up(full, i)).toBe(full);
  // A pick that the visitor moves becomes part of their own order, and so does what stands above it.
  expect(text(up(full, 5))).toBe("1 [2] 3 4 51 50* 52*");
  expect(text(up(full, 4))).toBe("1 [2] 3 50 4 51* 52*");
});

it("jumps to a song to come, and the others stay", () => {
  expect(text(jump(full, 3))).toBe("1 2 [4] 3 50* 51* 52*");
  expect(text(jump(full, 5))).toBe("1 2 [51] 3 4 50* 52*");
  for (const i of [0, 1, 99]) expect(jump(full, i)).toBe(full);
});

it("goes forth to the end and back to the beginning", () => {
  let q: Queue | null = playAll(EMPTY, [1, 2, 3]);
  expect(back(q)).toBeNull();
  q = step(step(q));
  expect([text(q), forth(q)]).toEqual(["1 2 [3]", null]);
  expect(text(back(q) ?? EMPTY)).toBe("1 [2] 3");
});

it("repeats all songs, without our picks", () => {
  const q = repeat(full, "all");
  expect(text(q)).toBe("1 [2] 3 4");
  expect(text(step(step(step(q))))).toBe("[1] 2 3 4");
  expect(text(repeat(full, "one"))).toBe("1 [2] 3 4");
  expect(repeat(q, "off").repeat).toBe("off");
  expect(forth(repeat(EMPTY, "all"))).toBeNull();
});

it("shuffles only the visitor's own songs to come, each of them once", () => {
  const long = lineUp(playAll(EMPTY, [0, 1, 2, 3, 4, 5, 6, 7]), picks(50, 51));
  let n = 0;
  const mixed = shuffle(long, () => [0.99, 0.2, 0.5, 0, 0.7, 0.3, 0.1][n++ % 7]!);
  expect(text(mixed)).toBe("[0] 7 2 4 1 6 3 5 50* 51*");
  expect(text(shuffle(long)).split(" ").sort()).toEqual(text(long).split(" ").sort());
});
