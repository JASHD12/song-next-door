// Links that open the app, and links that the app gives away. Tests 12 and 17 of HANDOVER-APP.md.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { HOME, SONG, WELCOME, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";
import { SITE } from "./web.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

const TUM = "/song/tum-hi-ho-1073359419";

it("a link of the website opens its song, and Back leads home", async () => {
  await phone.start(SITE + TUM);
  await phone.see("Tum Hi Ho");
  await phone.dealt();
  expect(phone.page()).toMatch(/^\/song\/1073359419/);
  expect(phone.sees(WELCOME.title.languages)).toBe(false);

  await phone.tap("Share Tum Hi Ho");
  expect(phone.shared).toEqual([SITE + TUM]);
  expect(await phone.back()).toBe(true);
  await phone.see(HOME.nextAfter("Tum Hi Ho"));
  expect(await phone.back()).toBe(false);

  // The questions of the first start wait for the next one
  await phone.stop();
  await phone.start();
  await phone.see(WELCOME.title.languages);
  for (let i = 0; i < 3; i++) await phone.tap(WELCOME.skip);

  // Links while the app is open: an old title with the same number, the address without a title, and lists
  for (const path of ["/song/some-older-title-1073359419", "/?song=1073359419"]) {
    await phone.link(SITE + path);
    await phone.see("Tum Hi Ho");
    expect(phone.page()).toMatch(/^\/song\/1073359419/);
    await phone.back();
  }
  for (const [path, title] of [["/?singer=Arijit+Singh", "Songs by Arijit Singh"], ["/?film=Aashiqui+2&of=1073359419", "Songs from Aashiqui 2"], ["/?language=Tamil", "Tamil songs"]] as const) {
    await phone.link(SITE + path);
    await phone.see(title);
    await phone.see(/songs, best known first$/);
    await phone.back();
  }
  // What only the website has opens in the browser, and the app stays where it was
  const page = phone.page();
  await phone.link(`${SITE}/about`);
  expect(phone.opened).toEqual([`${SITE}/about`]);
  expect(phone.page()).toBe(page);
  await phone.stop();
  await phone.start(`${SITE}/privacy`);
  await phone.down(HOME.best("Hindi"));
  expect(phone.opened).toEqual([`${SITE}/about`, `${SITE}/privacy`]);
});

it("a song that we do not have is looked for three seconds at most, and a chart song is found", async () => {
  phone.web.wait = 600_000;
  await phone.start(`${SITE}/song/who-knows-999999999999`);
  await phone.see(SONG.looking);
  const before = Date.now();
  await phone.see(WORDS.gone);
  expect(Date.now() - before).toBeLessThan(3200);
  await phone.tap(SONG.another);
  expect(phone.page().split("?")[0]).toBe("/search");

  await phone.stop();
  phone.web.wait = 40;
  phone.web.site.chart({ id: 1999999999, title: "Naya Gaana", credit: "Arijit Singh & Shreya Ghoshal", album: "Naya Gaana - Single" });
  await phone.start(`${SITE}/song/naya-gaana-1999999999`);
  await phone.see("Naya Gaana");
  await phone.dealt();
  expect(phone.sees("Arijit Singh")).toBe(true);
  await phone.find("naya gaana", "Naya Gaana");
});
