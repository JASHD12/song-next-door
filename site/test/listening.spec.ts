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
  listening.show({} as HTMLElement);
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
  l.show({} as HTMLElement);
  own.forget();
  expect([l.open, l.asks, kept]).toEqual([true, false, null]);
  l.play(2);
  expect(l.asks).toBe(false);
  l.close();
  l.play(1);
  expect(l.asks).toBe(true);
});
