// Full songs by artists: the queue, the lock screen, a restart, the sleep timer, trouble with the web, clips. Tests 35 to 41 and 46 of HANDOVER-APP.md.
// The songs are made up, and the sound is a pretend one that keeps to the habits of Android: see sound.ts.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { LIBRARY, PANELS, PLAYER, PLAYLIST, SEARCH, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";
import { SONGS } from "./web.ts";

jest.setTimeout(120_000);
const MINUTE = 60_000;
const song = (n: number, title: string, artist: string, seconds: number) => ({
  id: `song00000${n}`, title, artists: [artist], language: "hi", year: 2026, seconds, explicit: false, high: `high-${n}.m4a`, low: `low-${n}.m4a`, cover: "", proof: `P000${n}`,
});
const ALL = [song(1, "Morning Rain", "Meera Rao", 180), song(2, "Paper Boats", "Kabir Sen", 200), song(3, "Lanterns", "Meera Rao", 150), song(4, "Long Way Home", "Farida Khan", 240)];
const high = (n: number) => `${SONGS}/high-${n}.m4a`;

let phone: Phone;
beforeEach(async () => {
  phone = new Phone({ player: true });
  phone.web.shop.catalogue = { format: 1, made: "2027-01-01", songs: ALL };
});
afterEach(async () => { await phone.end(); });

/** What waits, from top to bottom */
const queue = () => phone.names().flatMap((name) => /^Remove (.+) from the queue$/.exec(name)?.[1] ?? []);
const begins = async (n: number) => {
  await phone.until(() => phone.speaker.now().join() === high(n), `song ${n} does not play, but ${phone.speaker.now().join() || "nothing"}`);
};
const openPlayer = () => phone.tap(/^Open the player: /);

it("songs follow each other, on the phone's lock screen and in the listener's own order", async () => {
  await phone.start();
  await phone.welcome();
  await phone.see(PLAYER.shelf);
  expect(phone.has(/^Open the player/)).toBe(false);
  expect(phone.speaker.loaded).toEqual([]);

  await phone.tap("Play Morning Rain by Meera Rao");
  await begins(1);
  expect(phone.speaker.lock?.names).toMatchObject({ title: "Morning Rain", artist: "Meera Rao" });
  expect(phone.speaker.mode).toMatchObject({ shouldPlayInBackground: true });

  // In a pocket, where the app's own timers stand still, the next song comes all the same
  await phone.leave();
  await phone.pass(3 * MINUTE + 1000);
  await begins(2);
  expect(phone.speaker.lock?.names).toMatchObject({ title: "Paper Boats", artist: "Kabir Sen" });
  await phone.comeBack();
  expect(phone.has("Open the player: Paper Boats by Kabir Sen")).toBe(true);

  await openPlayer();
  await phone.see(PLAYER.now);
  expect(queue()).toEqual(["Lanterns", "Long Way Home"]);
  await phone.tap(PLAYER.up("Long Way Home"));
  expect(queue()).toEqual(["Long Way Home", "Lanterns"]);
  await phone.tap(PLAYER.next);
  await begins(4);
  expect(queue()).toEqual(["Lanterns"]);
  await phone.tap(PLAYER.previous); // right at the beginning: to the song before
  await begins(2);
  await phone.pass(10_000);
  await phone.tap(PLAYER.previous); // later: to its own beginning
  await phone.pass(1000);
  await begins(2);

  // Mixed and back in order. The song that plays goes on, without a gap
  const loads = phone.speaker.loaded.length;
  await phone.tap(PLAYER.shuffle);
  expect(phone.is(PLAYER.shuffle, "selected")).toBe(true);
  expect(queue().length).toBeGreaterThan(0);
  await phone.tap(PLAYER.shuffle);
  expect(queue()).toEqual(["Long Way Home", "Lanterns"]);
  expect(phone.speaker.loaded).toHaveLength(loads);
  await begins(2);

  await phone.tap(PLAYER.repeat.none);
  await phone.tap(PLAYER.repeat.all); // now this song alone
  await phone.pass(200 * 1000);
  await begins(2);
  await phone.tap(PLAYER.repeat.single);

  // "Play next" from the search, and the end of the queue
  await phone.back();
  await phone.look("morning");
  await phone.see(SEARCH.artistSongs);
  await phone.tap("More for Morning Rain");
  await phone.tap(PANELS.playNext);
  await phone.see(PANELS.playsNext);
  await phone.back();
  await openPlayer();
  expect(queue()).toEqual(["Morning Rain", "Long Way Home", "Lanterns"]);
  await phone.pass((200 + 180 + 240 + 150 + 5) * 1000);
  expect(phone.speaker.now()).toEqual([]);
  expect(phone.sees(PLAYER.empty)).toBe(true);
  await phone.back();
  await phone.tab(WORDS.library, "/library");
  await phone.tap(/^History, /);
  await phone.see("Lanterns");
  expect(phone.sees("Paper Boats")).toBe(true);
}, 180_000);

it("after a restart the last song is there, paused, at its old place, and the sleep timer works while the app sleeps", async () => {
  await phone.start();
  await phone.welcome();
  await phone.see(PLAYER.shelf);
  await phone.tap("Play Paper Boats by Kabir Sen");
  await begins(2);
  await phone.pass(65_000);
  await phone.tap(WORDS.pause);
  await phone.pass(500);
  await phone.stop();

  phone.web.online = false; // the catalogue is on the phone
  await phone.start();
  await phone.see("Paper Boats");
  await phone.pass(3000);
  expect(phone.speaker.loaded).toEqual([]);
  await openPlayer();
  await phone.see(/^1:0[45]$/);
  expect(queue()).toEqual(["Lanterns", "Long Way Home"]);
  phone.web.online = true;
  await phone.tap(WORDS.play);
  await begins(2);
  await phone.pass(1000);
  await phone.see(/^1:0[5-8]$/);

  // Fifteen minutes, most of them with the screen off
  await phone.tap(PLAYER.repeat.none);
  await phone.tap(PLAYER.sleep);
  await phone.tap(PLAYER.minutes(15));
  await phone.see(PLAYER.leftShort(15));
  await phone.leave();
  await phone.pass(14 * MINUTE);
  expect(phone.speaker.now()).toHaveLength(1);
  await phone.pass(1.2 * MINUTE);
  expect(phone.speaker.now()).toEqual([]);
  await phone.comeBack();
  await phone.pass(MINUTE);
  expect(phone.speaker.now()).toEqual([]);

  // At the end of this song
  await phone.tap(WORDS.play);
  await phone.tap(PLAYER.sleep);
  await phone.tap(PLAYER.end);
  await phone.leave();
  await phone.pass(5 * MINUTE);
  expect(phone.speaker.now()).toEqual([]);
  await phone.comeBack();
  expect(phone.sees(PLAYER.sleep)).toBe(true);
}, 180_000);

it("no connection, a file that is gone, a clip, and a song that its artist has taken back", async () => {
  phone.web.site.app = JSON.stringify({ clips: { android: true, ios: true }, oldest: { android: 1, ios: 1 } });
  await phone.start();
  await phone.welcome();
  await phone.see(PLAYER.shelf);
  phone.web.online = false;
  await phone.tap("Play Morning Rain by Meera Rao");
  await phone.see(PLAYER.failed);
  expect(phone.speaker.now()).toEqual([]);
  phone.web.online = true;
  await phone.tap(WORDS.tryAgain);
  await begins(1);
  await phone.notSee(PLAYER.failed);

  // One that is gone is passed over
  phone.web.shop.missing.add("high-2.m4a");
  await phone.tap(PLAYER.next);
  await begins(3);

  // A clip pauses the song for good
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(1000);
  expect(phone.speaker.now()).toHaveLength(1);
  expect(phone.speaker.now()[0]).toContain("itunes.apple.com");
  await phone.pass(MINUTE);
  expect(phone.speaker.now()).toEqual([]);
  // And a song ends the clip
  await phone.tap("Hear a clip of Tum Hi Ho");
  await phone.pass(1000);
  await phone.tap(WORDS.play);
  await begins(3);
  expect(phone.has("Hear a clip of Tum Hi Ho")).toBe(true);

  // A playlist with both kinds plays only what may play here
  await phone.tap("Add to playlist: Tum Hi Ho");
  await phone.type(PANELS.nameOfNew, "Mixed");
  await phone.tap(PANELS.make);
  await phone.see("1 song");
  await phone.back();
  await phone.look("kabir sen");
  await phone.tap("More for Paper Boats");
  await phone.tap("Add to playlist: Paper Boats");
  await phone.tap(/^Mixed/);
  await phone.see("2 songs");
  await phone.back();
  await phone.look("farida");
  await phone.tap("More for Long Way Home");
  await phone.tap("Add to playlist: Long Way Home");
  await phone.tap(/^Mixed/);
  await phone.see("3 songs");
  await phone.back();
  phone.web.shop.missing.clear();
  await phone.tab(WORDS.library, "/library");
  await phone.tap("Mixed, 3 songs");
  await phone.see(PLAYLIST.edit);
  await phone.tap(WORDS.play, 0);
  await begins(2);
  await openPlayer();
  expect(queue()).toEqual(["Long Way Home"]);

  // Taken back: nothing plays any more, and the library still names it
  await phone.stop();
  phone.web.shop.catalogue = { format: 1, made: "2027-01-02", songs: ALL.filter(({ title }) => title !== "Paper Boats") };
  await phone.start();
  await phone.see(PLAYER.shelf);
  await phone.pass(1000);
  expect(phone.sees("Paper Boats")).toBe(false);
  await phone.tab(WORDS.library, "/library");
  await phone.tap("Mixed, 3 songs");
  await phone.see(LIBRARY.gone);
  expect(phone.sees("Paper Boats")).toBe(true);
  await phone.tap(WORDS.play, 0);
  await begins(4);

  // So is the last one
  await phone.stop();
  phone.web.shop.catalogue = { format: 1, made: "2027-01-03", songs: [] };
  await phone.start();
  await phone.pass(1000);
  await phone.tab(WORDS.library, "/library");
  await phone.tap("Mixed, 3 songs");
  await phone.see("Long Way Home");
  expect(phone.screen().filter((text) => text === LIBRARY.gone)).toHaveLength(2);
}, 180_000);

it("while the player is off, artist songs in the library do not play and nobody asks for the catalogue", async () => {
  await phone.start();
  await phone.welcome();
  await phone.see(PLAYER.shelf);
  await phone.look("lanterns");
  await phone.tap("More for Lanterns");
  await phone.tap("Like Lanterns");
  await phone.back();
  await phone.tab(WORDS.library, "/library");
  await phone.tap(WORDS.settings);
  await phone.tap("Save my library");
  await phone.until(() => phone.sent.length === 1, "no file");
  const [file] = phone.sent;
  await phone.end();

  phone = new Phone();
  phone.web.shop.catalogue = { format: 1, made: "2027-01-01", songs: ALL };
  await phone.start();
  await phone.welcome();
  await phone.tab(WORDS.library, "/library");
  await phone.tap(WORDS.settings);
  phone.picks = file!;
  await phone.tap("Restore");
  await phone.see("Added 1 liked song.");
  await phone.back();
  const silent = () => expect([...phone.screen(), ...phone.names()].filter((text) => /^(play|pause|shuffle)\b|play next|queue|player|by artists/i.test(text) && text !== PLAYLIST.all)).toEqual([]);
  await phone.tap(/^Liked songs, /);
  await phone.see(LIBRARY.gone);
  silent();
  await phone.tap("More for Lanterns");
  silent();
  await phone.back();
  await phone.tap(/^Lanterns, /);
  await phone.see(PLAYER.gone);
  silent();
  await phone.tap(WORDS.home);
  silent();
  await phone.look("lanterns");
  await phone.pass(500);
  silent();
  expect(phone.speaker.loaded).toEqual([]);
  expect(phone.web.calls.filter(({ address }) => address.origin === SONGS)).toEqual([]);
});
