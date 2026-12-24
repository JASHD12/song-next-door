// The queue and YouTube's player together: words that come too late, a page that nobody looks at, and going on after a stop.
import { expect, it, vi } from "vitest";
import { look, open, pick, shut, soon, start, toCome, yt } from "./tube.ts";

const after = (seconds: number) => vi.advanceTimersByTimeAsync(1000 * seconds);
/** From now on our picks come when the test says so. Returns the way to say it, once for each question so far. */
function slowPicks() {
  const answers: ((rows: number[]) => void)[] = [];
  yt.after = () => new Promise((done) => answers.push((rows) => done(rows.map(pick))));
  return answers;
}
/** Song 1 plays, and nothing is lined up after it. */
async function alone(keep = true) {
  const l = await open(keep);
  const answers = slowPicks();
  while (toCome(l).length) l.remove(1);
  answers.length = 0;
  return { l, answers };
}
const begun = () => yt.tube.asked.filter((what) => what !== "play" && what !== "pause");

it("the next song is still being found when the visitor leaves the page: it begins when they are back", async () => {
  for (const asked of [false, true]) {
    const { l, answers } = await alone(!asked);
    if (asked) l.next();
    else yt.tube.say(0);
    look(true);
    answers.at(-1)?.([60]);
    await after(60);
    expect([l.row, begun()]).toEqual([1, ["v1"]]);
    look(false);
    await soon();
    expect([l.row, l.news, begun()]).toEqual([60, "playing", ["v1", "v60"]]);
    look(true);
    look(false);
    await soon();
    expect(l.row).toBe(60);
  }
});

it("the visitor leaves the page before YouTube's script has come: no player before they are back", async () => {
  yt.late = true;
  const l = await open();
  look(true);
  yt.come();
  await after(60);
  expect([yt.tubes, l.news]).toEqual([0, ""]);
  look(false);
  await soon();
  expect([yt.tubes, l.news, begun()]).toEqual([1, "playing", ["v1"]]);

  // Back to a dock that is closed by then, or whose timer has ended: nothing begins.
  for (const end of [() => shut(l), () => l.timer.set(15)]) {
    yt.late = true;
    shut(l);
    const other = await open();
    look(true);
    yt.come();
    if (other.open) end();
    shut(other);
    await after(1);
    look(false);
    await soon();
    expect(yt.tubes).toBe(1);
  }
});

it("the visitor leaves the page while the video is on its way, perhaps behind an advert: it stands still until they are back", async () => {
  yt.slow = true;
  const l = await open();
  look(true);
  yt.tube.say(1);
  expect([l.news, yt.tube.state]).toEqual(["", 2]);
  look(false);
  await soon();
  expect([l.news, yt.tube.state, begun()]).toEqual(["playing", 1, ["v1"]]);
  // A song that plays already goes on, and a pause of the visitor's own stays one.
  look(true);
  yt.tube.say(3);
  yt.tube.say(1);
  expect(yt.tube.state).toBe(1);
  yt.tube.say(2);
  look(false);
  await soon();
  expect(yt.tube.state).toBe(2);
  // The timer has ended in the meantime: then it does not go on.
  l.next();
  await soon();
  l.timer.set(15);
  look(true);
  yt.tube.say(1);
  vi.setSystemTime(Date.now() + 3_600_000);
  look(false);
  await after(1);
  expect([l.news, yt.tube.state]).toEqual(["asleep", 2]);
});

it("an answer for a dock that was closed says nothing about the next one, even with the same song", async () => {
  const { l, answers } = await alone();
  yt.tube.say(0);
  shut(l);
  start(l, 1);
  await soon();
  answers.shift()?.([]);
  await soon();
  expect([l.row, l.news]).toEqual([1, "playing"]);
});

it("two quick taps on Next, and a change of the queue while the next song is being found: it still comes, and once", async () => {
  const { l, answers } = await alone();
  l.next();
  l.next();
  answers.shift()?.([60]);
  await soon();
  expect([l.news, l.row]).toEqual(["playing", 1]); // not "That was the last song."
  answers.shift()?.([61, 62]);
  await soon();
  expect([l.row, begun(), toCome(l)]).toEqual([61, ["v1", "v61"], [62]]);

  const other = await alone(false);
  other.l.next();
  other.l.repeat("all");
  other.l.repeat("one");
  other.l.repeat("off");
  other.answers.shift()?.([60]);
  await soon();
  other.answers.shift()?.([61]);
  await soon();
  expect([other.l.news, other.l.row]).toEqual(["playing", 61]);

  // This song once more is the newest wish: then the one that was being found does not take its place.
  const third = await alone();
  third.l.next();
  third.l.play(1);
  third.answers.shift()?.([60]);
  await soon();
  expect([third.l.row, toCome(third.l)]).toEqual([1, [60]]);
});

it("a song that the visitor skips on its card goes out of our picks, but not out of their own songs", async () => {
  const l = await open();
  l.add(70);
  expect(toCome(l)).toEqual([70, 50, 51, 52, 53, 54]);
  l.drop(50);
  l.drop(70);
  l.drop(1);
  l.drop(99);
  expect(toCome(l)).toEqual([70, 51, 52, 53, 54]);
  yt.tube.say(0);
  yt.tube.say(0);
  expect([l.row, begun()]).toEqual([51, ["v1", "v70", "v51"]]);
});

it("songs that the visitor takes out do not come back by themselves while the dock is open", async () => {
  const l = await open();
  for (let i = 0; i < 5; i++) l.remove(1);
  await soon();
  expect(toCome(l)).toEqual([55, 56, 57, 58, 59]);
  l.add(50); // the visitor's own wish counts
  expect(toCome(l)[0]).toBe(50);
  l.clear();
  while (toCome(l).length) l.remove(1);
  await soon();
  expect(toCome(l)).toEqual([60, 61, 62, 63, 64]);
  shut(l);
  start(l, 2);
  await soon();
  expect(toCome(l)).toEqual([50, 51, 52, 53, 54]);
});

it("a song that is put into the queue after the music has stopped begins at once", async () => {
  const over = await open(false);
  yt.tube.say(0);
  await soon();
  expect(over.news).toBe("over");
  over.playNext(5);
  expect([over.row, over.news, toCome(over)]).toEqual([5, "playing", []]);
  yt.tube.say(0);
  await soon();
  over.repeat("all");
  over.add(6);
  expect([over.row, over.news]).toEqual([6, "playing"]);

  // Three failures in a row
  const l = await open();
  yt.slow = true;
  for (let i = 0; i < 3; i++) {
    yt.tube.fail();
    await after(5);
  }
  yt.slow = false;
  expect([l.news, l.row]).toEqual(["stopped", 51]);
  l.add(7);
  expect([l.row, l.news]).toEqual([7, "playing"]);

  // One failure, and nothing would have followed
  const last = await open(false);
  yt.tube.fail();
  expect(last.news).toBe("failed");
  last.playNext(8);
  expect([last.row, last.news]).toEqual([8, "playing"]);
  yt.tube.fail();
  last.keep(true);
  await soon();
  expect([last.row, last.news]).toEqual([50, "playing"]);

  // While a song plays, or after the sleep timer, nothing begins before its turn.
  last.playNext(9);
  expect(last.row).toBe(50);
  last.timer.set("song");
  yt.tube.say(0);
  last.playNext(10);
  expect([last.row, last.news]).toEqual([50, "asleep"]);
});

it("after a failure: Back stays with the song, and a late error does not take away the song that plays", async () => {
  const l = await open();
  yt.tube.fail();
  expect(l.news).toBe("passing");
  l.back();
  expect([l.row, l.news, begun()]).toEqual([1, "playing", ["v1", "v1"]]);
  await after(60);
  expect(l.row).toBe(1);

  yt.slow = true;
  l.next();
  yt.tube.fail(); // the last word of the video before
  yt.tube.say(1);
  await after(60);
  expect([l.row, l.news]).toEqual([50, "playing"]);
});

it("Try again works after YouTube's script has come only half", async () => {
  yt.late = true;
  const l = await open();
  await after(20);
  expect(l.news).toBe("away");
  yt.late = false;
  l.show({ append: () => {}, replaceChildren: () => {} } as unknown as HTMLElement);
  await soon();
  expect([l.news, yt.tubes, begun()]).toEqual(["playing", 1, ["v1"]]);
});
