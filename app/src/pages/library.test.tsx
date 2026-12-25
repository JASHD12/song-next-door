// The first page of the Library: what stands on it, new playlists with every kind of name, and the real store on the database for tests.
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { openStore } from "../store/store.ts";
import { pretendApp, type PretendApp, ROW, show } from "../test/pretend.tsx";
import { LibraryPage } from "./library.tsx";

jest.mock("expo-sqlite", () => require("../test/sqlite.ts"));

let app: PretendApp;
beforeEach(async () => {
  let time = Date.UTC(2027, 0, 1);
  app = await pretendApp({ store: await openStore(":memory:", () => time++) });
});

const tap = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const page = async () => {
  const shown = await show(<LibraryPage />, "/library", app);
  await screen.findByRole("header", { name: "Playlists" });
  return shown;
};
const names = async () => (await app.store.playlists()).map(({ name }) => name);
/** Opens the panel and types a name */
const typing = async (name: string) => {
  await tap("New playlist");
  await fireEvent.changeText(screen.getByLabelText("Name"), name);
};

describe("the library", () => {
  it("has friendly words and a way on while it is empty", async () => {
    const { at } = await page();
    expect(screen.getByRole("header", { name: "Your songs" })).toBeTruthy();
    expect(screen.getByText("Nothing here yet. Tap the heart of a song and it stays here.")).toBeTruthy();
    expect(screen.getByText("Put songs together for a journey, a wedding or a rainy day.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Liked songs, No songs yet" })).toBeTruthy();
    await tap("Find a song");
    expect(at()).toMatch(/^\/search/);
  });

  it.each([["Liked songs, No songs yet", "/liked"], ["History, The songs you opened", "/history"], ["Settings", "/settings"]])("%s leads to %s", async (name, address) => {
    const { at } = await page();
    await tap(name);
    expect(at()).toBe(address);
  });

  it("follows the store: number of liked songs, playlists newest first with theirs", async () => {
    const { at } = await page();
    await act(async () => {
      for (const row of [ROW.first, ROW.duet]) await app.store.like(app.songs.kept(row));
      const day = await app.store.makePlaylist("Day");
      await app.store.makePlaylist("Night");
      await app.store.addTo(day, app.songs.kept(ROW.first));
    });
    expect(await screen.findByRole("button", { name: "Liked songs, 2 songs" })).toBeTruthy();
    expect(screen.queryByText(/Nothing here yet/)).toBeNull();
    const lines = screen.getAllByRole("button", { name: /^(Day|Night), / }).map((line) => line.props["accessibilityLabel"]);
    expect(lines).toEqual(["Night, No songs yet", "Day, 1 song"]);
    await tap("Day, 1 song");
    expect(at()).toBe("/playlist/1");
  });
});

describe("a new playlist", () => {
  it("gets a name and opens", async () => {
    const { at } = await page();
    await typing("  Night   drive ");
    await tap("Save");
    await waitFor(() => expect(at()).toBe("/playlist/1"));
    expect(await names()).toEqual(["Night drive"]);
  });

  it("two quick taps on Save make one", async () => {
    const { at } = await page();
    await typing("Night");
    const save = screen.getByRole("button", { name: "Save" });
    await act(async () => { for (let i = 0; i < 2; i++) save.props["onClick"]({ nativeEvent: {}, stopPropagation() {} }); });
    await waitFor(() => expect(at()).toBe("/playlist/1"));
    expect(await names()).toEqual(["Night"]);
  });

  it("spaces alone are no name, and Close makes nothing", async () => {
    await page();
    await typing(" \n\t  ");
    expect(screen.getByRole("button", { name: "Save" }).props["accessibilityState"].disabled).toBe(true);
    await fireEvent(screen.getByLabelText("Name"), "submitEditing");
    await tap("Close");
    expect(await names()).toEqual([]);
  });

  it("takes quotes, 300 letters, and the same name twice", async () => {
    const { at } = await page();
    const quotes = `Bob's "best"; DROP TABLE songs; -- <b>`;
    const long = "Long name ".repeat(30).trim(); // 299 letters
    for (const [i, name] of [quotes, long, quotes].entries()) {
      await typing(name);
      if (i === 2) expect(await screen.findByText("You already have a playlist with this name.")).toBeTruthy();
      await tap("Save");
      await waitFor(() => expect(at()).toBe(`/playlist/${i + 1}`));
      const { router } = require("expo-router") as typeof import("expo-router");
      await act(() => router.back());
    }
    expect(await names()).toEqual([quotes, long, quotes]);
    expect(await screen.findAllByRole("button", { name: `${quotes}, No songs yet` })).toHaveLength(2);
    expect(screen.getByText(long)).toBeTruthy(); // in full
  });

  it("a name of signs that take two characters is never cut in half", async () => {
    const { at } = await page();
    await typing("🎵".repeat(200)); // 400 characters as the phone counts them
    await tap("Save");
    await waitFor(() => expect(at()).toBe("/playlist/1"));
    expect((await names())[0]).toMatch(/^(🎵)+$/u);
  });

  it("says when the phone could not store it, and can be tried again", async () => {
    const { at } = await page();
    const make = jest.spyOn(app.store, "makePlaylist").mockRejectedValueOnce(new Error("database or disk is full"));
    await typing("Night");
    await tap("Save");
    expect(await screen.findByText("That did not work. Perhaps the phone is full.")).toBeTruthy();
    await tap("Save");
    await waitFor(() => expect(at()).toBe("/playlist/1"));
    expect(await names()).toEqual(["Night"]);
    expect(make).toHaveBeenCalledTimes(2);
  });
});
