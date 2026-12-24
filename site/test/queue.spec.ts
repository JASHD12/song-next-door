import { expect, it } from "vitest";
import { add, back, clear, coming, down, EMPTY, forth, jump, lineUp, mixed, onlyOwn, play, playAll, playing, playNext, putBack, type Queue, remove, repeat, shuffle, up } from "../src/queue.ts";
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

it("after a whole list come the songs that the visitor had added, but not the rest of the list before it, nor our picks", () => {
  // 3 and 4 are left of a list. 8, 9 and the pick 51 are there because the visitor wanted each of them.
  const q = up(add(playNext(full, 9), 8), 6);
  expect(text(q)).toBe("1 [2] 9 3 4 50 8 51* 52*");
  expect(text(playAll(q, [6, 7]))).toBe("1 2 [6] 7 9 50 8");
  expect(text(playAll(q, [8, 6]))).toBe("1 2 [8] 6 9 50");
  // One song in between: then the list goes on.
  expect(text(step(play(playAll(EMPTY, [6, 7]), 9)))).toBe("6 9 [7]");
});

it("remembers with which list a song came, until the visitor asks for the song itself", () => {
  const from = (q: Queue) => q.songs.map((e) => e.from?.name ?? "-").join(" ");
  const q = lineUp(add(playAll(play(EMPTY, 1), [2, 3, 4], "Best"), 9), picks(50));
  expect([text(q), from(q)]).toEqual(["1 [2] 3 4 9 50*", "- Best Best Best - -"]);
  expect(from(up(q, 3))).toBe("- Best Best Best - -");
  expect([text(playNext(q, 4)), from(playNext(q, 4))]).toEqual(["1 [2] 4 3 9 50*", "- Best - Best - -"]);
  expect(from(playAll(EMPTY, [2]))).toBe("");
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

it("moves a song to come down, but not below the last one", () => {
  expect(text(down(full, 2))).toBe("1 [2] 4 3 50* 51* 52*");
  for (const i of [-1, 0, 1, 6, 99]) expect(down(full, i)).toBe(full);
  // Below a pick of ours: that pick now stands in the visitor's own order. Our picks never come before own songs.
  expect(text(down(full, 3))).toBe("1 [2] 3 50 4 51* 52*");
  expect(text(down(full, 4))).toBe("1 [2] 3 4 51 50 52*");
  expect(text(up(down(full, 2), 3))).toBe(text(full));
});

it("clears the visitor's own songs to come, and can put them back", () => {
  expect(text(clear(full))).toBe("1 [2] 50* 51* 52*");
  expect(text(clear(EMPTY))).toBe("");
  const gone = coming(full).filter((e) => e.own);
  // Meanwhile a song may have ended, and another one may have been added.
  expect(text(putBack(clear(full), gone))).toBe("1 [2] 3 4");
  expect(text(putBack(add(step(clear(full)), 9), gone))).toBe("1 2 [50] 9 3 4");
  expect(text(putBack(add(clear(full), 4), gone))).toBe("1 [2] 4 3");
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

it("in the second round of 'repeat all' our picks are songs to repeat, and only a new list takes their place", () => {
  const second = step(step(repeat(step(step(lineUp(play(EMPTY, 1), picks(50, 51)))), "all")));
  expect(text(second)).toBe("1 [50] 51*");
  expect(text(onlyOwn(second))).toBe("1 [50] 51*");
  expect(text(play(second, 9))).toBe("1 50* [9] 51*");
  const more = add(second, 9);
  expect(text(putBack(clear(more), coming(more).filter((e) => e.own)))).toBe("1 [50] 9 51*");
  expect(text(playAll(second, [7, 8]))).toBe("1 50* [7] 8");
});

it("repeats the newest list, not what was heard before it", () => {
  const all = (q: Queue, steps: number) => { for (let i = 0; i < steps; i++) q = step(q); return text(q); };
  const q = repeat(add(playAll(play(play(EMPTY, 1), 2), [3, 4], "Best"), 9), "all");
  expect(text(q)).toBe("1 2 [3] 4 9");
  expect(all(q, 3)).toBe("1 2 [3] 4 9");
  expect(all(q, 4)).toBe("1 2 3 [4] 9");
  // The same list once more is a new one.
  expect(all(playAll(step(q), [4, 3], "Best"), 3)).toBe("1 2 3 4 [4] 3 9");
  // What the visitor changes at its beginning does not matter: it begins with the first of its songs, wherever that stands.
  expect(all(playNext(back(q) ?? q, 8), 5)).toBe("1 2 8 [3] 4 9");
});

it("mixes everything once, and leaves what it was given alone", () => {
  const rows = Array.from({ length: 200 }, (_, i) => i);
  const result = mixed(rows);
  expect(result).not.toEqual(rows);
  expect([...result].sort((a, b) => a - b)).toEqual(rows);
  expect(rows[0]).toBe(0);
  expect(mixed([])).toEqual([]);
});

it("shuffles only the visitor's own songs to come, each of them once", () => {
  const long = lineUp(playAll(EMPTY, [0, 1, 2, 3, 4, 5, 6, 7]), picks(50, 51));
  let n = 0;
  const mixed = shuffle(long, () => [0.99, 0.2, 0.5, 0, 0.7, 0.3, 0.1][n++ % 7]!);
  expect(text(mixed)).toBe("[0] 7 2 4 1 6 3 5 50* 51*");
  expect(text(shuffle(long)).split(" ").sort()).toEqual(text(long).split(" ").sort());
});
