// Covers, clips and badges in the whole app, and the switch that turns them off. Tests 24 to 26, 28 and 29 of HANDOVER-APP.md.
// phone.end() checks after every story: Apple was asked from song pages only, and nothing of it was kept.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { CLIPS, SONG, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";
import { badge, clip } from "./web.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

const ON = JSON.stringify({ clips: { android: true, ios: true }, oldest: { android: 1, ios: 1 } });
const OFF = JSON.stringify({ clips: { android: false, ios: false }, oldest: { android: 1, ios: 1 } });
const HOUR = 3_600_000;
const TUM = 1073359419;
const all = (name: RegExp | string) => phone.names().filter((other) => (typeof name === "string" ? other === name : name.test(other)));
const count = (text: string) => phone.screen().filter((other) => other === text).length;

it("clips play one at a time, only after a tap, and stop when nobody looks any more", async () => {
  phone.web.site.app = ON;
  await phone.start();
  await phone.welcome({ app: "Apple Music" });
  expect(phone.web.asked()).toEqual([]);
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.see(CLIPS.courtesy);

  // One call for the song and its five cards. Cover, clip, badge and Apple's words always stand together
  const asked = phone.web.asked();
  expect(asked).toHaveLength(1);
  const [ids = []] = asked;
  expect(ids).toHaveLength(6);
  expect(ids[0]).toBe(TUM);
  expect([all(/^Hear a clip of /).length, all(CLIPS.badge).length, count(CLIPS.courtesy)]).toEqual([6, 6, 6]);
  expect(phone.covers()).toHaveLength(6);
  expect(phone.speaker.loaded).toEqual([]);

  const [first = ""] = phone.cards();
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(300);
  expect(phone.speaker.now()).toEqual([clip(TUM)]);
  await phone.tap(`Hear a clip of ${first}`);
  await phone.pass(300);
  expect(phone.speaker.now()).toEqual([clip(ids[1]!)]);
  expect(phone.has("Hear a clip of Tum Hi Ho")).toBe(true);
  await phone.tap(`Stop the clip of ${first}`);
  expect(phone.speaker.now()).toEqual([]);

  // After its end nothing begins
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(29_000);
  expect(phone.speaker.now()).toEqual([clip(TUM)]);
  await phone.pass(120_000);
  expect(phone.speaker.now()).toEqual([]);
  expect(phone.has("Hear a clip of Tum Hi Ho")).toBe(true);

  // The app leaves the screen: silence, also after it has come back
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(1000);
  await phone.leave();
  expect(phone.speaker.now()).toEqual([]);
  await phone.comeBack();
  await phone.pass(1000);
  expect(phone.speaker.now()).toEqual([]);

  // Another page, and back again
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(1000);
  await phone.tap(new RegExp(`^${first}, `), 0);
  await phone.pass(1000);
  expect(phone.speaker.now()).toEqual([]);
  await phone.back();
  await phone.pass(1000);
  expect(phone.speaker.now()).toEqual([]);

  // Both ways to Apple Music lead to the song itself
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(1000);
  await phone.tap("Open the full song: Tum Hi Ho");
  expect(phone.speaker.now()).toEqual([]);
  await phone.tap(CLIPS.badge, 0);
  expect(phone.opened).toEqual([badge(TUM), badge(TUM)]);

  // Home, lists and the library show nothing of Apple's
  for (const tab of [WORDS.home, WORDS.library]) {
    await phone.tap(tab);
    expect([count(CLIPS.courtesy), all(CLIPS.badge).length, phone.covers().length]).toEqual([0, 0, 0]);
  }
});

it("clips are off until the website says yes, and off again an hour later", async () => {
  await phone.start();
  await phone.welcome({ app: "Apple Music" });
  const nothing = () => {
    expect([all(/^Hear a clip/).length, all(CLIPS.badge).length, count(CLIPS.courtesy)]).toEqual([0, 0, 0]);
    expect(phone.covers()).toEqual([]);
  };
  // No /app.json, a no, and one that is broken
  for (const app of [OFF, JSON.stringify({ clips: { ios: "true", android: 1 } }), "{}", "<!doctype html>", null]) {
    phone.web.site.app = app;
    await phone.stop();
    await phone.start();
    await phone.find("tumhi ho", "Tum Hi Ho");
    await phone.pass(500);
    nothing();
  }
  await phone.tap("Open the full song: Tum Hi Ho");
  expect(phone.opened[0]).toMatch(/^https:\/\/music\.apple\.com\/in\/search\?term=Tum%20Hi%20Ho/);
  expect(phone.web.asked()).toEqual([]);

  // A yes. It counts from the next song page on
  phone.web.site.app = ON;
  await phone.tap(new RegExp(`^${phone.cards()[0]}, `), 0);
  await phone.see(CLIPS.courtesy);
  expect(phone.web.asked()).toHaveLength(1);
  await phone.tap(/^Hear a clip of /, 0);
  await phone.pass(1000);
  expect(phone.speaker.now()).toHaveLength(1);

  // An hour later the same page has nothing more of Apple's, although nobody touched it. Meanwhile the website says no
  phone.web.site.app = OFF;
  await phone.pass(HOUR);
  nothing();
  await phone.back();
  await phone.tap(SONG.fiveMore);
  await phone.dealt();
  await phone.pass(1000);
  nothing();
  expect(phone.web.asked()).toHaveLength(1);

  // The same while the app lies in a pocket, where its timers stand still, and without a connection
  phone.web.site.app = ON;
  phone.wait(HOUR); // the no counts as long as a yes
  await phone.find("kesariya", "Kesariya");
  await phone.see(CLIPS.courtesy);
  const before = phone.web.asked().length;
  await phone.leave();
  phone.wait(2 * HOUR);
  phone.web.online = false;
  await phone.comeBack();
  nothing();
  await phone.tap(SONG.fiveMore);
  await phone.dealt(8000);
  nothing();
  expect(phone.web.asked()).toHaveLength(before);
});

it("a song page that stays open has its clips again after an hour, and after a long time in a pocket, if the website still says yes", async () => {
  phone.web.site.app = ON;
  await phone.start();
  await phone.welcome({ app: "Apple Music" });
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.see(CLIPS.courtesy);
  const asked = () => phone.web.paths().filter((path) => path === "/app.json").length;
  const all6 = () => expect([all(/^Hear a clip of /).length, all(CLIPS.badge).length, count(CLIPS.courtesy), phone.covers().length]).toEqual([6, 6, 6, 6]);
  const nothing = () => expect([all(/^Hear a clip/).length, all(CLIPS.badge).length, count(CLIPS.courtesy), phone.covers().length]).toEqual([0, 0, 0, 0]);
  expect(asked()).toBe(1);

  // Two hours in a pocket, and nobody asks from there
  await phone.leave();
  phone.wait(2 * HOUR);
  expect(asked()).toBe(1);
  await phone.comeBack();
  await phone.pass(1000);
  all6();
  expect(asked()).toBe(2);
  // Only a moment away: the last answer still counts
  await phone.leave();
  await phone.comeBack();
  expect(asked()).toBe(2);

  // The hour ends while the page is open
  await phone.pass(HOUR);
  await phone.pass(1000);
  all6();
  expect(asked()).toBe(3);

  // Without a connection there is nothing, and the open page asks only once
  phone.web.online = false;
  await phone.leave();
  phone.wait(2 * HOUR);
  await phone.comeBack();
  await phone.pass(20 * 60_000);
  nothing();
  expect(asked()).toBe(4);

  // Home asks nothing when the app comes back
  phone.web.online = true;
  await phone.tap(WORDS.home);
  await phone.leave();
  await phone.comeBack();
  await phone.pass(1000);
  expect(asked()).toBe(4);
});

it("Apple is asked seldom, and left alone when it does not answer", async () => {
  phone.web.site.app = ON;
  await phone.start();
  await phone.welcome();
  await phone.find("tumhi ho", "Tum Hi Ho");
  // From song to song, as fast as fingers go
  for (let i = 0; i < 18; i++) {
    const cards = phone.cards();
    await phone.tap(new RegExp(`^${cards[0]!.replace(/[^\w ]/g, ".")}, `), 0);
    await phone.until(() => phone.cards().length === 5 && phone.cards().join() !== cards.join(), "no other song");
  }
  await phone.pass(120_000);
  const times = phone.apple().map(({ at }) => at);
  for (const time of times) expect(times.filter((other) => other >= time && other < time + 60_000).length).toBeLessThanOrEqual(15);

  phone.web.apple.state = "busy";
  await phone.find("kesariya", "Kesariya");
  await phone.pass(1000);
  const after = phone.apple().length;
  await phone.find("naatu naatu", "Naatu Naatu");
  await phone.pass(1000);
  expect(phone.apple()).toHaveLength(after);
  expect(count(CLIPS.courtesy)).toBe(0);
  expect(phone.screen().filter((text) => /wrong|error|connect|try again/i.test(text))).toEqual([]);
});
