// What the app sends about its listener: nothing without a yes, and with one just what our server takes. Test 32 of HANDOVER-APP.md.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { BUILT_IN } from "../data.ts";
import { CLIPS, HOME, SETTINGS, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

const TUM = 1073359419;
const HOUR = 3_600_000;
/** Everything that is not just a question for a file */
const sent = () => phone.web.calls.filter(({ method, body }) => method !== "GET" || body);

it("with a yes, votes on cards reach the server, and nothing else does", async () => {
  phone.web.site.app = JSON.stringify({ clips: { android: true, ios: true }, oldest: { android: 1, ios: 1 } });
  await phone.start();
  await phone.welcome({ send: true });
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.see(CLIPS.courtesy);
  const [, ...ids] = phone.web.asked()[0]!;
  const [one, two, three, four] = phone.cards();
  await phone.tap("Like Tum Hi Ho"); // the song at the top is no pick of ours
  await phone.pass(200);
  expect(sent()).toEqual([]);

  await phone.tap(`Like ${one}`);
  await phone.tap(`Skip ${two}`);
  await phone.tap(`Hear a clip of ${three}`);
  await phone.tap(`Open the full song: ${four}`);
  await phone.see(four!);
  await phone.back(); // the panel with the music apps
  await phone.pass(500);
  const votes = phone.web.site.votes();
  expect(votes.map(({ kind, from, to, card, version }) => ({ kind, from, to, card, version }))).toEqual([
    { kind: "like", from: TUM, to: ids[0], card: 1, version: BUILT_IN },
    { kind: "skip", from: TUM, to: ids[1], card: 2, version: BUILT_IN },
    { kind: "clip", from: TUM, to: ids[2], card: 3, version: BUILT_IN },
  ]);
  for (const { src } of votes) expect(["engine", "new", "popular"]).toContain(src);
  const [{ sid } = {}] = votes;
  expect(sid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(new Set(votes.map((vote) => vote["sid"])).size).toBe(1);
  // Not a word more than the server needs
  for (const { body } of sent()) expect(Object.keys(JSON.parse(body) as object).sort()).toEqual(["card", "from", "kind", "sid", "src", "to", "version"]);

  // Songs of Home, and a new visit after a long pause
  await phone.tap(WORDS.home);
  await phone.see(/^Next after /);
  expect(sent()).toHaveLength(3);
  phone.wait(5 * HOUR);
  await phone.find("kesariya", "Kesariya");
  await phone.tap(`Like ${phone.cards()[0]}`);
  await phone.pass(500);
  expect(phone.web.site.votes()).toHaveLength(4);
  expect(phone.web.site.votes()[3]!["sid"]).not.toBe(sid);

  // The listener changes the answer
  await phone.tap(WORDS.library);
  await phone.tap(WORDS.settings);
  await phone.see(SETTINGS.sends);
  await phone.tap(CLIPS.no);
  await phone.see(SETTINGS.sendsNot);
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.tap(/^Like (?!Tum Hi Ho$)/, 0);
  await phone.tap(/^Skip /, 1);
  await phone.pass(500);
  expect(sent()).toHaveLength(4);
});

it("with a no, or without an answer, nothing leaves the phone", async () => {
  await phone.start();
  await phone.welcome();
  for (const answer of ["", CLIPS.no]) {
    if (answer) {
      await phone.tap(WORDS.library);
      await phone.tap(WORDS.settings);
      await phone.see(SETTINGS.noAnswer);
      await phone.tap(answer);
      await phone.see(SETTINGS.sendsNot);
    }
    await phone.find("tumhi ho", "Tum Hi Ho");
    await phone.tap(/^Like (?!Tum Hi Ho$)/, 0);
    await phone.tap(/^Skip /, 1);
    await phone.tap(/^Open the full song: /, 1);
    await phone.tap("Spotify");
    await phone.pass(1000);
  }
  expect(phone.opened).toHaveLength(2);
  expect(sent()).toEqual([]);
});

it("votes on cards that the phone found by itself say nothing about our picks", async () => {
  await phone.start();
  await phone.welcome({ send: true });
  await phone.pass(1000);
  phone.web.site.state = "down";
  await phone.find("tumhi ho", "Tum Hi Ho");
  phone.web.site.state = "ok";
  await phone.tap(/^Like (?!Tum Hi Ho$)/, 0);
  await phone.tap(/^Skip /, 1);
  await phone.pass(1000);
  expect(sent()).toEqual([]);
  // The next song has its real list, but the visit ends with the like, whose list the phone gets now too
  await phone.find("kesariya", "Kesariya");
  await phone.tap(/^Like (?!Kesariya$)/, 0);
  await phone.pass(1000);
  expect(sent().length).toBeLessThanOrEqual(1);
});

it("an old app says so on Home, and its library works on", async () => {
  phone.web.site.app = JSON.stringify({ clips: { android: false, ios: false }, oldest: { android: 9999, ios: 9999 } });
  await phone.start();
  await phone.welcome();
  await phone.see(HOME.old);
  await phone.find("tumhi ho", "Tum Hi Ho");
  await phone.tap("Like Tum Hi Ho");
  await phone.tap(WORDS.library);
  await phone.see("1 song");
});
