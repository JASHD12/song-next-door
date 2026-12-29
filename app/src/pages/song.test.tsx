// The page of a song: how it is found, what its wall says, and what happens at every tap there. Tests 12, 15, 17 and 20 of HANDOVER-APP.md, and
// the lines of its section 7.2 about the top of the page. The cards below have their tests in song/next.test.tsx.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter, testRouter } from "expo-router/testing-library";
import { Linking, StyleSheet } from "react-native";
import type { Kept } from "../contracts.ts";
import { openSong } from "../go.ts";
import { TWICE } from "../parts/taps.ts";
import { addChart, openLibrary } from "../shared.ts";
import { tapsAround } from "../test/keyboard.ts";
import { CHART_SONG, FILE, type PretendApp, pretendApp, PretendSongs, ROW, show } from "../test/pretend.tsx";
import { CLIPS, PANELS, SONG, WORDS } from "../texts.ts";
import { SongPage } from "./song.tsx";

let mockApp: PretendApp; // Jest wants this name
jest.mock("../start.ts", () => ({ makeApp: async () => mockApp }));

let openURL: jest.Spied<typeof Linking.openURL>;
beforeEach(() => { openURL = jest.spyOn(Linking, "openURL").mockReset().mockResolvedValue(undefined); });

const settle = () => act(async () => { jest.advanceTimersByTime(10); });
/** Time for a tap that is not the second half of a double tap */
const later = () => act(async () => { jest.advanceTimersByTime(TWICE + 1); });
const change = (to: () => void) => act(async () => to());
async function open(address: string, app?: PretendApp) {
  const shown = await show(<SongPage />, address, app);
  await settle();
  return shown;
}
async function press(role: "button" | "link", name: string | RegExp, which = 0) {
  await later();
  await fireEvent.press(screen.getAllByRole(role, { name })[which]!);
  await settle();
}
const title = () => screen.getAllByRole("header")[0]?.children.join("");
const button = (name: string) => screen.queryByRole("button", { name });
const links = () => screen.queryAllByRole("link").map((link) => String(link.props["accessibilityLabel"]));
/** The titles on the cards */
const cards = () => screen.queryAllByRole("button", { name: /^Skip / }).map((one) => String(one.props["accessibilityLabel"]).slice(5));

const OLD: Kept = { key: "a:5555", title: "Old Song", singers: ["Asha", "Zoya"], film: "Lost Film", year: 1999, language: "hi" };

/** songs.wait() as a phone has it: the answer comes when the test wants it */
function waiting(app: PretendApp) {
  let answer: (row: number | undefined) => void = () => {};
  app.songs.wait = () => new Promise((done) => { answer = done; });
  return (row: number | undefined) => change(() => answer(row));
}

it("the wall has title, film, singers, year and language. Names lead to more songs where there are more", async () => {
  await open("/song/1001?from=search");
  expect(title()).toBe("First Song");
  expect(links()).toEqual(["Film: Big Film", "Asha", "Music Man", "Hindi"]);
  expect(screen.getByText("2001")).toBeTruthy();
  expect(screen.queryByText("Explicit")).toBeNull();
  for (const [name, to] of [["Film: Big Film", "/list?film=Big+Film&of=1001"], ["Music Man", "/list?singer=Music+Man"], ["Hindi", "/list?language=Hindi"]] as const) {
    const { at } = await open("/song/1001?from=search");
    await press("link", name);
    expect(at()).toBe(to);
  }
});

it("a name without others is plain text, an unknown fact is missing, and an explicit song says so", async () => {
  await open("/song/1008");
  expect([title(), links(), !!screen.getByText("Dev")]).toEqual(["Eighth Song", ["Hindi"], true]);
  await open("/song/1006");
  expect([title(), links(), screen.queryByText("0")]).toEqual(["Lonely Song", [], null]);
  await open("/song/1003");
  expect([title(), links(), !!screen.getByText("Explicit")]).toEqual(["Album Song", ["Album: Small Album", "Asha", "Hindi"], true]);
});

it("a link to a song from the chart of a language waits for that chart", async () => {
  const app = await pretendApp();
  const asked: unknown[] = [];
  app.songs.wait = async (id, charts) => { asked.push([id, charts]); return undefined; };
  await open("/song/2001?chart=kn", app);
  await open("/song/2002", app);
  expect(asked).toEqual([[2001, ["kn"]], [2002, []]]);
});

it("12: the website's addresses open the song, whatever stands before its number. Anything else is no song", async () => {
  for (const address of ["/song/first-song-1001", "/song/an-old-title-1001", "/song/1001?from=nonsense"]) {
    const { app } = await open(address);
    expect([title(), app.visit.ways]).toEqual(["First Song", [[ROW.first, "link"]]]);
  }
  for (const address of ["/song/first-song", "/song/0", "/song/99999999999999999999"]) {
    const { app, at } = await open(address);
    expect([title(), app.visit.ways]).toEqual([WORDS.gone, []]);
    await press("button", SONG.another);
    expect(at()).toBe("/search?type=1");
  }
});

it("12: an unknown song says that it is looked for, and then that it is gone", async () => {
  const app = await pretendApp();
  const answer = waiting(app);
  await open("/song/5555", app);
  expect(screen.getByText(SONG.looking)).toBeTruthy();
  expect(screen.queryByText(WORDS.gone)).toBeNull();
  await answer(undefined);
  expect(title()).toBe(WORDS.gone);
  expect([app.visit.ways, app.store.opened]).toEqual([[], []]);
});

it("17: a chart song that comes late opens, even after its page has given up", async () => {
  for (const gaveUp of [false, true]) {
    const app = await pretendApp();
    const answer = waiting(app);
    await open("/song/2001", app);
    if (gaveUp) await answer(undefined);
    expect(!!screen.queryByText(WORDS.gone)).toBe(gaveUp);
    await change(() => { addChart(app.songs.lib!, [CHART_SONG]); app.songs.tell(); });
    if (!gaveUp) await answer(9);
    await settle();
    expect([title(), app.visit.ways, cards().length]).toEqual(["Chart Song", [[9, "link"]], 5]);
    expect(app.store.opened.map(({ key }) => key)).toEqual(["a:2001"]);
  }
});

it("while the songs open, the page says so. Then it opens once", async () => {
  const app = await pretendApp();
  const { lib } = app.songs;
  app.songs.lib = null;
  const { at } = await open("/song/1001?from=home", app);
  expect(screen.getByText(WORDS.loading)).toBeTruthy();
  expect(app.visit.ways).toEqual([]);
  await change(() => { app.songs.lib = lib; app.songs.tell(); });
  await change(() => app.songs.tell());
  await settle();
  expect([at(), title(), cards().length, app.visit.ways]).toEqual(["/song/1001?from=home", "First Song", 5, [[ROW.first, "home"]]]);
});

it("20: a song that has left our list opens from the library, without cards, clip and Share", async () => {
  const app = await pretendApp();
  app.store.liked = [OLD];
  app.switches.clips = true;
  await open("/song/5555?from=playlist", app);
  expect(title()).toBe("Old Song");
  expect(links()).toEqual(["Asha", "Hindi"]); // these two have songs in our list
  for (const words of ["Lost Film", "Zoya", "1999", "This song is no longer in our list."]) expect(screen.getByText(words)).toBeTruthy();
  expect([cards(), button("Five more"), button("Share Old Song"), screen.queryByText("provided courtesy of iTunes")]).toEqual([[], null, null, null]);
  expect([app.clips.wanted, app.visit.ways, app.store.opened]).toEqual([[], [], []]);
  expect(button("Open in app: Old Song")).toBeTruthy();
  expect(button("Add to playlist: Old Song")).toBeTruthy();
  // Taken out of the liked songs, nothing knows it any more. The page stays, and a second tap brings it back with all its facts
  await press("button", "Liked Old Song");
  expect([app.store.liked, title()]).toEqual([[], "Old Song"]);
  await press("button", "Like Old Song");
  expect(app.store.liked).toEqual([OLD]);
  await press("button", SONG.another);
});

it("20: the same page while the songs are still opening: it stands there at once", async () => {
  const app = await pretendApp();
  app.store.liked = [app.songs.kept(ROW.first)];
  const { lib } = app.songs;
  app.songs.lib = null;
  await open("/song/1001?from=list", app);
  expect([title(), cards(), screen.queryByText(SONG.left)]).toEqual(["First Song", [], null]);
  await change(() => { app.songs.lib = lib; app.songs.tell(); });
  await settle();
  expect([title(), cards().length, app.visit.ways]).toEqual(["First Song", 5, [[ROW.first, "list"]]]);
});

it("7.2: Like at the top fills the heart and a second tap empties it. Only the liked songs know, and a double tap counts once", async () => {
  const { app } = await open("/song/1001?from=search");
  const before = cards();
  await press("button", "Like First Song");
  await fireEvent.press(screen.getByRole("button", { name: "Liked First Song", selected: true })); // the second half of a double tap
  await settle();
  expect(app.store.liked.map(({ key }) => key)).toEqual(["a:1001"]);
  expect(screen.getByRole("button", { name: "Liked First Song", selected: true })).toBeTruthy();
  await press("button", "Liked First Song");
  expect(app.store.liked).toEqual([]);
  expect(button("Like First Song")).toBeTruthy();
  expect([app.votes.sent, app.store.skipped, app.visit.rows, app.visit.ways.length, cards()]).toEqual([[], [], [ROW.first], 1, before]);
});

it("the heart does not wait for the store, and goes back if the store cannot keep it", async () => {
  const app = await pretendApp();
  let fail = () => {};
  app.store.like = () => new Promise((_, no) => { fail = () => no(new Error("the phone is full")); });
  await open("/song/1001", app);
  await press("button", "Like First Song");
  expect(button("Liked First Song")).toBeTruthy();
  await change(() => fail());
  expect(button("Like First Song")).toBeTruthy();
});

it("7.2: clip, badge and \"Open in app\" at the top work as on a card, and nothing is sent", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  app.store.settings.set("usual_app", "YouTube");
  await open("/song/1001?from=search", app);
  const before = cards();
  await press("button", "Hear a clip of First Song");
  expect([app.clips.playing, !!button("Stop the clip of First Song")]).toEqual([1001, true]);
  await press("button", "Stop the clip of First Song");
  expect(app.clips.playing).toBe(0);
  await press("link", "Listen on Apple Music", 0);
  expect(openURL.mock.calls).toEqual([["https://music.apple.com/in/song/1001"]]);
  await press("button", "Open in app: First Song");
  expect(openURL.mock.calls[1]?.[0]).toMatch(/^https:\/\/www\.youtube\.com\/.*First/);
  expect([app.votes.sent, app.store.liked, app.visit.rows, app.visit.ways.length, cards()]).toEqual([[], [], [ROW.first], 1, before]);
});

it("the room for cover and clip is there before Apple answers, and stays if nothing comes. With clips off our own picture stands alone", async () => {
  const app = await pretendApp();
  const letter = () => screen.queryAllByText("F", { includeHiddenElements: true }).length;
  const room = () => screen.queryAllByText(CLIPS.courtesy, { includeHiddenElements: true }).length;
  await open("/song/1001", app);
  expect([letter(), room()]).toEqual([1, 0]);
  let answered = false;
  app.clips.track = () => undefined;
  app.clips.answered = () => answered;
  await change(() => { app.switches.clips = true; app.switches.tell(); });
  expect([letter(), room(), button("Hear a clip of First Song")]).toEqual([1, 6, null]); // for the song and the five cards
  await change(() => { answered = true; app.clips.tell(); });
  expect([letter(), screen.queryByRole("link", { name: "Listen on Apple Music" })]).toEqual([1, null]);
});

it("Share gives the song away, \"Add to playlist\" opens its panel, and both stop the clip. Without a website there is no Share", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  await open("/song/1001", app);
  await press("button", "Hear a clip of First Song");
  await press("button", "Share First Song");
  expect([app.shared.map(({ key }) => key), app.clips.playing]).toEqual([["a:1001"], 0]);
  await press("button", "Hear a clip of First Song");
  await press("button", "Add to playlist: First Song");
  expect([app.clips.playing, !!button(WORDS.close)]).toEqual([0, true]);
  // A link from outside opens another page. The panel does not stay on top of it
  await change(() => router.push("/song/1002?from=link"));
  await settle();
  expect([title(), button(WORDS.close)]).toEqual(["Second Song", null]);
  await open("/song/1001", await pretendApp({ site: "" }));
  expect([title(), button("Share First Song")]).toEqual(["First Song", null]);
});

it("15: titles of 300 letters, with <b> in it and in Tamil letters are shown in full, at the top and on a card", async () => {
  const long = "Very long song ".repeat(20).trim().padEnd(300, "x");
  for (const strange of [long, "<b>Bold</b> & \"Co\"", "தமிழ் பாடல்"]) {
    for (const [i, id] of [[0, 1001], [1, 1001]] as const) {
      const file = structuredClone(FILE);
      file.songs[i]![1] = strange;
      await open(`/song/${id}`, await pretendApp({ songs: new PretendSongs(await openLibrary(file)) }));
      const shown = screen.getByText(strange);
      expect([shown.props["numberOfLines"], shown.props["ellipsizeMode"]]).toEqual([undefined, undefined]);
      expect(Number(StyleSheet.flatten(shown.props["style"]).fontSize)).toBeGreaterThanOrEqual(14);
    }
  }
});

it("12: in the real app, Back after a link leads Home, and after a card to the song it was on. Two quick taps on a card open one page", async () => {
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
  const page = await renderRouter("./src/app", { initialUrl: "/song/first-song-1001" });
  await settle();
  await settle();
  const at = () => page.getPathnameWithParams();
  expect(title()).toBe("First Song");
  const front = screen.getByRole("button", { name: /^Duet, / });
  await fireEvent.press(front);
  await fireEvent.press(front);
  await settle();
  expect([title(), at()]).toEqual(["Duet", "/song/1004?from=card"]);
  await change(() => openSong("a:1004", "card")); // the page that is open already
  await press("button", "Back");
  expect([title(), mockApp.visit.ways]).toEqual(["First Song", [[ROW.first, "link"], [ROW.duet, "card"]]]);
  await testRouter.back();
  expect(page.getPathname()).toBe("/");
});

it("while the name of a new playlist is typed, the first tap on Save counts", async () => {
  await open("/song/1001?from=search");
  await press("button", /^Add to playlist/);
  expect(tapsAround(PANELS.nameOfNew)).toEqual(["handled", "handled"]); // the panel, and the page below it
});
