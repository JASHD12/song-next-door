// The rules of the queue that a browser test cannot see: what counts as heard or passed over, and answers that come too late.
import { beforeEach, expect, it, vi } from "vitest";
import { Own } from "../src/mine.ts";
import type { Pick } from "../src/rank.ts";
import type { News } from "../src/video.ts";

const video = { played: [] as string[], again: 0, seconds: 0, hear: (_: News) => {} };
vi.mock("../src/video.ts", () => ({
  Video: class {
    constructor(_: unknown, hear: (news: News) => void) { video.hear = hear; }
    play(id: string) { video.played.push(id); video.seconds = 0; }
    again() { video.again++; }
    get seconds() { return video.seconds; }
    close() {}
  },
}));
const { Listening } = await import("../src/listening.ts");
const { Video } = await import("../src/video.ts");

const page = { hidden: false, look: () => {} };
const pick = (row: number): Pick => ({ row, reason: 0, because: 0 });
let kept: string | null;
let heard: number[];
let passed: number[];
let after: (row: number, without: number[], most: number) => Promise<Pick[]>;

function open(keep: boolean) {
  kept = JSON.stringify({ agreed: 1, keep, small: false });
  const listening = new Listening({ tell: () => {}, after: (...asked) => after(...asked), heard: (row) => heard.push(row), passed: (row) => passed.push(row) }, new Own(() => {}));
  listening.know(Array.from({ length: 100 }, (_, row) => `v${row}`));
  listening.play(1);
  listening.show({} as HTMLElement, Video);
  video.hear("playing");
  return listening;
}
const soon = () => new Promise((done) => setTimeout(done));
const toCome = (l: InstanceType<typeof Listening>) => l.queue.songs.slice(l.queue.at + 1).map((e) => e.row);

beforeEach(() => {
  Object.assign(video, { played: [], again: 0, seconds: 0 });
  [heard, passed, page.hidden] = [[], [], false];
  after = async (_, without, most) => Array.from({ length: 50 }, (_, i) => 50 + i).filter((row) => !without.includes(row)).slice(0, most).map(pick);
  vi.stubGlobal("document", { get hidden() { return page.hidden; }, activeElement: null, body: null, getElementById: () => null, addEventListener: (_: string, f: () => void) => { page.look = f; } });
  vi.stubGlobal("localStorage", { getItem: () => kept, setItem: (_: string, text: string) => { kept = text; }, removeItem: () => { kept = null; } });
  vi.stubGlobal("addEventListener", () => {});
});

it("a song that ends was heard; Next within 30 seconds means passed over, later nothing", async () => {
  const l = open(true);
  await soon();
  expect(toCome(l)).toEqual([50, 51, 52, 53, 54]);
  video.hear("ended");
  expect([heard, passed, l.row]).toEqual([[1], [], 50]);
  l.next(); // before the song has begun: no word about it
  video.hear("playing");
  video.seconds = 29;
  l.next();
  video.hear("playing");
  video.seconds = 31;
  l.next();
  expect([heard, passed, l.row]).toEqual([[1], [51], 53]);
});

it("our picks are fetched when the last song begins, without any song of this queue", async () => {
  const asked: [number, number[], number][] = [];
  const picks = after;
  after = (row, without, most) => { asked.push([row, [...without], most]); return picks(row, without, most); };
  const l = open(true);
  await soon();
  for (let i = 0; i < 5; i++) { video.hear("ended"); video.hear("playing"); }
  await soon();
  expect(asked).toEqual([[1, [1], 5], [54, [1, 50, 51, 52, 53, 54], 5]]);
  expect(toCome(l)).toEqual([55, 56, 57, 58, 59]);
});

it("picks that come too late are dropped", async () => {
  const answers: ((picks: Pick[]) => void)[] = [];
  after = () => new Promise((done) => answers.push(done));
  const l = open(true);
  l.play(2);
  answers.forEach((answer, i) => answer([pick(60 + i)]));
  await soon();
  expect([l.row, toCome(l), l.looking]).toEqual([2, [60 + answers.length - 1], false]);
  l.close();
  expect([l.open, l.queue.songs.length]).toEqual([false, 0]);
});

it("without 'keep playing' the visitor's own songs play on, and Next still brings one of ours", async () => {
  const l = open(false);
  l.add(2);
  video.hear("ended");
  video.hear("playing");
  expect(l.row).toBe(2);
  video.hear("ended");
  await soon();
  expect([l.row, l.news]).toEqual([2, "over"]);
  l.next();
  await soon();
  expect([l.row, toCome(l)]).toEqual([50, []]);
});

it("nothing begins while the page is hidden", async () => {
  const l = open(true);
  await soon();
  page.hidden = true;
  video.hear("ended");
  await soon();
  expect([video.played, l.waits]).toEqual([["v1"], true]);
  page.look();
  expect(video.played).toEqual(["v1"]);
  page.hidden = false;
  page.look();
  page.look();
  expect(video.played).toEqual(["v1", "v50"]);
});

it("passes over a song that fails, and stops after three", async () => {
  vi.useFakeTimers();
  try {
    const l = open(true);
    await vi.advanceTimersByTimeAsync(0);
    video.hear("ended");
    for (const row of [50, 51]) {
      video.hear("failed");
      expect([l.row, l.news]).toEqual([row, "passing"]);
      await vi.advanceTimersByTimeAsync(4000);
    }
    video.hear("failed");
    await vi.advanceTimersByTimeAsync(9000);
    expect([l.row, l.news, passed]).toEqual([52, "stopped", []]);
    // The visitor goes on by hand while a failed song still waits: only one step.
    l.play(3);
    video.hear("failed");
    l.next();
    await vi.advanceTimersByTimeAsync(9000);
    expect(l.queue.at).toBe(l.queue.songs.findIndex((e) => e.row === 3) + 1);
  } finally {
    vi.useRealTimers();
  }
});

it("repeats one song, but goes on when the visitor wants to", async () => {
  const l = open(true);
  l.repeat("one");
  video.hear("ended");
  expect([video.again, l.row, l.news]).toEqual([1, 1, "playing"]);
  l.next();
  await soon();
  expect(l.row).toBe(50);
  video.hear("failed");
  expect(l.news).toBe("failed");
});

it("Back goes to the song before, and later in a song to its beginning", async () => {
  const l = open(true);
  await soon();
  video.hear("ended");
  video.hear("playing");
  video.seconds = 6;
  l.back();
  expect([l.row, video.again]).toEqual([50, 1]);
  video.seconds = 4;
  l.back();
  expect(l.row).toBe(1);
  l.back();
  expect([l.row, video.again]).toEqual([1, 2]);
});

/** Without a video: every fifth song */
const some = (l: InstanceType<typeof Listening>, count = 100) => l.know(Array.from({ length: count }, (_, row) => (row % 5 === 4 ? "" : `v${row}`)));

it("plays a whole list in its order, without the songs that have no video, and then the visitor's own", async () => {
  const l = open(false);
  some(l);
  l.add(30);
  l.playAll([2, 3, 4, 6, 9, 99, 1000], false, "Best");
  expect([l.row, toCome(l), video.played]).toEqual([2, [3, 6, 30], ["v1", "v2"]]);
  for (const row of [3, 6, 30]) {
    video.hear("playing");
    video.hear("ended");
    expect(l.row).toBe(row);
  }
  // After the last song ours do not go on: the visitor did not want that.
  video.hear("playing");
  video.hear("ended");
  await soon();
  expect([l.row, l.news, toCome(l)]).toEqual([30, "over", []]);
  expect(heard).toEqual([2, 3, 6, 30]);
});

it("our picks follow a list only with 'keep playing', and only when its last song has begun", async () => {
  const asked: number[] = [];
  const picks = after;
  after = (row, without, most) => { asked.push(row); return picks(row, without, most); };
  const l = open(true);
  await soon();
  l.playAll([2, 3], false);
  await soon();
  expect([toCome(l), asked]).toEqual([[3], [1]]);
  video.hear("playing");
  video.hear("ended");
  await soon();
  expect([l.row, toCome(l), asked]).toEqual([3, [50, 51, 52, 53, 54], [1, 3]]);
});

it("a list without any video changes nothing", () => {
  const l = open(false);
  some(l);
  const { queue } = l;
  for (const rows of [[], [4, 9], [1000]]) l.playAll(rows, false);
  expect([l.queue, video.played]).toEqual([queue, ["v1"]]);
  l.videos = null; // we do not know yet
  l.playAll([2, 3], false);
  expect(l.queue).toBe(queue);
});

it("asks first if the visitor never agreed to the notice, and then plays the whole list, whatever the answer about our picks", async () => {
  for (const keep of [true, false]) {
    video.played = [];
    kept = null;
    const l = new Listening({ tell: () => {}, after: (...asked) => after(...asked), heard: () => {}, passed: () => {} }, new Own(() => {}));
    some(l);
    l.playAll([1, 2, 3, 4], false, "Best");
    expect([l.asks, l.row, toCome(l), video.played]).toEqual([true, 1, [2, 3], []]);
    l.agree(keep);
    l.show({} as HTMLElement, Video);
    expect([l.asks, video.played]).toEqual([false, ["v1"]]);
    for (const row of [2, 3]) {
      video.hear("playing");
      video.hear("ended");
      expect(l.row).toBe(row);
    }
    await soon();
    expect(toCome(l).length).toBe(keep ? 5 : 0);
  }
});

it("takes 200 songs of a list at most: mixed, the best-known ones of a list that begins with them, and any of another", () => {
  const l = open(false);
  some(l, 1000);
  const rows = Array.from({ length: 1000 }, (_, row) => row);
  const able = rows.filter((row) => row % 5 !== 4);
  const list = () => l.queue.songs.slice(l.queue.at).map((e) => e.row);
  const sorted = (rows: number[]) => [...rows].sort((a, b) => a - b);
  l.playAll(rows, false);
  expect(list()).toEqual(able.slice(0, 200));
  l.playAll(rows, true, "Best", true);
  expect(list()).not.toEqual(able.slice(0, 200));
  expect(sorted(list())).toEqual(able.slice(0, 200));
  l.playAll(rows, true, "Mine");
  expect([list().length, new Set(list()).size, list().every((row) => able.includes(row))]).toEqual([200, 200, true]);
  expect(Math.max(...list())).toBeGreaterThan(able[200]!);
  expect(l.queue.songs[l.queue.at]?.from?.name).toBe("Mine");
});

it("'Repeat: all songs' repeats the list, and not the song before it", async () => {
  const l = open(true);
  l.playAll([2, 3], false);
  l.repeat("all");
  for (const row of [3, 2, 3, 2]) {
    video.hear("playing");
    video.hear("ended");
    expect(l.row).toBe(row);
  }
});

it("moves a song down, clears the visitor's own songs and puts them back", async () => {
  const l = open(true);
  l.playAll([2, 3, 4, 5], false);
  l.down(2);
  expect(toCome(l)).toEqual([4, 3, 5]);
  const own = l.clear();
  await soon();
  expect([l.row, toCome(l)]).toEqual([2, [50, 51, 52, 53, 54]]); // nothing else is coming, so ours are
  l.putBack(own);
  await soon();
  expect(toCome(l)).toEqual([4, 3, 5]);
});

it("the settings of the player are kept in the one record, and nothing else comes into it", () => {
  kept = null;
  const own = new Own(() => {});
  const l = new Listening({ tell: () => {}, after: async () => [], heard: () => {}, passed: () => {} }, own);
  l.know(["", "v1"]);
  l.play(1);
  expect([l.asks, kept]).toEqual([true, null]);
  l.agree(true);
  expect([l.asks, kept]).toEqual([false, '{"agreed":1,"keep":true,"small":false}']);
  l.resize(true);
  l.keep(false);
  expect(kept).toBe('{"agreed":1,"keep":false,"small":true}');
  expect(l.mine).toBe(own.mine);
});

it("Delete everything does not stop the song that plays, but the next time the notice comes again", () => {
  kept = '{"agreed":1,"keep":false,"small":false}';
  const own = new Own(() => {});
  const l = new Listening({ tell: () => {}, after: async () => [], heard: () => {}, passed: () => {} }, own);
  l.know(["", "v1", "v2"]);
  l.play(1);
  l.show({} as HTMLElement, Video);
  own.forget();
  expect([l.open, l.asks, kept]).toEqual([true, false, null]);
  l.play(2);
  expect(l.asks).toBe(false);
  l.close();
  l.play(1);
  expect(l.asks).toBe(true);
});

const RADIO = { name: "Song one", songs: [1], singer: -1, film: -1 };
const plays = () => { video.hear("playing"); video.hear("ended"); };

it("a radio goes on whatever the switch says, asks its own question first, and leaves the switch as it was", async () => {
  kept = null;
  const l = new Listening({ tell: () => {}, after: (...asked) => after(...asked), heard: () => {}, passed: () => {} }, new Own(() => {}));
  some(l);
  l.tune(RADIO, 1, []);
  expect([l.asks, l.row, l.radio?.name, video.played]).toEqual([true, 1, "Song one", []]);
  l.agree(l.mine.keep);
  l.show({} as HTMLElement, Video);
  await soon();
  expect([l.mine.keep, toCome(l)]).toEqual([false, [50, 51, 52, 53, 54]]);
  for (const row of [50, 51, 52, 53]) {
    plays();
    expect(l.row).toBe(row);
  }
  plays(); // the last one that is lined up: more come
  await soon();
  expect([l.row, toCome(l)]).toEqual([54, [55, 56, 57, 58, 59]]);
});

it("a radio ends when the visitor plays something else or closes the dock, but not when they go on within it", async () => {
  const l = open(false);
  const start = async () => { l.tune(RADIO, 1, []); video.hear("playing"); await soon(); };
  await start();
  l.jump(l.queue.at + 2);
  l.next();
  l.back();
  l.playNext(7);
  l.add(8);
  l.play(l.row!); // this song again
  expect(l.radio).not.toBeNull();
  for (const other of [() => l.play(3), () => l.playAll([4, 5], false), () => l.close()]) {
    await start();
    other();
    await soon();
    expect(l.radio).toBeNull();
    expect(l.queue.songs.slice(l.queue.at + 1).every((e) => e.own)).toBe(true);
  }
});

it("a radio from the song that is on lets it play, opens Up next, and keeps the visitor's own songs", async () => {
  const l = open(false);
  l.playAll([1, 2, 3], false, "Best"); // as if from a list
  video.hear("playing");
  l.add(30);
  l.repeat("all");
  const before = [...video.played];
  l.tune(RADIO, 1, []);
  await soon();
  expect([video.played, l.row, l.listed, l.queue.repeat, toCome(l)]).toEqual([before, 1, true, "off", [30]]);
  plays();
  await soon();
  expect([l.row, toCome(l)]).toEqual([30, [50, 51, 52, 53, 54]]);
});

it("a like or a skip during a radio brings other songs, and nothing new leaves them alone", async () => {
  const l = open(false);
  l.steer([1], []); // no radio is on
  l.tune(RADIO, 1, [9]);
  await soon();
  const { queue } = l;
  l.steer([], []);
  expect(l.queue).toBe(queue);
  l.playNext(20);
  const picks = after;
  after = async () => [60, 61].map(pick);
  l.steer([5], [6]);
  l.remove(l.queue.at + 1); // the visitor's own: then ours come at once
  await soon();
  expect([toCome(l), l.radio?.liked, l.radio?.skipped, l.radio?.gone]).toEqual([[60, 61], [5], [6], [9, 20]]);
  after = picks;
});

it("songs that the visitor took out do not come back in a radio, whether that was before it or during it", async () => {
  const l = open(false);
  const out = async (row: number, how: () => void) => { l.playNext(row); how(); await soon(); };
  const remove = () => l.remove(l.queue.at + 1);
  await out(20, remove);
  l.tune(RADIO, 1, [9]);
  await out(21, remove);
  await out(22, () => l.clear());
  expect(l.radio?.gone).toEqual([9, 20, 21, 22]);
});

it("a radio from the song that is on is a newer wish than a Next that is still on its way", async () => {
  const l = open(false);
  let come = (_: Pick[]) => {};
  const picks = after;
  after = () => new Promise((done) => { come = done; });
  l.next();
  after = picks;
  l.tune(RADIO, 1, []);
  come([pick(40)]);
  await soon();
  expect([l.row, toCome(l)]).toEqual([1, [50, 51, 52, 53, 54]]);
});
