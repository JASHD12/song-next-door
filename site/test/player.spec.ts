// Faults of the player and the queue that came to light only when several things met. Each stands here as it happened.
import { expect, it, vi } from "vitest";
import type { Pick } from "../src/rank.ts";
import { open, pick, soon, toCome, yt } from "./tube.ts";

const RADIO = { name: "Song one", songs: [1], singer: -1, film: -1 };
/** The song ends, and the next one begins. */
const end = async () => { yt.tube.say(0); await soon(); };

/** The browser blocks the start, and the visitor taps the button in the video. */
async function tapped() {
  yt.slow = true;
  const l = await open();
  yt.tube.block();
  expect(l.news).toBe("blocked");
  yt.slow = false;
  yt.tube.say(1);
  yt.tube.at = 100;
  yt.tube.asked = [];
  return l;
}

it("a song that began with a tap on the player goes on where it was, after a pause and after the sleep timer", async () => {
  const l = await tapped();
  l.toggle();
  l.toggle();
  expect([yt.tube.asked, yt.tube.at]).toEqual([["pause", "play"], 100]);
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * 60_000);
  l.wake();
  expect([l.news, yt.tube.asked.at(-1), yt.tube.at]).toEqual(["playing", "play", 100]);
});

it("a song that began with a tap on the player does not go on by itself after the sleep timer", async () => {
  const l = await tapped();
  l.timer.set(15);
  await vi.advanceTimersByTimeAsync(15 * 60_000);
  yt.tube.say(1);
  expect([l.news, yt.tube.state]).toEqual(["asleep", 2]);
});

it("'Repeat: all songs' keeps the songs of a radio in its second round, whatever the visitor likes or skips", async () => {
  const l = await open();
  l.tune(RADIO, 1, []);
  await soon();
  for (let i = 0; i < 5; i++) await end();
  l.repeat("all");
  await end();
  expect([l.row, toCome(l)]).toEqual([1, [50, 51, 52, 53, 54]]);
  l.steer([1], []);
  expect(toCome(l)).toEqual([50, 51, 52, 53, 54]);
  l.next();
  await soon();
  expect(l.row).toBe(50);
});

it("'Repeat: all songs' keeps its second round when 'Keep playing' goes off or the visitor plays another song", async () => {
  const l = await open();
  for (let i = 0; i < 2; i++) await end();
  l.repeat("all");
  await end();
  expect([l.row, toCome(l)]).toEqual([1, [50, 51]]);
  l.keep(false);
  expect(toCome(l)).toEqual([50, 51]);
  l.play(9);
  expect([l.row, toCome(l)]).toEqual([9, [50, 51]]);
  l.repeat("one");
  expect(toCome(l)).toEqual([50, 51]);
});

it("a full song that begins in one tab pauses the one in another", async () => {
  const one = await open();
  const first = yt.tube;
  const two = await open();
  expect([first.state, yt.tube.state]).toEqual([2, 1]);
  one.toggle();
  expect([first.state, yt.tube.state]).toEqual([1, 2]);
  // A closed dock hears nothing any more.
  one.close();
  one.hide();
  first.asked = [];
  two.toggle();
  expect([first.asked, yt.tube.state]).toEqual([[], 1]);
});

it("without 'keep playing', Up next lists no pick of ours after Back: it would not come", async () => {
  const l = await open(false);
  l.next();
  await soon();
  expect(l.row).toBe(50);
  l.back();
  expect([l.row, toCome(l)]).toEqual([1, []]);
  await end();
  expect([l.news, toCome(l)]).toEqual(["over", []]);
});

it("when another tab has turned 'keep playing' off, no pick is left in the list after the last song", async () => {
  const l = await open();
  expect(toCome(l)).toHaveLength(5);
  l.mine.keep = false;
  await end();
  expect([l.news, toCome(l)]).toEqual(["over", []]);
});

it("'Repeat: this song' counts also while the next song is still being found", async () => {
  const picks = yt.after;
  const waiting: ((picks: Pick[]) => void)[] = [];
  yt.after = () => new Promise((done) => { waiting.push(done); });
  const l = await open();
  yt.tube.say(0);
  l.repeat("all");
  l.repeat("one");
  yt.after = picks;
  for (const come of waiting) come([pick(60)]);
  await soon();
  expect([l.news, l.row, toCome(l), yt.tube.asked.at(-1)]).toEqual(["playing", 1, [], "play"]);
});
