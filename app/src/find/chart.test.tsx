// "Lately on Apple's India chart": the whole list, and the ways to it from Home and Search.
import { describe, expect, it } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { ListPage } from "../pages/list.tsx";
import { SearchPage } from "../pages/search.tsx";
import { addChart, type ChartSong, openLibrary } from "../shared.ts";
import { CHART_SONG, FILE, pretendApp, show } from "../test/pretend.tsx";
import { FIND, LIST, WORDS } from "../texts.ts";
import { AllOfChart, chartNote } from "./chart.tsx";

const song = (id: number, title: string): ChartSong => ({ ...CHART_SONG, id, title });
/** The latest chart first. 1007 and 1001 are songs that our list has already */
const CHART = [song(2001, "New One"), song(1007, "Tamil Song"), song(2002, "New Two"), song(1001, "First Song")];
const DAY = 24 * 3_600_000;

/** An answer of our server that the phone has kept. added: so many of its songs are in our list by now */
async function charted(songs = CHART, at = Date.now(), added = songs) {
  const app = await pretendApp();
  app.store.settings.set("chart", JSON.stringify({ at, songs }));
  addChart(app.songs.lib!, added);
  return app;
}
const titles = () => screen.getAllByRole("button").flatMap(({ props }) => {
  const label = String(props["accessibilityLabel"]);
  return label === WORDS.back || label.startsWith("More for") ? [] : [label.split(", ")[0]];
});

describe("the list", () => {
  it("has the songs of the latest chart first, also those that we had before", async () => {
    const { at } = await show(<ListPage />, "/list?chart=india", await charted());
    expect(screen.getByRole("header").props["children"]).toBe(FIND.chart);
    expect(titles()).toEqual(["New One", "Tamil Song", "New Two", "First Song"]);
    expect(screen.getByText("4 songs, the latest chart first")).toBeTruthy();
    expect(screen.queryByText(/best known/)).toBeNull();
    await fireEvent.press(screen.getByText("New Two"));
    expect(at()).toBe("/song/2002?from=list");
  });

  it("grows while songs come, and nothing that is there moves", async () => {
    const app = await charted(CHART, Date.now(), CHART.slice(2, 3));
    await show(<ListPage />, "/list?chart=india", app);
    expect(titles()).toEqual(["Tamil Song", "New Two", "First Song"]);
    addChart(app.songs.lib!, CHART);
    await act(() => app.songs.tell());
    expect(titles()).toEqual(["Tamil Song", "New Two", "First Song", "New One"]);
    // A newer answer, without a song that has left the chart
    await act(() => app.store.set("chart", JSON.stringify({ at: Date.now(), songs: [song(1002, "Second Song"), ...CHART.slice(0, 3)] })));
    expect(titles()).toEqual(["Tamil Song", "New Two", "First Song", "New One", "Second Song"]);
  });

  it("shows the same songs after a change to a newer song list with other rows", async () => {
    const app = await charted();
    await show(<ListPage />, "/list?chart=india", app);
    const lib = await openLibrary({ ...structuredClone(FILE), version: "1111111111", songs: FILE.songs.toReversed() });
    addChart(lib, CHART);
    app.songs.lib = lib;
    await act(() => app.songs.tell());
    expect(titles()).toEqual(["New One", "Tamil Song", "New Two", "First Song"]);
  });

  it("says how old it is, if it is not from today", async () => {
    const at = Date.now() - 5 * DAY;
    await show(<ListPage />, "/list?chart=india", await charted(CHART, at));
    expect(screen.getByText(chartNote(at, "")!)).toBeTruthy();
    expect(chartNote(at, "about")).toMatch(/^As it was on \d+ [A-Z][a-z]+$/);
    expect(chartNote(Date.now(), "about")).toBe("about");
  });

  it.each([
    ["nothing", undefined], ["an old answer", JSON.stringify({ at: Date.now() - 40 * DAY, songs: CHART })], ["broken text", "{"],
    ["nonsense", JSON.stringify({ at: Date.now(), songs: [null, 7, { id: "x" }, { id: 5, title: "" }] })],
  ])("with %s kept, it says so in friendly words", async (_, kept) => {
    const app = await pretendApp();
    if (kept) app.store.settings.set("chart", kept);
    const { at } = await show(<ListPage />, "/list?chart=india", app);
    expect(await screen.findByText(FIND.noChart)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: LIST.search }));
    expect(at()).toBe("/search?type=1");
  });
});

describe("the ways to it", () => {
  it("\"All\" beside the street on Home, which tells a screen reader what all of it is", async () => {
    const { at } = await show(<AllOfChart />, "/");
    expect(screen.getByText(WORDS.all)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: FIND.allOnChart }));
    expect(at()).toBe("/list?chart=india");
  });

  it("at the end of Search before typing, once there are such songs", async () => {
    const app = await pretendApp();
    const { at } = await show(<SearchPage />, "/search", app);
    expect(screen.queryByText(FIND.chart)).toBeNull();
    await act(() => app.store.set("chart", JSON.stringify({ at: Date.now(), songs: CHART })));
    await fireEvent.press(screen.getByRole("button", { name: FIND.chart }));
    expect(at()).toBe("/list?chart=india");
  });
});
