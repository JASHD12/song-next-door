// A listener's first evening with the app, and the next one. Tests 7, 14, 19 and 41 of HANDOVER-APP.md, in one piece.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { HOME, LIBRARY, SONG, WELCOME, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";
import { SITE } from "./web.ts";

jest.setTimeout(120_000);
const HOUR = 3_600_000;
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

it("a first evening, and the next one", async () => {
  // Welcome asks its three questions
  await phone.start();
  await phone.welcome({ languages: ["Tamil", "Hindi"], app: "Spotify", send: false });
  await phone.down(HOME.best("Tamil"));
  await phone.down(HOME.best("Hindi"));

  // Search knows the song with a typing error, and Back goes the whole way home
  await phone.find("tumhi ho", "Tum Hi Ho");
  expect(phone.page()).toBe("/song/1073359419?from=search");
  expect(phone.screen()).toEqual(expect.arrayContaining(["Film: Aashiqui 2", "Arijit Singh", "2013", "Hindi", SONG.next, SONG.change]));
  const [first = "", second = "", third = ""] = phone.cards();

  await phone.tap(`Open the full song: Tum Hi Ho`);
  expect(phone.opened).toHaveLength(1);
  expect(phone.opened[0]).toMatch(/^https:\/\/open\.spotify\.com\/search\/.*Tum.*Hi.*Ho/);

  await phone.tap("Like Tum Hi Ho");
  await phone.tap(`Like ${first}`);
  await phone.tap(`Skip ${second}`);
  expect(phone.sees("More like this next.")).toBe(true);
  expect(phone.sees(/^Less of .* next\.$/)).toBe(true);
  expect(phone.is(`Liked ${first}`, "selected")).toBe(true);
  expect(phone.is(`Skipped ${second}`, "disabled")).toBe(true);
  // A vote changes the next five, never those in sight
  expect(phone.cards()).toContain(third);
  const seen = phone.cards();

  await phone.tap(new RegExp(`^${third}, `), 0);
  await phone.until(() => phone.sees(SONG.next) && !phone.cards().includes(first), "the page of the card did not open");
  expect((await phone.dealt()).filter((title) => title === "Tum Hi Ho" || title === second)).toEqual([]);

  expect(await phone.back()).toBe(true);
  expect(phone.cards()).toEqual(seen);
  expect(phone.is(`Liked ${first}`, "selected")).toBe(true);
  expect(await phone.back()).toBe(true);
  expect(phone.page()).toBe("/search");
  expect(phone.sees("tumhi ho")).toBe(true);
  expect(await phone.back()).toBe(true);
  await phone.see(HOME.nextAfter(third));

  await phone.tap(WORDS.library);
  await phone.tap(`${WORDS.likedSongs}, 2 songs`);
  await phone.see("Tum Hi Ho");
  expect(phone.sees(first)).toBe(true);

  // Nobody said yes, so nothing was sent
  expect(phone.web.calls.filter(({ method }) => method !== "GET")).toEqual([]);
  expect([...new Set(phone.web.calls.map(({ address }) => address.origin))]).toEqual([SITE]);

  // The next evening
  await phone.stop();
  phone.wait(20 * HOUR);
  await phone.start();
  await phone.see(HOME.nextAfter(third));
  expect(phone.sees(WELCOME.title.languages)).toBe(false);
  await phone.down(HOME.best("Tamil"));

  await phone.find("tumhi ho", "Tum Hi Ho");
  expect(phone.is("Liked Tum Hi Ho", "selected")).toBe(true);
  // What was skipped stays away, however often the listener asks for five more
  for (let i = 0; i < 6; i++) {
    expect(await phone.dealt()).not.toContain(second);
    const before = phone.cards();
    await phone.tap(SONG.fiveMore);
    await phone.until(() => phone.cards().length === 5 && phone.cards().join() !== before.join(), "no other cards");
  }
  await phone.tap("Open the full song: Tum Hi Ho");
  expect(phone.opened[1]).toBe(phone.opened[0]);

  await phone.tap(WORDS.library);
  await phone.see(LIBRARY.opened);
  await phone.tap(new RegExp(`^${WORDS.history}, `));
  await phone.see(third);
  expect(phone.sees("Tum Hi Ho")).toBe(true);
});

it("while the player is off, nothing in the app speaks of playing, not even with artist songs in the library", async () => {
  phone.web.shop.catalogue = { format: 1, made: "2027-01-01", songs: [] };
  phone.picks = { name: "library.json", text: JSON.stringify({}) };
  await phone.start();
  await phone.welcome();
  const nothing = () => expect([...phone.screen(), ...phone.names()].filter((text) => /\bplay(er|s|ing)?\b|\bpause|queue|artists/i.test(text) && text !== "Playlists" && !/^Often played with/.test(text) && !/, Often played with/.test(text))).toEqual([]);
  nothing();
  await phone.find("tumhi ho", "Tum Hi Ho");
  nothing();
  await phone.back();
  await phone.tap("More for Tum Hi Ho");
  nothing();
  await phone.back();
  await phone.tap(WORDS.library);
  nothing();
  expect(phone.speaker.loaded).toEqual([]);
  expect(phone.web.calls.filter(({ address }) => address.origin !== SITE)).toEqual([]);
});
