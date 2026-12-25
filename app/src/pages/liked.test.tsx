// "Liked songs", and with it everything that all three lists of stored songs share: tests 20, 24, 40 and 41 of HANDOVER-APP.md as far as they
// concern it, the search inside a list, and a thousand songs.
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import type { Kept } from "../contracts.ts";
import { ARTIST_SONGS, pictures, pretendApp, type PretendApp, ROW, show } from "../test/pretend.tsx";
import { LikedPage } from "./liked.tsx";

const GONE: Kept = { key: "a:9999", title: "Old Song", singers: ["Zeba", "Yash"], film: "Old Film", year: 1999, language: "hi" };
/** Songs that are not in our small list: "Song 1" to "Song 1000" */
const many = (count: number): Kept[] => Array.from({ length: count }, (_, i) => ({ key: `a:${50_000 + i}`, title: `Song ${i + 1}`, singers: [i % 2 ? "Asha" : "Bela"], film: `Film ${Math.floor(i / 10) + 1}`, year: 1990 + (i % 30), language: "hi" }));

let app: PretendApp;
beforeEach(async () => { app = await pretendApp(); });

const page = async (songs: Kept[]) => {
  app.store.liked = songs;
  const shown = await show(<LikedPage />, "/liked", app);
  await screen.findByRole("header", { name: "Liked songs" });
  return shown;
};
const tap = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
/** The titles of the rows, from top to bottom */
const titles = () => screen.queryAllByRole("button", { name: /^(Song \d+|First Song|Duet|Old Song|Own Song|Night Song|Morning Song)(,|$)/ }).map((row) => String(row.props["accessibilityLabel"]).split(",")[0]);
const search = (text: string) => fireEvent.changeText(screen.getByLabelText("Search in Liked songs"), text);

describe("liked songs", () => {
  it("stand there newest first, with their number, and a tap opens the page of a song", async () => {
    const { at } = await page([app.songs.kept(ROW.duet), app.songs.kept(ROW.first)]);
    expect(await screen.findByText("2 songs, newest first")).toBeTruthy();
    expect(titles()).toEqual(["Duet", "First Song"]);
    expect(screen.getByRole("button", { name: "Share Liked songs" })).toBeTruthy();
    await tap(/^First Song/);
    expect(at()).toBe("/song/1001?from=list");
  });

  it("have friendly words and a way on while there are none", async () => {
    const { at } = await page([]);
    expect(await screen.findByText("No liked songs yet. Tap the heart of a song and it stays here.")).toBeTruthy();
    await tap("Find a song");
    expect(at()).toMatch(/^\/search/);
  });

  it("follow the heart: a new one comes to the top, and one without a heart is gone", async () => {
    await page([app.songs.kept(ROW.first)]);
    await act(() => app.store.like(app.songs.kept(ROW.duet)));
    expect(await screen.findByText("2 songs, newest first")).toBeTruthy();
    expect(titles()).toEqual(["Duet", "First Song"]);
    await act(() => app.store.unlike("a:1001"));
    expect(await screen.findByText("1 song")).toBeTruthy();
    expect(titles()).toEqual(["Duet"]);
  });

  it("stay readable when a song has left our list, and its page opens (test 20)", async () => {
    const { at } = await page([GONE, app.songs.kept(ROW.first)]);
    expect((await screen.findByRole("button", { name: /^Old Song/ })).props["accessibilityLabel"]).toBe("Old Song, Old Film, Zeba, 1999, Liked");
    await tap(/^Old Song/);
    expect(at()).toBe("/song/9999?from=list");
  });

  it("are readable before the songs are open, and get their colours and facts then", async () => {
    const { lib } = app.songs;
    const liked = app.songs.kept(ROW.duet);
    app.songs.lib = null;
    await page([liked]);
    expect(await screen.findByRole("button", { name: /^Duet, Small Album, Bela, 2005/ })).toBeTruthy();
    await act(() => { app.songs.lib = lib; app.songs.tell(); });
    expect(screen.getByRole("button", { name: /^Duet, Small Album, Bela, 2005/ })).toBeTruthy();
  });

  it("show nothing of Apple's and ask Apple nothing, also while clips are switched on (test 24)", async () => {
    app.switches.clips = true;
    const asked = jest.spyOn(globalThis, "fetch");
    await page([app.songs.kept(ROW.duet), app.songs.kept(ROW.first), GONE]);
    await screen.findByText("3 songs, newest first");
    expect([app.clips.wanted, asked.mock.calls]).toEqual([[], []]);
    expect(new Set(pictures())).toEqual(new Set(["patterns"])); // the app's own, on the tiles
    const words = (one: unknown): string[] => (typeof one === "string" ? [one] : Array.isArray(one) ? one.flatMap(words) : []);
    const drawn = screen.container.queryAll(({ type }) => type !== "Image").flatMap(({ type, props, children }) => [type, ...words(children), ...Object.values(props).flatMap(words), ...words(Object.values(props["source"] ?? {}))]).join("\n");
    expect(drawn).toContain("Old Song");
    expect(drawn).not.toMatch(/image|apple|mzstatic|https?:/i);
    expect(screen.queryByRole("button", { name: /clip/i })).toBeNull();
  });
});

describe("search inside the list", () => {
  it("is there from ten songs on", async () => {
    await page(many(9));
    await screen.findByText("9 songs, newest first");
    expect(screen.queryByLabelText("Search in Liked songs")).toBeNull();
    await act(() => app.store.like(GONE));
    expect(await screen.findByLabelText("Search in Liked songs")).toBeTruthy();
  });

  it("finds by title, film or singer, says how many, and opens a song from there", async () => {
    const { at } = await page([...many(30), GONE]);
    await screen.findByText("31 songs, newest first");
    await search("old film");
    expect(titles()).toEqual(["Old Song"]);
    expect(screen.getByText("1 of 31 songs")).toBeTruthy();
    await search("jeba");
    expect(titles()).toEqual(["Old Song"]);
    await search("song 7");
    expect(titles()).toEqual(["Song 7"]);
    await search("asha");
    expect(screen.getByText("15 of 31 songs")).toBeTruthy();
    await search("yash");
    await tap(/^Old Song/);
    expect(at()).toBe("/song/9999?from=list");
  });

  it("says when nothing fits, leads to the search for all songs, and can be cleared", async () => {
    const { at } = await page(many(12));
    await screen.findByText("12 songs, newest first");
    await search("xqzt");
    expect(screen.getByText("No song in this list fits.")).toBeTruthy();
    expect(screen.getByText("0 of 12 songs")).toBeTruthy();
    await tap("Clear the search");
    expect(titles()).toHaveLength(12);
    await search("   "); // spaces alone are no search
    expect(screen.getByText("12 songs, newest first")).toBeTruthy();
    await search("xqzt");
    await tap("Search all songs");
    expect(at()).toMatch(/^\/search/);
  });
});

describe("a thousand songs", () => {
  it("open at once: only the first rows are drawn, and the others when somebody scrolls", async () => {
    await page(many(1000));
    expect(await screen.findByText("1,000 songs, newest first")).toBeTruthy();
    expect(titles()[0]).toBe("Song 1");
    expect(titles().length).toBeLessThan(40);
    const long = screen.getByRole("header", { name: "Liked songs" });
    let list = long.parent;
    while (list && !list.props["onScroll"]) list = list.parent;
    if (!list) throw new Error("the page does not scroll");
    const [row, height] = [64, 700];
    /** Tells the list how high its rows are, as a phone does after it has drawn them */
    const measure = async () => {
      for (const cell of screen.container.queryAll((one) => typeof one.props["onLayout"] === "function" && one !== list)) {
        const place = cell.queryAll((one) => /^Song \d+,/.test(String(one.props["accessibilityLabel"])));
        if (place.length !== 1) continue;
        const y = Number(/\d+/.exec(String(place[0]?.props["accessibilityLabel"]))?.[0]) * row;
        await fireEvent(cell, "layout", { nativeEvent: { layout: { x: 0, y, width: 360, height: row } } });
      }
    };
    await fireEvent(list, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
    await fireEvent(list, "contentSizeChange", 360, 1000 * row);
    for (let y = 0; y <= 4000; y += 400) {
      await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y }, contentSize: { width: 360, height: 1000 * row }, layoutMeasurement: { width: 360, height } } });
      await act(() => { jest.advanceTimersByTime(100); });
      await measure();
    }
    expect(titles()).toContain("Song 30");
    expect(titles().length).toBeLessThan(300);
  });

  it("are searched as fast as somebody types", async () => {
    await page(many(1000));
    await screen.findByText("1,000 songs, newest first");
    await search("film 100");
    expect(titles()).toEqual(Array.from({ length: 10 }, (_, i) => `Song ${991 + i}`));
    expect(screen.getByText("10 of 1,000 songs")).toBeTruthy();
  });
});

describe("artist songs among them", () => {
  const mixed = () => {
    app.artists.songs = ARTIST_SONGS;
    const [own, night] = ARTIST_SONGS.map((song) => app.artists.kept(song));
    if (!own || !night) throw new Error("no artist songs");
    return [app.songs.kept(ROW.first), night, app.songs.kept(ROW.duet), own];
  };

  it("a tap plays one, and then those that stand below it, also out of a search (test 40)", async () => {
    app.player.on = true;
    await page([...mixed(), ...many(10)]);
    await screen.findByText("14 songs, newest first");
    await tap(/^Night Song/);
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title)]).toEqual(["Night Song", ["Own Song"]]);
    await search("night");
    await tap(/^Night Song/);
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title)]).toEqual(["Night Song", ["Own Song"]]);
  });

  it("Play takes only them", async () => {
    app.player.on = true;
    await page(mixed());
    await tap("Play");
    expect([app.player.now?.title, app.player.queue.map(({ title }) => title)]).toEqual(["Night Song", ["Own Song"]]);
  });

  it("without the player there is no Play, and such a song says that it is not there (test 41)", async () => {
    const { at } = await page(mixed().map((song) => song));
    app.artists.songs = [];
    await act(() => app.artists.tell());
    expect(screen.queryByRole("button", { name: "Play" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Shuffle" })).toBeNull();
    await tap("Own Song, No longer available, Liked");
    expect([app.player.now, at()]).toEqual([null, "/artist-song/test000001?from=list"]);
  });
});
