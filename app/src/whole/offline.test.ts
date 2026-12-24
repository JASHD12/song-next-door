// The app without a connection, and with a website that does not work. Tests 11 and 16 of HANDOVER-APP.md.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { HOME, SONG, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

/** Nobody may read of errors here */
const calm = () => expect(phone.screen().filter((text) => /connect|offline|wrong|error|could not|did not|try again/i.test(text))).toEqual([]);

it("no connection from the very first start on", async () => {
  phone.web.online = false;
  await phone.start();
  await phone.welcome();
  calm();
  await phone.find("tumhi ho", "Tum Hi Ho");
  const cards = phone.cards();
  calm();
  // The reasons come from what the phone knows by itself
  expect(phone.sees("Same film: Aashiqui 2") || phone.sees("Also by Arijit Singh")).toBe(true);

  await phone.tap(`Like ${cards[0]}`);
  await phone.tap(SONG.fiveMore);
  await phone.until(() => phone.cards().join() !== cards.join() && phone.cards().length === 5, "no other cards", 8000);
  calm();
  await phone.back();
  await phone.back();
  await phone.see(HOME.nextAfter(cards[0]!));
  calm();

  await phone.stop();
  await phone.start();
  await phone.see(HOME.nextAfter(cards[0]!));
  await phone.tap(WORDS.library);
  await phone.see("1 song");
  calm();

  // The connection is back: the next page has the real list, and nothing of the old one is left over
  phone.web.online = true;
  await phone.find("tumhi ho", "Tum Hi Ho");
  expect(phone.web.paths().filter((path) => path.endsWith(`/next/${1073359419 % 256}.json`)).length).toBeGreaterThan(0);
  await phone.until(() => phone.web.paths().includes("/data/version.json"), "nobody asked for a newer list");
  calm();
});

it("a website that never answers holds nothing up for longer than five seconds", async () => {
  await phone.start();
  await phone.welcome();
  phone.web.wait = 600_000;
  await phone.tap(WORDS.search);
  await phone.type("Search for a song, film or singer", "kesariya");
  await phone.tap(/^Kesariya, /, 0);
  await phone.see(SONG.next);
  const before = Date.now();
  await phone.dealt(8000);
  expect(Date.now() - before).toBeLessThan(5500);
  const cards = phone.cards();
  calm();
  // The real list comes late, and the cards in sight stay
  phone.web.wait = 40;
  await phone.pass(30_000);
  expect(phone.cards()).toEqual(cards);
});

it("a website whose server is broken", async () => {
  phone.web.site.state = "error";
  await phone.start();
  await phone.welcome({ send: true });
  await phone.find("arijit", "Tum Hi Ho").catch(() => phone.find("tumhi ho", "Tum Hi Ho"));
  await phone.tap(`Like ${phone.cards()[0]}`);
  await phone.pass(1000);
  calm();
  expect(phone.web.site.votes()).toEqual([]);
});
