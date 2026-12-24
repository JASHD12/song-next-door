// The sleep timer: how it counts, what it does to the queue, and that its pause lasts.
import { expect, it, vi } from "vitest";
import { Timer } from "../src/timer.ts";
import { look, open, pick, soon, yt } from "./tube.ts";

const MINUTE = 60_000;
const minutes = (n: number) => vi.advanceTimersByTimeAsync(n * MINUTE);
/** The phone sleeps: its clock goes on, and the browser's own timers stand still */
const asleepFor = (n: number) => vi.setSystemTime(Date.now() + n * MINUTE);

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
  expect([l.news, yt.tube.state]).toEqual(["playing", 1]);
  yt.tube.at = 100;
  await minutes(1);
  expect([l.news, yt.tube.state, l.timer.until, l.row]).toEqual(["asleep", 2, null, 1]);
  await minutes(600);
  expect([l.news, yt.tube.asked]).toEqual(["asleep", ["v1", "pause"]]);
  l.wake();
  expect([l.news, yt.tube.asked.at(-1), yt.tube.at, l.row]).toEqual(["playing", "play", 100, 1]);
  yt.tube.say(0);
  await soon();
  expect([l.row, yt.heard]).toEqual([50, [1]]); // and the evening is as before
});

it("at the end of this song: the next one waits for Go on, whatever is on repeat", async () => {
  const l = await open();
  l.timer.set("song");
  await minutes(4);
  yt.tube.say(0);
  await minutes(60);
  expect([l.news, l.row, yt.heard, l.timer.until, yt.tube.asked]).toEqual(["asleep", 1, [1], null, ["v1", "pause"]]);
  l.wake();
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 50]);

  // "This song" is the one that plays: after Next it is that one.
  l.timer.set("song");
  l.next();
  await soon();
  expect([l.row, l.timer.until, l.news]).toEqual([51, "song", "playing"]);
  l.repeat("one");
  yt.tube.say(0);
  await minutes(60);
  expect([l.news, l.row]).toEqual(["asleep", 51]);
  l.wake();
  await soon();
  expect([l.news, l.row, yt.tube.asked.at(-1)]).toEqual(["playing", 51, "play"]); // the same one again, because that is on repeat
});

it("without songs of ours to follow, Go on still brings one, as Next does", async () => {
  const l = await open(false);
  l.timer.set("song");
  yt.tube.say(0);
  await minutes(1);
  expect(l.news).toBe("asleep");
  l.wake();
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 50]);
});

it("a phone that slept over the end: the song that is on hold stays so, and the next one does not begin", async () => {
  const l = await open();
  await soon();
  // The song ends while nobody looks at the page. The next one waits for the visitor, who comes back in the morning.
  l.timer.set(30);
  await minutes(10);
  look(true);
  yt.tube.say(0);
  await minutes(1);
  expect([l.waits, l.row]).toEqual([true, 1]);
  asleepFor(480);
  look(false);
  await minutes(5);
  expect([l.news, l.row, l.waits, yt.tube.asked]).toEqual(["asleep", 1, false, ["v1", "pause"]]);

  // The browser of a phone pauses a song together with its page, and goes on by itself when the page is back.
  l.wake();
  await soon();
  l.timer.set(30);
  look(true);
  yt.tube.say(2);
  asleepFor(480);
  look(false);
  expect(l.news).toBe("asleep");
  await vi.advanceTimersByTimeAsync(500);
  yt.tube.say(1);
  expect([l.news, yt.tube.state]).toEqual(["asleep", 2]);
  // Later it is the visitor who taps the player's own button.
  await vi.advanceTimersByTimeAsync(5000);
  yt.tube.say(1);
  expect([l.news, yt.tube.state]).toEqual(["playing", 1]);
});

it("coming back before the end changes nothing, except that the minutes are right", async () => {
  const l = await open();
  l.timer.set(30);
  look(true);
  asleepFor(12);
  look(false);
  expect([l.news, l.timer.left, yt.tube.asked]).toEqual(["playing", 18, ["v1"]]);
});

it("a video that is still on its way when the time is up does not begin, also after a long advert", async () => {
  const l = await open();
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 10);
  yt.slow = true;
  yt.tube.say(0);
  await vi.advanceTimersByTimeAsync(10);
  expect([l.news, l.row, yt.tube.state]).toEqual(["asleep", 50, -1]);
  await minutes(3); // adverts: YouTube's own, so we leave them alone
  expect(yt.tube.asked).toEqual(["v1", "v50", "pause"]);
  yt.tube.say(3);
  yt.tube.say(1);
  expect([l.news, yt.tube.state, yt.tube.asked.slice(3)]).toEqual(["asleep", 2, ["pause"]]);
  l.wake();
  expect([l.news, yt.tube.state]).toEqual(["playing", 1]);
});

it("picks that come after the end of the timer are lined up, but not played", async () => {
  const l = await open();
  let come = (_: ReturnType<typeof pick>[]) => {};
  yt.after = () => new Promise((done) => { come = done; });
  while (l.queue.songs.length > 1) l.remove(1);
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 10);
  yt.tube.say(0); // nothing is lined up, so the next song has to be found first
  await minutes(1);
  expect([l.news, l.row, l.looking]).toEqual(["asleep", 1, true]);
  come([pick(77)]);
  await minutes(1);
  expect([l.news, l.row, l.queue.songs.length]).toEqual(["asleep", 1, 2]);
  l.wake();
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 77]);
});

it("a song that cannot play: the timer still ends the evening, and 'this song' is not followed by another one", async () => {
  const l = await open();
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * MINUTE - 1000);
  yt.tube.fail();
  expect(l.news).toBe("passing"); // the next one would come in four seconds
  await minutes(10);
  expect([l.news, l.row]).toEqual(["asleep", 1]);
  // Go on: once more, because nobody has yt.heard it.
  l.wake();
  await soon();
  expect([l.news, l.row, yt.tube.asked.at(-1)]).toEqual(["playing", 1, "v1"]);
  l.timer.set("song");
  yt.tube.fail();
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
  yt.tube.fail();
  yt.tube.block();
  await minutes(1);
  expect(l.news).toBe("asleep");
  l.next();
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 50]);
  await again();
  l.back();
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 1]);
  await again();
  l.play(9);
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 9]);
  await again();
  l.toggle();
  expect([l.news, l.row, yt.tube.asked.at(-1)]).toEqual(["playing", 9, "play"]);
  await vi.advanceTimersByTimeAsync(5000);
  l.toggle();
  expect([l.news, yt.tube.state]).toEqual(["playing", 2]);
});

it("goes with the dock", async () => {
  const l = await open();
  l.timer.set(15);
  l.close();
  expect([l.timer.until, l.timer.left]).toEqual([null, null]);
  await minutes(60);
  expect([l.news, l.open]).toEqual(["", false]);
});
