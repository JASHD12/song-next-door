// The sleep timer: how it counts, what it does to the queue, and that its pause lasts.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Listening } from "../src/listening.ts";
import { Own } from "../src/mine.ts";
import type { Pick } from "../src/rank.ts";
import { Timer } from "../src/timer.ts";

const MINUTE = 60_000;
const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * MINUTE);
/** The phone sleeps: its clock goes on, and the browser's own timers stand still */
const asleepFor = (n: number) => vi.setSystemTime(Date.now() + n * MINUTE);

/** YouTube's player, as far as we use it. It answers at once, and does nothing that nobody asked for. */
class Tube {
  state = -1;
  at = 0;
  asked: string[] = [];
  constructor(_: unknown, private readonly how: { videoId: string; events: { onReady(): void; onStateChange(e: { data: number }): void; onError(): void; onAutoplayBlocked(): void } }) {
    tube = this;
    queueMicrotask(() => { how.events.onReady(); this.begin(how.videoId); });
  }
  say(data: number) { this.state = data; this.how.events.onStateChange({ data }); }
  fail() { this.how.events.onError(); }
  block() { this.how.events.onAutoplayBlocked(); }
  begin(video: string) {
    this.asked.push(video);
    this.at = 0;
    this.say(-1);
    if (!slow) this.say(1);
  }
  loadVideoById(video: string) { this.begin(video); }
  playVideo() { this.asked.push("play"); this.say(1); }
  pauseVideo() { this.asked.push("pause"); if (this.state === 1 || this.state === 3) this.say(2); }
  seekTo(at: number) { this.at = at; }
  getCurrentTime() { return this.at; }
  getPlayerState() { return this.state; }
  destroy() {}
}
let tube: Tube;
/** Every video stays on its way until the test lets it begin */
let slow: boolean;

const page = { hidden: false, look: () => {} };
const look = (hidden: boolean) => { page.hidden = hidden; page.look(); };
let heard: number[];
let after: (without: number[], most: number) => Promise<Pick[]>;
const picks = async (without: number[], most: number) => Array.from({ length: 50 }, (_, i) => 50 + i).filter((row) => !without.includes(row)).slice(0, most).map((row): Pick => ({ row, reason: 0, because: 0 }));

/** The dock is open, and song 1 plays. keep: our picks go on after it. */
async function open(keep = true) {
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ agreed: 1, keep, small: false }), setItem: () => {} });
  const l = new Listening({ tell: () => {}, after: (_, without, most) => after(without, most), heard: (row) => heard.push(row), passed: () => {} }, new Own(() => {}));
  l.know(Array.from({ length: 100 }, (_, row) => `v${row}`));
  l.play(1);
  l.show({ append: () => {}, replaceChildren: () => {} } as unknown as HTMLElement);
  await vi.advanceTimersByTimeAsync(0);
  return l;
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T22:00:00+05:30") });
  [heard, slow, page.hidden, after] = [[], false, false, picks];
  vi.stubGlobal("window", { YT: undefined });
  vi.stubGlobal("location", { origin: "https://example.org" });
  vi.stubGlobal("document", {
    get hidden() { return page.hidden; }, activeElement: null, body: null, getElementById: () => null,
    addEventListener: (_: string, f: () => void) => { page.look = f; },
    createElement: () => ({}),
    head: { append: () => queueMicrotask(() => { Object.assign(window, { YT: { Player: Tube } }); window.onYouTubeIframeAPIReady?.(); }) },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("counts minutes: one that has begun is still there, and the last one ends the timer once", async () => {
  const [tell, done] = [vi.fn(), vi.fn()];
  const timer = new Timer(tell, done);
  expect([timer.until, timer.left]).toEqual([null, null]);
  timer.set(15);
  expect([timer.until, timer.left, tell.mock.calls.length]).toEqual([15, 15, 1]);
  await vi.advanceTimersByTimeAsync(MINUTE - 1);
  expect([timer.left, tell.mock.calls.length]).toEqual([15, 1]);
  await vi.advanceTimersByTimeAsync(1);
  expect([timer.left, tell.mock.calls.length]).toEqual([14, 2]); // it says so when the number changes, and only then
  await minutes(13);
  expect([timer.left, tell.mock.calls.length, done.mock.calls.length]).toEqual([1, 15, 0]);
  await vi.advanceTimersByTimeAsync(MINUTE - 1);
  expect([timer.left, done.mock.calls.length]).toEqual([1, 0]);
  await vi.advanceTimersByTimeAsync(1);
  expect([timer.until, timer.left, done.mock.calls.length]).toEqual([null, null, 1]);
  await minutes(120);
  expect([done.mock.calls.length, vi.getTimerCount()]).toEqual([1, 0]);
});

it("another choice takes the place of the one before, and off is off", async () => {
  const done = vi.fn();
  const timer = new Timer(() => {}, done);
  timer.set(15);
  await minutes(10);
  timer.set(30);
  await minutes(29);
  expect([timer.left, done.mock.calls.length]).toEqual([1, 0]);
  timer.set("song");
  await minutes(300);
  expect([timer.left, timer.look(), done.mock.calls.length]).toEqual([null, false, 0]);
  timer.set(60);
  timer.set(null);
  await minutes(300);
  expect([timer.over(), done.mock.calls.length, vi.getTimerCount()]).toEqual([false, 0, 0]);
});

it("goes by the clock: time that the phone slept through is not lost, and it notices within a minute", async () => {
  const done = vi.fn();
  const timer = new Timer(() => {}, done);
  timer.set(30);
  await minutes(2);
  asleepFor(20);
  expect([timer.left, timer.look()]).toEqual([8, false]);
  await minutes(1);
  expect(timer.left).toBe(7);
  asleepFor(500);
  expect(done.mock.calls.length).toBe(0); // nobody has looked yet
  await minutes(1);
  expect(done.mock.calls.length).toBe(1);
  timer.set(15);
  asleepFor(500);
  expect([timer.look(), done.mock.calls.length, timer.look()]).toEqual([true, 2, false]);
});

it("in the middle of a song: it pauses, nothing follows, and Go on goes on where it stopped", async () => {
  const l = await open();
  l.timer.set(15);
  await minutes(14);
  expect([l.news, tube.state]).toEqual(["playing", 1]);
  tube.at = 100;
  await minutes(1);
  expect([l.news, tube.state, l.timer.until, l.row]).toEqual(["asleep", 2, null, 1]);
  await minutes(600);
  expect([l.news, tube.asked]).toEqual(["asleep", ["v1", "pause"]]);
  l.wake();
  expect([l.news, tube.asked.at(-1), tube.at, l.row]).toEqual(["playing", "play", 100, 1]);
  tube.say(0);
  await minutes(0);
  expect([l.row, heard]).toEqual([50, [1]]); // and the evening is as before
});

it("at the end of this song: the next one waits for Go on, whatever is on repeat", async () => {
  const l = await open();
  l.timer.set("song");
  await minutes(4);
  tube.say(0);
  await minutes(60);
  expect([l.news, l.row, heard, l.timer.until, tube.asked]).toEqual(["asleep", 1, [1], null, ["v1", "pause"]]);
  l.wake();
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 50]);

  // "This song" is the one that plays: after Next it is that one.
  l.timer.set("song");
  l.next();
  await minutes(0);
  expect([l.row, l.timer.until, l.news]).toEqual([51, "song", "playing"]);
  l.repeat("one");
  tube.say(0);
  await minutes(60);
  expect([l.news, l.row]).toEqual(["asleep", 51]);
  l.wake();
  await minutes(0);
  expect([l.news, l.row, tube.asked.at(-1)]).toEqual(["playing", 51, "play"]); // the same one again, because that is on repeat
});

it("without songs of ours to follow, Go on still brings one, as Next does", async () => {
  const l = await open(false);
  l.timer.set("song");
  tube.say(0);
  await minutes(1);
  expect(l.news).toBe("asleep");
  l.wake();
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 50]);
});

it("a phone that slept over the end: the song that is on hold stays so, and the next one does not begin", async () => {
  const l = await open();
  await minutes(0);
  // The song ends while nobody looks at the page. The next one waits for the visitor, who comes back in the morning.
  l.timer.set(30);
  await minutes(10);
  look(true);
  tube.say(0);
  await minutes(1);
  expect([l.waits, l.row]).toEqual([true, 1]);
  asleepFor(480);
  look(false);
  await minutes(5);
  expect([l.news, l.row, l.waits, tube.asked]).toEqual(["asleep", 1, false, ["v1", "pause"]]);

  // The browser of a phone pauses a song together with its page, and goes on by itself when the page is back.
  l.wake();
  await minutes(0);
  l.timer.set(30);
  look(true);
  tube.say(2);
  asleepFor(480);
  look(false);
  expect(l.news).toBe("asleep");
  await vi.advanceTimersByTimeAsync(500);
  tube.say(1);
  expect([l.news, tube.state]).toEqual(["asleep", 2]);
  // Later it is the visitor who taps the player's own button.
  await vi.advanceTimersByTimeAsync(5000);
  tube.say(1);
  expect([l.news, tube.state]).toEqual(["playing", 1]);
});

it("coming back before the end changes nothing, except that the minutes are right", async () => {
  const l = await open();
  l.timer.set(30);
  look(true);
  asleepFor(12);
  look(false);
  expect([l.news, l.timer.left, tube.asked]).toEqual(["playing", 18, ["v1"]]);
});

it("a video that is still on its way when the time is up does not begin, also after a long advert", async () => {
  const l = await open();
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 10);
  slow = true;
  tube.say(0);
  await vi.advanceTimersByTimeAsync(10);
  expect([l.news, l.row, tube.state]).toEqual(["asleep", 50, -1]);
  await minutes(3); // adverts: YouTube's own, so we leave them alone
  expect(tube.asked).toEqual(["v1", "v50", "pause"]);
  tube.say(3);
  tube.say(1);
  expect([l.news, tube.state, tube.asked.slice(3)]).toEqual(["asleep", 2, ["pause"]]);
  l.wake();
  expect([l.news, tube.state]).toEqual(["playing", 1]);
});

it("picks that come after the end of the timer are lined up, but not played", async () => {
  const l = await open();
  let come = (_: Pick[]) => {};
  after = () => new Promise((done) => { come = done; });
  while (l.queue.songs.length > 1) l.remove(1);
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 10);
  tube.say(0); // nothing is lined up, so the next song has to be found first
  await minutes(1);
  expect([l.news, l.row, l.looking]).toEqual(["asleep", 1, true]);
  come([{ row: 77, reason: 0, because: 0 }]);
  await minutes(1);
  expect([l.news, l.row, l.queue.songs.length]).toEqual(["asleep", 1, 2]);
  l.wake();
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 77]);
});

it("a song that cannot play: the timer still ends the evening, and 'this song' is not followed by another one", async () => {
  const l = await open();
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 1000);
  tube.fail();
  expect(l.news).toBe("passing"); // the next one would come in four seconds
  await minutes(10);
  expect([l.news, l.row]).toEqual(["asleep", 1]);
  // Go on: once more, because nobody has heard it.
  l.wake();
  await minutes(0);
  expect([l.news, l.row, tube.asked.at(-1)]).toEqual(["playing", 1, "v1"]);
  l.timer.set("song");
  tube.fail();
  await minutes(10);
  expect([l.news, l.row, l.timer.until]).toEqual(["failed", 1, "song"]);
});

it("after the end only the visitor goes on: no late word of the player, but Next, Back, another song, and the key for pause", async () => {
  const l = await open();
  const again = async () => {
    l.timer.set(15);
    await minutes(15);
    expect(l.news).toBe("asleep");
  };
  await again();
  tube.fail();
  tube.block();
  await minutes(1);
  expect(l.news).toBe("asleep");
  l.next();
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 50]);
  await again();
  l.back();
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 1]);
  await again();
  l.play(9);
  await minutes(0);
  expect([l.news, l.row]).toEqual(["playing", 9]);
  await again();
  l.toggle();
  expect([l.news, l.row, tube.asked.at(-1)]).toEqual(["playing", 9, "play"]);
  await vi.advanceTimersByTimeAsync(5000);
  l.toggle();
  expect([l.news, tube.state]).toEqual(["playing", 2]);
});

it("goes with the dock", async () => {
  const l = await open();
  l.timer.set(15);
  l.close();
  expect([l.timer.until, l.timer.left]).toEqual([null, null]);
  await minutes(60);
  expect([l.news, l.open]).toEqual(["", false]);
});
