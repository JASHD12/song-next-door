// Where the visitor stopped: what is kept, when, and that nothing strange comes back.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dealAround, type Going, goesOn, keepQueue, Keeping, playText, queueAgain, readGoing } from "../src/going-on.ts";
import { deal, NOTHING } from "../src/memory.ts";
import { Own, readMine } from "../src/mine.ts";
import * as Q from "../src/queue.ts";
import { five } from "../src/rank.ts";
import { small } from "./small.ts";

const KEY = "song-next-door";
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 24, 12);
const name = (id: number) => ({ id, title: `Song ${id}`, singer: `Singer ${id}` });
/** Our songs have the number 1000 + row */
const song = (row: number) => name(1000 + row);
const row = (id: number) => (id >= 1000 && id < 2000 ? id - 1000 : undefined);
const pick = (n: number) => ({ row: n, reason: 0 as const, because: 0 });
/** The record as mine.ts reads it */
const read = (going: unknown, may = "yes") => readMine(JSON.stringify({ may, going })).going;
const rows = (q: Q.Queue | null) => q?.songs.map((entry) => entry.row);

beforeEach(() => void vi.useFakeTimers({ now: NOW }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the queue", () => {
  /** Two songs heard, one of them our pick, then a list of three, of which the second plays, and one of ours to come */
  const full = (): Q.Queue => {
    const heard = Q.forth(Q.lineUp(Q.play(Q.EMPTY, 1), [pick(2)]))!;
    return Q.lineUp(Q.add(Q.forth(Q.playAll(heard, [3, 4, 5], "Best of Hindi"))!, 6), [pick(7)]);
  };

  it("comes back with its songs, its place, its lists and Repeat, but without our picks to come", () => {
    const left = keepQueue({ ...full(), repeat: "all" }, song)!;
    expect(left).toEqual({
      at: NOW, place: 3, repeat: "all", lists: ["Best of Hindi"],
      songs: [[1, -1], [2, -1], [3, 0], [4, 0], [5, 0], [6, -1]].map(([n, list]) => ({ ...song(n!), list })),
    });
    const again = queueAgain(read({ queue: left })!.queue!, row)!;
    expect([rows(again), again.at, again.repeat]).toEqual([[1, 2, 3, 4, 5, 6], 3, "all"]);
    expect(again.songs[2]!.from).toEqual({ name: "Best of Hindi" });
    expect(new Set(again.songs.slice(2, 5).map(({ from }) => from)).size).toBe(1); // the songs of a list know each other
    expect(again.songs.every(({ own, pick }) => own && !pick)).toBe(true);
    // "Repeat: all songs" begins with the list again.
    const last = Q.forth(Q.forth(again)!)!;
    expect(Q.forth(last)!.at).toBe(2);
  });

  it("without a song that we do not have any more; if that is the one that played, the next one is on", () => {
    const left = keepQueue(full(), song)!;
    const without = (...gone: number[]) => {
      const q = queueAgain(left, (id) => (gone.includes(id - 1000) ? undefined : row(id)));
      return q && [rows(q), Q.playing(q)?.row];
    };
    expect(without(1, 5)).toEqual([[2, 3, 4, 6], 4]);
    expect(without(4)).toEqual([[1, 2, 3, 5, 6], 5]);
    expect(without(4, 5, 6)).toBe(null);
    expect(without(1, 2, 3, 4, 5, 6)).toBe(null);
  });

  it("holds 200 songs at most, those to come first", () => {
    const list = Q.playAll(Q.EMPTY, Array.from({ length: 200 }, (_, i) => i));
    const long = Q.playAll({ ...list, at: 149 }, Array.from({ length: 200 }, (_, i) => 200 + i));
    const left = keepQueue(long, song)!;
    expect([left.songs.length, left.place, left.songs[0]!.id]).toEqual([200, 0, 1200]);
    const late = keepQueue({ ...long, at: 340 }, song)!;
    expect([late.songs.length, late.songs[late.place]!.id]).toEqual([200, song(long.songs[340]!.row).id]);
  });

  it("is nothing when the dock is closed", () => expect(keepQueue(Q.EMPTY, song)).toBe(null));

  it("the button says how many songs come", () => {
    const q = Q.playAll(Q.EMPTY, [1, 2, 3]);
    expect([playText(q, 1), playText({ ...q, at: 1 }, 2), playText({ ...q, at: 2 }, 3)]).toEqual(["Play it, and 2 more songs", "Play it, and 1 more song", "Play it"]);
    expect([playText(q, 9), playText({ ...q, at: 2 }, 9)]).toEqual(["Play 3 songs", "Play 1 song"]);
  });
});

describe("what comes from the device", () => {
  const songs = [1, 2, 3].map((n) => ({ ...song(n), list: -1 }));
  const good = { queue: { at: NOW - 1, songs, place: 1, repeat: "one", lists: [] }, visit: { at: NOW - 1, songs: [name(5)], quiet: false } };

  it("is taken as it is if it is good", () => expect(read(good)).toEqual(good));

  it("is nothing without a yes", () => {
    expect(readMine(JSON.stringify({ going: good })).going).toBe(undefined);
    expect(read(good, "no")).toBe(undefined);
  });

  it("is dropped after two weeks, each part for itself, and so is what comes from the future", () => {
    const at = (time: unknown) => read({ queue: { ...good.queue, at: time }, visit: good.visit });
    expect(at(NOW - 13.9 * DAY)?.queue).not.toBe(null);
    for (const time of [NOW - 14 * DAY, 0, -1, NOW + 2 * DAY, 1e300, 1.5, String(NOW), null, undefined]) expect(at(time)).toEqual({ queue: null, visit: good.visit });
    expect(read({ queue: { ...good.queue, at: 0 }, visit: { ...good.visit, at: 0 } })).toBe(undefined);
  });

  it("is dropped if it makes no sense", () => {
    for (const x of [null, 7, "x", [], {}, { queue: 1, visit: 2 }, { queue: [], visit: [] }, { queue: {}, visit: {} }]) expect(read(x)).toBe(undefined);
    const queue = (part: object) => read({ queue: { ...good.queue, ...part } })?.queue;
    for (const place of [-1, 3, 1.5, 1e9, "1", null]) expect(queue({ place })).toBe(undefined);
    for (const wrong of [null, "abc", { length: 3 }, [], [1, null, "x"]]) expect(queue({ songs: wrong })).toBe(undefined);
    expect(queue({ repeat: "always", lists: 5 })).toEqual({ ...good.queue, repeat: "off" });
    expect(readMine("{not json").going).toBe(undefined);
  });

  it("loses only the songs that are broken, and the queue stands where it stood", () => {
    const broken = [{ id: -4, title: "x" }, songs[0], null, { ...songs[1], title: 7 }, songs[2], { ...songs[1], list: 99 }];
    expect(read({ queue: { ...good.queue, songs: broken, place: 4 } })!.queue).toMatchObject({ songs: [songs[0], songs[2], songs[1]], place: 1 });
    expect(read({ queue: { ...good.queue, songs: broken, place: 3 } })!.queue).toMatchObject({ place: 1 });
    expect(read({ queue: { ...good.queue, songs: broken.slice(0, 4), place: 3 } })).toBe(undefined);
  });

  it("is cut to length and to one line of text, and brings nothing else along", () => {
    const long = Array.from({ length: 5000 }, (_, i) => ({ ...name(i + 1), more: "x".repeat(99), list: 0 }));
    const { queue, visit } = read({ queue: { at: NOW, songs: long, place: 0, lists: ["a\nb\u202e".repeat(500)], evil: 1 }, visit: { at: NOW, songs: long, evil: 1 }, evil: 1 })!;
    expect([queue!.songs.length, visit!.songs]).toEqual([200, [4996, 4997, 4998, 4999, 5000].map(name)]);
    expect(queue!.lists[0]!.length).toBeLessThanOrEqual(200);
    expect(queue!.lists[0]).not.toMatch(/[\n\u202e]/);
    expect(JSON.stringify([queue, visit])).not.toMatch(/evil|more/);
  });
});

it("a visit goes on by itself for twelve hours", () => {
  const visit = (hours: number) => goesOn({ at: NOW - hours * 3_600_000, songs: [], quiet: false });
  expect([visit(0), visit(11.9), visit(12), visit(48)]).toEqual([true, true, false, false]);
});

describe("five cards when an earlier visit goes on", async () => {
  const { shop } = await small();
  shop.next.set(0, [[1, 60, 1], [2, 50, 2], [3, 40, 2], [4, 30, 0]]);
  shop.next.set(7, [[8, 90, 1], [2, 80, 2], [4, 70, 2], [3, 10, 2]]);
  const random = () => 0.4;

  it("the first one is the best for the song on screen alone, with its reason, and the others are for the whole visit", () => {
    const m = { ...NOTHING, visit: [7, 0] };
    const [alone] = five(shop, [0], [], [], 0);
    expect(deal(shop, m, random).cards[0]!.row).not.toBe(alone!.row);
    for (const luck of [0, 0.2, 0.4, 0.6, 0.8, 0.99]) {
      const { cards, memory } = dealAround(shop, m, () => luck);
      expect(cards[0]).toEqual(alone);
      expect(cards.length).toBe(5);
      expect(new Set(cards.map((card) => card.row)).size).toBe(5);
      expect(cards.filter(({ src }) => src === "popular").length).toBe(1);
      expect(cards.map((card) => card.row)).toContain(2); // the best for both
      expect(memory).toEqual({ ...m, shown: cards.map((card) => card.row) });
    }
  });

  it("a visit of one song gets the same cards as ever", () => {
    const m = { ...NOTHING, visit: [0] };
    expect(new Set(dealAround(shop, m, random).cards.map((card) => card.row))).toEqual(new Set(deal(shop, m, random).cards.map((card) => card.row)));
    expect(dealAround(shop, NOTHING, random).cards).toEqual([]);
  });

  it("at most two of one main singer, or of one film", async () => {
    const { shop } = await small();
    const songs = [...shop.songs];
    for (let i = 0; i < 12; i++) shop.songs.push({ ...songs[8]!, id: 2000 + i, title: `New ${i}`, film: -1, singers: [i < 6 ? 0 : 10 + i] });
    // Rows 9 to 14 are of the singer 0, and so is the best song for the one on screen.
    shop.next.set(8, [[9, 100, 2]]);
    shop.next.set(7, [[10, 1000, 2], [11, 900, 2], [15, 800, 2], [16, 700, 2], [17, 600, 2]]);
    for (const luck of [0, 0.3, 0.6, 0.9]) {
      const { cards } = dealAround(shop, { ...NOTHING, visit: [7, 8] }, () => luck);
      expect(cards[0]!.row).toBe(9);
      expect(cards.filter(({ row, src }) => src === "engine" && shop.song(row).singers[0] === 0).length).toBeLessThanOrEqual(2);
    }
  });
});

describe("keeping", () => {
  let kept: Map<string, string>;
  let hear: Record<string, () => void>;
  let page: { hidden: boolean };
  let writes: number;
  let full: boolean;
  beforeEach(() => {
    [kept, hear, page, writes, full] = [new Map(), {}, { hidden: false }, 0, false];
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, text: string) => {
        if (full) throw new DOMException("full", "QuotaExceededError");
        writes++;
        kept.set(key, text);
      },
      removeItem: (key: string) => kept.delete(key),
    });
    const listen = (what: string, on: () => void) => { hear[what] = on; };
    vi.stubGlobal("addEventListener", listen);
    vi.stubGlobal("document", { addEventListener: listen, get hidden() { return page.hidden; } });
  });
  const going = (): Going | undefined => readMine(kept.get(KEY) ?? null).going;
  function open(may: "" | "yes", visit: number[] = []) {
    if (may) kept.set(KEY, JSON.stringify({ may }));
    const own = new Own(() => {});
    return { own, keeping: new Keeping(own, song, visit) };
  }
  const two = Q.playAll(Q.EMPTY, [1, 2]);

  it("without a yes nothing is written, however the page is left; a yes later keeps what is there then", () => {
    const { own, keeping } = open("");
    keeping.look(two, [1]);
    vi.advanceTimersByTime(10_000);
    page.hidden = true;
    hear.visibilitychange!();
    hear.pagehide!();
    own.answer(false);
    keeping.look(two, [1, 2]);
    vi.advanceTimersByTime(10_000);
    hear.pagehide!();
    expect([kept.size, own.mine.going]).toEqual([0, undefined]);
    own.answer(true);
    keeping.look(two, [1, 2]); // the page calls it after every change
    vi.advanceTimersByTime(2000);
    expect(going()).toMatchObject({ queue: { place: 0, songs: [song(1), song(2)] }, visit: { songs: [song(1), song(2)], quiet: false } });
  });

  it("writes at most once in two seconds, and at once when the page goes out of sight", () => {
    const { keeping } = open("yes");
    for (let i = 1; i <= 8; i++) {
      keeping.look(two, Array.from({ length: i }, (_, k) => k));
      vi.advanceTimersByTime(500);
    }
    expect(writes).toBe(2);
    keeping.look(Q.forth(two)!, [9]);
    expect(writes).toBe(2);
    page.hidden = true;
    hear.visibilitychange!();
    hear.pagehide!();
    vi.advanceTimersByTime(10_000);
    expect(writes).toBe(3);
    expect(going()).toMatchObject({ queue: { place: 1 }, visit: { songs: [song(9)] } });
  });

  it("a queue that is closed before it was ever written also takes the queue of before away", () => {
    const { own, keeping } = open("yes");
    own.leave({ queue: keepQueue(two, song), visit: { at: NOW, songs: [song(4)], quiet: false } });
    keeping.look(two, []);
    vi.advanceTimersByTime(500);
    keeping.look(Q.EMPTY, []);
    vi.advanceTimersByTime(2000);
    expect(going()!.queue).toBe(null);
  });

  it("does not touch what is there before something has changed, nor for our picks alone", () => {
    const { own, keeping } = open("yes", [4]);
    own.leave({ queue: keepQueue(two, song), visit: { at: NOW, songs: [song(4)], quiet: true } });
    const before = kept.get(KEY);
    keeping.look(Q.EMPTY, [4]);
    vi.advanceTimersByTime(5000);
    expect(kept.get(KEY)).toBe(before);
    keeping.look(two, [4]);
    vi.advanceTimersByTime(5000);
    const then = writes;
    keeping.look(Q.lineUp(two, [pick(3)]), [4]);
    vi.advanceTimersByTime(5000);
    expect(writes).toBe(then);
    // A closed dock leaves no queue, and the visit is still not wanted on the start view.
    keeping.look(Q.EMPTY, [4]);
    vi.advanceTimersByTime(5000);
    expect(going()).toEqual({ queue: null, visit: { at: NOW, songs: [song(4)], quiet: true } });
  });

  it("nothing comes back after \"Delete everything\", here or in another tab", () => {
    const { own, keeping } = open("yes");
    keeping.look(two, [1]);
    own.forget();
    vi.advanceTimersByTime(5000);
    expect(kept.size).toBe(0);
    const other = open("yes");
    other.keeping.look(two, [1]);
    kept.delete(KEY); // the other tab has done it, and this one has not heard of it yet
    hear.pagehide!();
    expect(kept.size).toBe(0);
  });

  it("after \"Delete everything\" and a new yes the same queue and the same visit are kept again", () => {
    const { own, keeping } = open("yes");
    keeping.look(two, [1]);
    vi.advanceTimersByTime(2000);
    const before = going();
    expect(before).toMatchObject({ queue: { songs: [song(1), song(2)] }, visit: { songs: [song(1)] } });
    own.forget();
    keeping.look(Q.EMPTY, []);
    vi.advanceTimersByTime(5000);
    expect(kept.size).toBe(0);
    own.answer(true);
    keeping.look(Q.playAll(Q.EMPTY, [1, 2]), [1]);
    vi.advanceTimersByTime(2000);
    expect(going()).toMatchObject({ queue: { songs: before!.queue!.songs }, visit: { songs: before!.visit!.songs } });
  });

  it("when there is no room it tries once and leaves it at that", () => {
    const { own, keeping } = open("yes");
    full = true;
    keeping.look(two, [1]);
    vi.advanceTimersByTime(2000);
    expect(own.refused).toBe(true);
    keeping.look(Q.forth(two)!, [1, 2]);
    expect(vi.getTimerCount()).toBe(0);
  });
});
