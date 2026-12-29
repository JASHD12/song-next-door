// Test 12 of HANDOVER-APP.md: where links from outside lead, in a closed app and in an open one. "Share" is in share.test.ts.
import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { fireEvent, screen } from "@testing-library/react-native";
import { testRouter } from "expo-router/testing-library";
import { Linking, Platform } from "react-native";
import { redirectSystemPath } from "./app/+native-intent.tsx";
import { pageFor } from "./links.ts";
import { asked, bestList, chartList, filmList, languageList, listLink, myPage, singerList, songLink, songPage } from "./shared.ts";
import { link, openApp } from "./test/phone.ts";
import { pretendApp, type PretendApp } from "./test/pretend.tsx";

const SITE = "https://site.example";
let mockApp: PretendApp; // Jest wants this name
jest.mock("./start.ts", () => ({ makeApp: async () => mockApp }));
jest.mock("./settings.ts", () => ({ ...(jest.requireActual("./settings.ts") as object), SITE: "https://site.example" }));

const browser = jest.spyOn(Linking, "openURL");

/** Names with letters that mean something in an address. The first four are in our list */
const FILMS = ["100% Love", "How Much a Rhyme Costs?", "Kapoor & Sons (Since 1921)", 'Ravi "Rags" Khote', "#A$Hi$#", "A+B=C", "काई पो छे", "<b>ஜெய் பீம்</b>", "a/b\\c"];

const to = (path: string, initial = true) => redirectSystemPath({ path, initial });

let time = 1_800_000_000_000;
beforeEach(async () => {
  browser.mockReset().mockResolvedValue(undefined);
  jest.spyOn(Date, "now").mockImplementation(() => time);
  time += 3_600_000;
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
});

it("the website's addresses lead to pages of the app", () => {
  expect([
    songPage("Tum Hi Ho", 1073359419), "/song/an-old-title-1073359419", songLink(1073359419), singerList("Arijit Singh"), filmList("Aashiqui 2", 1073359419), "/", "/?song=<b>", "/song/x", "/song/-5",
  ].map((address) => to(SITE + address))).toEqual([
    "/song/1073359419", "/song/1073359419", "/song/1073359419", "/list?singer=Arijit+Singh", "/list?film=Aashiqui+2&of=1073359419", "/", "/", "/", "/song/5",
  ]);
  expect([languageList("Tamil"), bestList("hi", 1990), chartList, myPage("likes")].map(pageFor)).toEqual(["/list?language=Tamil", "/list?best=hi-1990", "/list?chart=india", "/library"]);
  expect([to("songnextdoor:///song/5"), to("/library"), to("https://%"), to("")]).toEqual(["songnextdoor:///song/5", "/library", "/", ""]);
  expect(browser).not.toHaveBeenCalled();
});

it("a song from the chart of a language brings the name of that chart along", () => {
  expect([songLink(1999999998, "kn"), "/?song=1999999998&chart=nonsense", "/?song=5&chart=india"].map((address) => to(SITE + address))).toEqual(["/song/1999999998?chart=kn", "/song/1999999998", "/song/5"]);
});

it("a list means the same in the app as on the website, whatever its name is", () => {
  for (const name of FILMS) {
    for (const address of [singerList(name), filmList(name, 1001)]) {
      const page = new URL(pageFor(SITE + address), SITE);
      // The app's own page has the same name as the website's page for shared lists, so only what follows the ? is compared
      expect([page.pathname, asked({ pathname: "/", search: page.search })]).toEqual(["/list", asked(new URL(address, SITE))]);
    }
  }
  expect(to(`${SITE}/?find=tum+hi`)).toBe("/"); // only the website has a page of all finds
  // What somebody has put behind the address does not come along, and nobody needs a name of a million letters
  expect(pageFor("/?singer=Asha&utm_source=chat&from=x")).toBe("/list?singer=Asha");
  expect(pageFor(`/?singer=${"a".repeat(1e6)}`).length).toBeLessThan(400);
});

it("only the letters and digits of a shared list come along", () => {
  const address = listLink({ name: "Night drive", songs: [{ id: 1001 }] });
  const [, hash] = address.split("#");
  for (const behind of ["", ".", "*", ")", "%20and more", "?utm=1"]) expect(to(SITE + address + behind)).toBe(`/shared?list=${hash}`);
  expect([to(`${SITE}/list`), to(`${SITE}/list#<b>`)]).toEqual(["/shared?list=", "/shared?list="]);
  expect([to(`${SITE}/list/#${hash}`), to(`${SITE}/list?utm_source=chat#${hash}`)]).toEqual([`/shared?list=${hash}`, `/shared?list=${hash}`]);
  expect(to(`${SITE}/#${hash}`)).toBe("/"); // the start page is no list
  for (const sent of ["/list%23", "/list/%23"]) expect(to(SITE + sent + hash)).toBe(`/shared?list=${hash}`); // some programs write the # like this
  expect(browser).not.toHaveBeenCalled();
  expect(pageFor(`${address}${"a".repeat(1e6)}`).length).toBeLessThan(2100);
});

describe("what only the website has", () => {
  it("opens in the browser. A closed app begins with Home, an open one stays where it is", () => {
    for (const page of ["/about", "/privacy", "/app-privacy?x=1#clips", "/a-page-of-next-year", "/song"]) {
      browser.mockClear();
      expect([to(SITE + page), browser.mock.calls]).toEqual(["/", [[SITE + page]]]);
      time += 60_000;
      expect([to(SITE + page, false), browser.mock.calls.length]).toEqual([null, 2]);
    }
  });

  it("nothing goes round in circles between the app and the browser", () => {
    // Every address below /song/ and the page of shared lists belong to the app, so none of them may be sent away
    for (const page of ["/song/", "/song/x", "/song/x/y", "/song/about"]) expect(to(SITE + page, false)).toBe("/");
    for (const page of ["/list", "/list/", "/list?x=1", "/list/#x-y"]) expect(to(SITE + page, false)).toMatch(/^\/shared\?list=/);
    expect(browser).not.toHaveBeenCalled();
    // On this phone the app has every page of the website, against our wish
    for (let round = 0; round < 10; round++) { to(`${SITE}/about`, false); time += 300; }
    expect(browser).toHaveBeenCalledTimes(1);
    to(`${SITE}/privacy`, false);
    expect(browser).toHaveBeenCalledTimes(2);
  });

  it("another website is never opened, and a phone without a browser breaks nothing", async () => {
    browser.mockRejectedValue(new Error("no browser"));
    for (const link of ["https://evil.example/about", "https://site.example@evil.example/about", "HTTPS://evil.example//evil.example/about"]) { to(link); time += 60_000; }
    expect(browser.mock.calls.map(([address]) => new URL(address).host)).toEqual(["site.example", "site.example", "site.example"]);
    await Promise.resolve();
  });
});

describe.each(["ios", "android"] as const)("in the app, on a phone with %s", (system) => {
  beforeEach(() => { jest.replaceProperty(Platform, "OS", system); });
  afterEach(() => { jest.replaceProperty(Platform, "OS", "ios"); });

  it("a link opens the song, and Back leads to Home. It is the same if the app was open", async () => {
    for (const address of ["/song/first-song-1001", "/song/an-old-title-1001", "/?song=1001"]) {
      const { at } = await openApp(SITE + address);
      expect(at()).toBe("/song/1001");
      await testRouter.back();
      expect([at(), testRouter.canGoBack()]).toEqual(["/", false]);
      await link(SITE + address);
      expect(at()).toBe("/song/1001");
      await testRouter.back();
      expect(at()).toBe("/");
      await screen.unmount();
    }
  });

  it("the name of a film or a singer arrives as it is", async () => {
    const { at, asks } = await openApp();
    for (const name of FILMS) {
      await link(SITE + filmList(name, 1001));
      expect([at(), asks()["film"], asks()["of"]]).toEqual(["/list", name, "1001"]);
      await link(SITE + singerList(name));
      expect([at(), asks()["singer"]]).toEqual(["/list", name]);
    }
    await screen.unmount();
    for (const name of FILMS.slice(0, 5)) {
      const page = await openApp(SITE + filmList(name, 1001));
      expect([page.at(), page.asks()["film"]]).toEqual(["/list", name]);
      await screen.unmount();
    }
  });

  it("a page that only the website has leaves the page in sight alone", async () => {
    const { at } = await openApp(`${SITE}/about`);
    expect([at(), browser.mock.calls]).toEqual(["/", [[`${SITE}/about`]]]);
    await fireEvent.press(screen.getByLabelText("Your songs", { exact: true }));
    await link(`${SITE}/privacy`);
    expect([at(), browser.mock.calls.length]).toEqual(["/library", 2]);
  });
});
