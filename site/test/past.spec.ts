// The history as one list. Found by the first visitors: two lists looked the same, and a song that was removed from one still stood in the other.
import { describe, expect, it } from "vitest";
import type { Mine, Saved } from "../src/mine.ts";
import { again, type Gone, pastOf, withoutPast, withPast } from "../src/past.ts";

const song = (id: number, at: number): Saved => ({ id, title: `Song ${id}`, singer: "Somebody", at });
const left = (...ids: number[]) => ids.map((id) => ({ id, title: `Song ${id}`, singer: "Somebody" }));
const visit = (...ids: number[]) => ({ at: 5, songs: left(...ids), quiet: false });
const mine = (part: Partial<Mine>): Mine => ({ agreed: 0, keep: true, small: false, may: "yes", likes: [], lately: [], lists: [], ...part }) as Mine;
const ids = (songs: { id: number }[]) => songs.map(({ id }) => id);

describe("the history", () => {
  const all = mine({ likes: [song(1, 1)], lately: [song(1, 40), song(2, 20)], seen: [song(3, 50), song(1, 39), song(2, 21)], going: { queue: null, visit: visit(2, 1) } });

  it("has every song that was open or played, newest first, each once", () => {
    expect(pastOf(all).map(({ id, at }) => [id, at])).toEqual([[3, 50], [1, 40], [2, 21]]);
    expect(pastOf(mine({}))).toEqual([]);
  });
  it("lets a song go everywhere, but not out of the likes, and gives it back to where it stood", () => {
    const gone: Gone = new Map();
    const now = withoutPast(all, new Set([1]), gone);
    expect([ids(now.lately), ids(now.seen!), ids(now.going!.visit!.songs), ids(now.likes)]).toEqual([[2], [3, 2], [2], [1]]);
    expect(withPast(now, [1], gone)).toEqual(all);
  });
  it("goes as a whole, comes back as a whole or in parts, and in any order", () => {
    const gone: Gone = new Map();
    const none = withoutPast(all, new Set([1, 2, 3]), gone);
    expect([none.lately, "seen" in none, "going" in none]).toEqual([[], false, false]);
    expect(withPast(none, [1, 2, 3], gone)).toEqual(all);
    expect(withPast(withPast(withPast(none, [2], gone), [3], gone), [1], gone)).toEqual(all);
    expect(ids(pastOf(withPast(none, [2], gone)))).toEqual([2]);
  });
  it("one song goes first and then all the others: all of them come back", () => {
    const gone: Gone = new Map();
    const none = withoutPast(withoutPast(all, new Set([1]), gone), new Set([1, 2, 3]), gone);
    expect(withPast(none, [1, 2, 3], gone)).toEqual(all);
  });
  it("keeps the queue, and what another tab has added meanwhile", () => {
    const queue = { at: 1, songs: [], place: 0, repeat: "off", lists: [] } as never;
    const gone: Gone = new Map();
    const now = withoutPast(mine({ ...all, going: { queue, visit: visit(1) } }), new Set([1]), gone);
    expect(now.going).toEqual({ queue, visit: null });
    const later = withPast({ ...now, seen: [song(9, 90), ...now.seen!], going: { queue, visit: visit(9) } }, [1], gone);
    expect([ids(later.seen!), later.going?.queue]).toEqual([[9, 3, 1, 2], queue]);
  });
  it("changes nothing if the song is not there", () => {
    const gone: Gone = new Map();
    expect([withoutPast(all, new Set([77]), gone), gone.size]).toEqual([all, 0]);
  });
  it("puts songs back among the others in the old order", () => {
    expect(again([1, 2, 3], [3, 4], [1], (n) => n)).toEqual([1, 3, 4]);
  });
});
