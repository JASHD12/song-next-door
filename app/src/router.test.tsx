// The ways between the pages, with the real layouts and pages and a pretend app: tabs, links, Back, and Welcome on the first start.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter, testRouter } from "expo-router/testing-library";
import { openList, openSearch, openSong } from "./go.ts";
import { ARTIST_SONGS, pretendApp, type PretendApp } from "./test/pretend.tsx";

let mockApp: PretendApp; // Jest wants this name
jest.mock("./start.ts", () => ({ makeApp: async () => mockApp }));

/** The phone hands a link to the app while it is open */
let link: (url: string) => Promise<void>;
(jest.requireMock("expo-linking") as { addEventListener: unknown }).addEventListener = (_: "url", tell: (event: { url: string }) => Promise<void>) => {
  link = (url) => act(async () => tell({ url }));
  return { remove() {} };
};

/** Opens the app from the phone's home screen, or with a link. Answers with the way to the page in sight: its tab, its address */
async function start(at = "/") {
  const page = await renderRouter("./src/app", { initialUrl: at });
  await act(async () => { jest.advanceTimersByTime(10); });
  pile = () => page.getRouterState()?.routes[0]?.state?.routes.map(({ name }) => name) ?? [];
  return () => [page.getSegments()[0] === "(tabs)" ? page.getSegments()[1] : "", page.getPathnameWithParams()].join(" ");
}
/** The outermost pile. Never two sets of tabs: they would take twice the memory, and the second one could not lead Home */
let pile: () => string[];
const tab = (name: string) => fireEvent.press(screen.getByLabelText(name, { exact: true }));
const go = (way: () => void) => act(async () => way());

beforeEach(async () => {
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
});

it("each tab has its own pile of pages, and Back goes through the pile of the tab in sight", async () => {
  const at = await start();
  expect(at()).toBe("(home) /");
  await go(() => openSong("a:1001", "home"));
  expect(at()).toBe("(home) /song/1001?from=home");
  await tab("Search");
  expect(at()).toBe("(search) /search");
  await go(() => openSong("a:1002", "search"));
  await go(() => openSong("a:1003", "card"));
  await go(() => openList({ film: "Small Album", of: 1003 }));
  expect(at()).toBe("(search) /list?film=Small+Album&of=1003");
  await tab("Your songs");
  expect(at()).toBe("(library) /library");
  await go(() => openSong("a:1004", "list"));
  expect(at()).toBe("(library) /song/1004?from=list");
  await tab("Home");
  expect(at()).toBe("(home) /song/1001?from=home");
  await tab("Search");
  expect(at()).toBe("(search) /list?film=Small+Album&of=1003");
  await testRouter.back();
  expect(at()).toBe("(search) /song/1003?from=card");
  await testRouter.back();
  expect(at()).toBe("(search) /song/1002?from=search");
  await tab("Search"); // the tab in sight leads to the first page of its pile
  await act(async () => { jest.advanceTimersByTime(50); });
  expect(at()).toBe("(search) /search");
});

it("a link opens its page in the first tab, with the tabs below, and Back leads to Home", async () => {
  for (const [link, page] of [["/song/1001", "/song/1001"], ["/list?singer=Asha", "/list?singer=Asha"]] as const) {
    const at = await start(link);
    expect(at()).toBe(`(home) ${page}`);
    expect(screen.getByLabelText("Your songs")).toBeTruthy();
    expect(testRouter.canGoBack()).toBe(true);
    await testRouter.back();
    expect([at().split("?")[0], testRouter.canGoBack()]).toEqual(["(home) /", false]); // the router leaves what the link asked for on the page below
    await screen.unmount();
  }
});

it("a link that comes while the app is open lies over the page in sight. The player and Welcome make way for it", async () => {
  const at = await start();
  await tab("Your songs");
  await link("https://site.example/song/first-song-1001");
  expect(at()).toBe("(library) /song/1001");
  await testRouter.back();
  expect(at()).toBe("(library) /library");
  for (const over of ["/player", "/welcome"] as const) {
    await go(() => router.push(over));
    await link("https://site.example/?singer=Asha");
    expect(at()).toMatch(/^\(\w+\) \/list\?singer=Asha/);
    expect(pile()).toEqual(["(tabs)"]);
    await testRouter.back();
    expect(at()).toMatch(/^\(\w+\) \/(library)?(\?|$)/);
  }
});

it("Home's search box leads to the first page of Search, and Back leads Home again", async () => {
  const at = await start();
  await go(openSearch);
  expect(at()).toBe("(search) /search"); // the page has read ?type=1 and taken it away: search.test.tsx
  await go(() => openSong("a:1001", "search"));
  await tab("Home");
  await go(openSearch);
  expect(at()).toBe("(search) /search"); // the page has read ?type=1 and taken it away: search.test.tsx
  await testRouter.back();
  expect(at()).toBe("(home) /");
});

it("Welcome comes on the first start, over Home, and never when a link opened the app", async () => {
  mockApp.store.settings.delete("welcome");
  const at = await start();
  expect(at()).toBe(" /welcome");
  await testRouter.back();
  expect(at()).toBe("(home) /");
  await screen.unmount();
  expect((await start("/song/1001"))()).toBe("(home) /song/1001");
});

it("Home is there before the songs are, and then everything that a start needs is asked for", async () => {
  const asked: string[] = [];
  const seen = () => screen.queryByLabelText("Your songs") !== null;
  mockApp.songs.open = async () => { asked.push(`songs ${seen()}`); };
  mockApp.artists.open = async () => { asked.push(`artists ${seen()}`); };
  const at = await start();
  expect(at()).toBe("(home) /");
  expect([asked, mockApp.switches.asked]).toEqual([["songs true", "artists true"], 1]);
});

it("the player lies over the tabs, and a page that it leads to opens in the tab that was in sight", async () => {
  mockApp.player.on = true;
  mockApp.artists.songs = ARTIST_SONGS;
  const at = await start();
  await tab("Search");
  await go(() => router.push("/player"));
  expect(at()).toBe(" /player");
  await go(() => openSong("o:test000001", "playlist"));
  expect(at()).toBe("(search) /artist-song/test000001?from=playlist");
  await go(() => router.push("/player"));
  await go(() => openSong("o:test000001", "playlist")); // its page lies right below the player
  expect(at()).toBe("(search) /artist-song/test000001?from=playlist");
  await testRouter.back();
  expect([at(), pile()]).toEqual(["(search) /search", ["(tabs)"]]);
});

it("two quick taps open one page", async () => {
  const at = await start();
  for (const way of [() => openSong("a:1001", "home"), () => openList({ singer: "Asha" }), () => openList({ singer: "Bela" }), () => openSong("a:1002", "list")]) {
    await go(way);
    await go(way);
  }
  expect(at()).toBe("(home) /song/1002?from=list");
  for (let pages = 0; pages < 4; pages++) await testRouter.back();
  expect(at()).toBe("(home) /");
});

it("an address that no page has leads to Home", async () => {
  expect((await start("/nothing/here"))()).toBe("(home) /");
});

it("two taps that both land before the new page is drawn open one page", async () => {
  const at = await start();
  const twice = (way: () => void, ms = 0) => go(() => { way(); jest.setSystemTime(Date.now() + ms); way(); });
  await twice(() => openSong("a:1001", "home"));
  await twice(() => openList({ singer: "Asha" }), 399);
  expect(at()).toBe("(home) /list?singer=Asha");
  await testRouter.back();
  expect(at()).toBe("(home) /song/1001?from=home");
  await go(() => openList({ singer: "Asha" })); // Back, and the same page once more: that is no second tap
  expect(at()).toBe("(home) /list?singer=Asha");
  await testRouter.back();
  await testRouter.back();
  expect(at()).toBe("(home) /");
  // The player goes only once
  await go(() => openSong("a:1001", "home"));
  await go(() => router.push("/player"));
  await twice(() => openSong("a:1002", "list"));
  expect([at(), pile()]).toEqual(["(home) /song/1002?from=list", ["(tabs)"]]);
  await testRouter.back();
  expect(at()).toBe("(home) /song/1001?from=home");
  // Whoever taps again later means it: perhaps nothing came of the first tap
  await twice(() => openSong("a:1003", "card"), 400);
  await testRouter.back();
  expect(at()).toBe("(home) /song/1003?from=card");
});
