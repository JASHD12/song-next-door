import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { StyleSheet, Text as MockText } from "react-native";
import type { Library } from "../shared.ts";
import { addChart, type Card, type ChartSong, factsOf, reasonText } from "../shared.ts";
import * as settings from "../settings.ts";
import { CHART_SONG, FILE, pictures, pretendApp, type PretendApp, ROW, show } from "../test/pretend.tsx";
import { CLIPS, FIND, HOME, STORE, WORDS } from "../texts.ts";
import { HomePage } from "./home.tsx";

// The six examples are real songs, and the nine made-up ones are not among them
const mockBuild = { test: false };
jest.mock("../settings.ts", () => Object.defineProperty(
  { ...jest.requireActual<typeof settings>("../settings.ts"), EXAMPLES: [1002, 1005, 1007, 1008, 9999, 1009] }, "TEST", { get: () => mockBuild.test },
));
jest.mock("../player/shelf.tsx", () => ({ ArtistShelf: () => <MockText accessibilityRole="header">the artists</MockText> }));

const fetched = jest.fn<typeof fetch>();
beforeEach(() => {
  mockBuild.test = false;
  globalThis.fetch = fetched;
});
afterEach(() => {
  expect(fetched).not.toHaveBeenCalled(); // whatever Home shows, it never asks anybody for it
});

/** Draws Home on a screen that is high enough for all of it: otherwise only the first streets are drawn */
async function home(app?: PretendApp) {
  const shown = await show(<HomePage />, "/", app ?? (await pretendApp()));
  await whole();
  return shown;
}
async function whole() {
  const page = screen.getByTestId("home");
  await fireEvent(page, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 9000 } } });
  await fireEvent(page, "contentSizeChange", 360, 9000);
  for (let batch = 0; batch < 4; batch++) await act(async () => { await jest.advanceTimersByTimeAsync(100); }); // two streets at a time
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const headers = () => screen.getAllByRole("header").map((header) => String(header.props["accessibilityLabel"] ?? header.props["children"]));
/** The large titles over the parts of the page, without those that are painted on houses */
const parts = () => headers().filter((text) => !FILE.songs.some(([, title]) => title === text));
const lib = (app: PretendApp) => app.songs.lib as Library;
/** Somebody who opened this song */
async function visitor(row: number = ROW.first) {
  const app = await pretendApp();
  app.visit.opened(row, "search");
  app.visit.ways = [];
  app.store.settings.set("visit", JSON.stringify({ songs: [lib(app).shop.song(row).id], tap: 1 }));
  return app;
}
/** What a screen reader says for one of the five */
function spoken(app: PretendApp, card: Card): string {
  const { title, film, singers, year } = factsOf(lib(app), card.row);
  const label = button(new RegExp(`^${title}, .*${reasonText(lib(app), card)}$`)).props["accessibilityLabel"] as string;
  for (const fact of [film, singers[0], year]) if (fact && fact !== title) expect(label).toContain(fact);
  return label;
}

it("without a visit: the line of the app, then the examples, the artists, and the three languages with the most songs", async () => {
  const { app } = await home();
  expect(parts()).toEqual([settings.NAME, settings.LINE, HOME.examples, "the artists", HOME.best("Hindi"), HOME.best("Tamil")]); // the made-up list has no Punjabi
  // Five of the six: one has left the list
  for (const title of ["Second Song, Big Film, Bela", "Other Song, Chand", "Tamil Song, Chand", "Eighth Song, Dev", "Ninth Song, Esha"]) expect(screen.getAllByRole("button", { name: title }).length).toBeGreaterThan(0);
  expect(screen.queryByText(/^Next after/)).toBeNull();
  expect(screen.queryByText(WORDS.loading)).toBeNull();
  expect(app.visit.rows).toEqual([]);
});

it("with a visit: five songs with their reasons after the newest one, in place of the examples", async () => {
  const app = await visitor();
  await home(app);
  expect(parts()).toEqual([settings.NAME, HOME.nextAfter("First Song"), "the artists", HOME.best("Hindi"), HOME.best("Tamil")]);
  const cards = await app.visit.home();
  expect(cards).toHaveLength(5);
  const all = screen.getAllByRole("button").map((one) => one.props["accessibilityLabel"] as string);
  const places = cards.map((card) => all.indexOf(spoken(app, card)));
  expect(places).toEqual([...places].sort((a, b) => a - b)); // in their order
  for (const card of cards) expect(screen.getAllByText(reasonText(lib(app), card)).length).toBeGreaterThan(0);
});

it("the search box is a button that opens Search", async () => {
  const { at } = await home();
  await fireEvent.press(button(HOME.search));
  expect(at()).toBe("/search?type=1");
});

it("one of the five goes on with the visit, a song of a street is opened from a list", async () => {
  const app = await visitor();
  const { at } = await home(app);
  const [card] = await app.visit.home();
  if (!card) throw new Error("no card");
  await fireEvent.press(button(spoken(app, card)));
  expect(at()).toBe(`/song/${lib(app).shop.song(card.row).id}?from=home`);
});
it("an example is opened from a list", async () => {
  const { at } = await home();
  const [first] = screen.getAllByRole("button", { name: "Second Song, Big Film, Bela" });
  if (!first) throw new Error("no example");
  await fireEvent.press(first);
  expect(at()).toBe("/song/1002?from=list");
});
it("'All' names its language and leads to its list", async () => {
  const { at } = await home();
  await fireEvent.press(button(HOME.allOf("Tamil")));
  expect(at()).toBe("/list?language=Tamil");
});

it("only the chosen languages, the first choice first, and at once when they change", async () => {
  const app = await pretendApp();
  app.store.settings.set("languages", "ta,hi");
  await home(app);
  expect(parts().slice(-2)).toEqual([HOME.best("Tamil"), HOME.best("Hindi")]);
  await act(() => app.store.set("languages", "ta"));
  expect(parts().at(-1)).toBe(HOME.best("Tamil"));
  expect(screen.queryByText(HOME.best("Hindi"))).toBeNull();
  // The best known come first, and none of another language is among them
  expect(screen.getByRole("button", { name: HOME.allOf("Tamil") })).toBeTruthy();
});

it("a song that came with the chart of a language does not stand under Apple's India chart", async () => {
  const app = await pretendApp();
  await home(app);
  await act(() => { addChart(lib(app), [CHART_SONG], "hi"); app.songs.tell(); });
  await whole();
  expect(screen.queryByText(HOME.chart)).toBeNull();
});

it("new songs of the chart come late and stand last, only in the languages of Home", async () => {
  const app = await pretendApp();
  await home(app);
  expect(screen.queryByText(HOME.chart)).toBeNull(); // no site, or no answer: nothing is missing
  const tamil: ChartSong = { ...CHART_SONG, id: 2002, title: "Chart in Tamil", album: "Chart in Tamil - Single", genre: "Tamil" };
  await act(() => { addChart(lib(app), [CHART_SONG, tamil]); app.songs.tell(); });
  await whole();
  expect(parts().at(-1)).toBe(HOME.chart);
  expect(button("Chart Song, Asha")).toBeTruthy();
  expect(button("Chart in Tamil, Asha")).toBeTruthy();
  await act(() => app.store.set("languages", "ta"));
  await whole();
  expect(screen.queryByRole("button", { name: "Chart Song, Asha" })).toBeNull();
  expect(button("Chart in Tamil, Asha")).toBeTruthy();
  await act(() => app.store.set("languages", "bn"));
  await whole();
  expect(screen.queryByText(HOME.chart)).toBeNull();
});

/** How high the walls and houses are, one after the other */
const heights = () => JSON.stringify(screen.toJSON()).match(/"minHeight":\d+/g);

it("it is there before the songs are open, with room for them", async () => {
  const app = await pretendApp();
  const there = app.songs.lib;
  app.songs.lib = null;
  app.store.settings.set("languages", "hi");
  await home(app);
  expect(parts()).toEqual([settings.NAME, settings.LINE, HOME.examples, "the artists", HOME.best("Hindi"), FIND.back]);
  expect(button(HOME.search)).toBeTruthy();
  expect(button(HOME.allOf("Hindi"))).toBeTruthy();
  expect(screen.getAllByLabelText(WORDS.loading)).toHaveLength(2); // once for each street, and not for each empty house
  expect(screen.queryAllByRole("button", { name: /Song/ })).toEqual([]);
  const [before] = heights() ?? [];
  await act(() => { app.songs.lib = there; app.songs.tell(); });
  await whole();
  expect(screen.queryByText(WORDS.loading)).toBeNull();
  expect(screen.getAllByRole("button", { name: "Second Song, Big Film, Bela" }).length).toBeGreaterThan(0);
  expect(heights()?.[0]).toBe(before);
});

it("before the songs are open, the library knows after which song it goes on", async () => {
  const app = await visitor(ROW.duet);
  const there = app.songs.lib;
  app.songs.lib = null;
  await home(app);
  expect(await screen.findByText(HOME.nextAfter("Duet"))).toBeTruthy();
  expect(screen.queryByText(settings.LINE)).toBeNull();
  expect(screen.getAllByLabelText(WORDS.loading).length).toBeGreaterThan(0);
  await act(() => { app.songs.lib = there; app.songs.tell(); });
  await whole();
  expect(screen.getByText(HOME.nextAfter("Duet"))).toBeTruthy();
  for (const card of await app.visit.home()) spoken(app, card);
});
it("…and says so without a title if the library does not know it either", async () => {
  const app = await visitor();
  app.songs.lib = null;
  app.store.opened = [];
  await home(app);
  expect(screen.getByText(HOME.next)).toBeTruthy();
});
it.each(["", "null", "[]", "{", "7", '{"songs":[]}', '{"songs":"no"}', '{"songs":{"at":1}}', '{"songs":["1001"]}'])("a stored visit that says %p is none", async (stored) => {
  const app = await pretendApp();
  app.songs.lib = null;
  app.store.settings.set("visit", stored);
  await home(app);
  expect(screen.getByText(settings.LINE)).toBeTruthy();
});

it("the five stay until the newest song of the visit changes, and old ones never stand under a new title", async () => {
  const app = await visitor();
  const asked = jest.spyOn(app.visit, "home");
  await home(app);
  expect(asked).toHaveBeenCalledTimes(1);
  const drawn = () => JSON.stringify(screen.toJSON());
  const first = drawn();
  await act(() => app.visit.skipped(ROW.lonely));
  await act(() => app.visit.tell());
  await act(() => app.songs.tell());
  expect(asked).toHaveBeenCalledTimes(1);
  expect(drawn()).toBe(first);

  // The answer about the first new song comes later than that about the second one
  const cards = await app.visit.home();
  asked.mockClear();
  const answers: ((cards: Card[]) => void)[] = [];
  asked.mockImplementation(() => new Promise((answer) => answers.push(answer)));
  await act(() => app.visit.opened(ROW.duet, "search"));
  expect(screen.getByText(HOME.nextAfter("Duet"))).toBeTruthy();
  expect(screen.getByLabelText(WORDS.loading)).toBeTruthy(); // and none of the old five
  await act(() => app.visit.opened(ROW.tamil, "search"));
  expect(asked).toHaveBeenCalledTimes(2);
  await act(async () => answers[1]?.(cards.slice(0, 2)));
  expect(screen.queryByLabelText(WORDS.loading)).toBeNull();
  const second = drawn();
  await act(async () => answers[0]?.(cards));
  expect(drawn()).toBe(second);
});

it("after 'Clear history' the examples are back", async () => {
  const app = await visitor();
  await home(app);
  await act(() => { app.store.settings.delete("visit"); app.visit.forget(); });
  expect(screen.getByText(HOME.examples)).toBeTruthy();
  expect(screen.queryByText(/^Next after/)).toBeNull();
});

it("nothing of Apple's is on Home, no Like and no Skip, and nothing counts as shown", async () => {
  const app = await visitor();
  app.switches.clips = true;
  const { memory } = app.visit;
  await home(app);
  await act(() => app.switches.tell());
  expect(app.clips.wanted).toEqual([]);
  for (const words of [CLIPS.hear, CLIPS.badge, CLIPS.courtesy, WORDS.like, WORDS.skip, WORDS.openFull]) {
    expect(screen.queryByText(words)).toBeNull();
    expect(screen.queryByLabelText(words)).toBeNull();
  }
  expect(app.visit.memory).toEqual(memory);
  expect(app.visit.ways).toEqual([]);
  expect(app.votes.sent).toEqual([]);
  // The only pictures are the app's own: its door, and the patterns on the tiles
  expect(pictures()).toContain("patterns");
  expect(new Set(pictures())).toEqual(new Set(["patterns", '{"testUri":"../../../assets/sign.png"}']));
});

it("without a site and without a player everything else is there", async () => {
  await home(await pretendApp({ site: "" }));
  expect(parts()).toContain(HOME.best("Hindi"));
});

it("says that the app is too old, and what was wrong with the library, right under the search box", async () => {
  const app = await pretendApp();
  await home(app);
  expect(screen.queryByText(HOME.old)).toBeNull();
  await act(() => { app.switches.old = true; app.switches.tell(); });
  expect(screen.getByText(HOME.old)).toBeTruthy();
});
it.each(["broken", "newer", "closed"] as const)("the library was %s", async (trouble) => {
  const app = await pretendApp();
  app.store.trouble = trouble;
  await home(app);
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(screen.getByText(STORE[trouble])).toBeTruthy();
});

it.each([false, true])("the self-check is in a test build only: %p", async (test) => {
  mockBuild.test = test;
  await home();
  expect(screen.queryAllByRole("button", { name: HOME.selfCheck })).toHaveLength(test ? 1 : 0);
});

it("no name is cut off, and everything that can be tapped is large enough", async () => {
  await home(await visitor());
  await waitFor(() => expect(screen.getAllByRole("button").length).toBeGreaterThan(8));
  for (const one of screen.getAllByRole("button")) expect(Number(StyleSheet.flatten(one.props["style"]).minHeight)).toBeGreaterThanOrEqual(48);
  expect(JSON.stringify(screen.toJSON())).not.toContain("numberOfLines");
});
