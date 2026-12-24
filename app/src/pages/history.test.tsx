// "History", with the real store on the database for tests: test 23 of HANDOVER-APP.md, and clearing it after a second question.
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import type { Kept } from "../contracts.ts";
import { openStore } from "../store/store.ts";
import { pretendApp, ROW, show } from "../test/pretend.tsx";
import { HistoryPage } from "./history.tsx";

jest.mock("expo-sqlite", () => require("../test/sqlite.ts"));

const song = (n: number): Kept => ({ key: `a:${50_000 + n}`, title: `Song ${n}`, singers: ["Asha"], film: "", year: 2001, language: "hi" });
const tap = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));
const titles = () => screen.queryAllByRole("button", { name: /^(Song \d+|First Song|Duet)(,|$)/ }).map((row) => String(row.props["accessibilityLabel"]).split(",")[0]);

/** An app whose store is the real one */
async function real() {
  let time = Date.UTC(2027, 0, 1);
  const store = await openStore(":memory:", () => time++);
  return { app: await pretendApp({ store }), store };
}

describe("the history", () => {
  it("has the last 200 songs, newest first, and opens them (test 23)", async () => {
    const { app, store } = await real();
    for (let n = 1; n <= 205; n++) await store.heard(song(n));
    await store.heard(song(100)); // once more: it moves to the top
    const { at } = await show(<HistoryPage />, "/history", app);
    expect(await screen.findByText("200 songs, newest first")).toBeTruthy();
    expect(titles().slice(0, 3)).toEqual(["Song 100", "Song 205", "Song 204"]);
    await fireEvent.changeText(screen.getByLabelText("Search in History"), "song 6");
    expect(titles()).toEqual(["Song 69", "Song 68", "Song 67", "Song 66", "Song 65", "Song 64", "Song 63", "Song 62", "Song 61", "Song 60", "Song 6"]);
    await tap(/^Song 66/);
    expect(at()).toBe("/song/50066?from=list");
  });

  it("is cleared only after a second question, and only the history (test 23)", async () => {
    const { app, store } = await real();
    await store.heard(song(1));
    await store.heard(app.songs.kept(ROW.first));
    await store.like(song(1));
    const id = await store.makePlaylist("Night");
    await store.addTo(id, song(1));
    app.visit.memory = { ...app.visit.memory, visit: [ROW.first] };
    await show(<HistoryPage />, "/history", app);
    await screen.findByText("2 songs, newest first");

    await tap("Clear history");
    expect(screen.getByRole("header", { name: "Clear your history?" })).toBeTruthy();
    await tap("Cancel");
    expect([titles(), app.visit.rows]).toEqual([["First Song", "Song 1"], [ROW.first]]);

    await tap("Clear history");
    const yes = screen.getAllByRole("button", { name: "Clear history" }).at(-1);
    if (!yes) throw new Error("no second question");
    await fireEvent.press(yes);
    expect(await screen.findByText("Nothing here yet. Every song you open will be listed here.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear history" })).toBeNull(); // nothing left to clear
    expect([await store.history(), app.visit.rows]).toEqual([[], []]);
    expect([store.isLiked("a:50001"), (await store.playlist(id))?.songs.length]).toEqual([true, 1]);
  });

  it("says so when the phone cannot clear it, and keeps the visit too", async () => {
    const { app, store } = await real();
    await store.heard(song(1));
    app.visit.memory = { ...app.visit.memory, visit: [ROW.first] };
    await show(<HistoryPage />, "/history", app);
    await screen.findByText("1 song");
    store.clearHistory = async () => { throw new Error("database or disk is full"); };
    await tap("Clear history");
    await fireEvent.press(screen.getAllByRole("button", { name: "Clear history" }).at(-1)!);
    expect(await screen.findByText("That did not work. Perhaps the phone is full.")).toBeTruthy();
    expect([titles(), app.visit.rows]).toEqual([["Song 1"], [ROW.first]]);
  });

  it("has friendly words and a way on while it is empty, and grows while it is open", async () => {
    const { app, store } = await real();
    const { at } = await show(<HistoryPage />, "/history", app);
    expect(await screen.findByText("Nothing here yet. Every song you open will be listed here.")).toBeTruthy();
    expect(screen.getByText("0 songs")).toBeTruthy();
    await act(() => store.heard(app.songs.kept(ROW.duet)));
    expect(await screen.findByText("1 song")).toBeTruthy();
    expect(titles()).toEqual(["Duet"]);
    await act(() => store.clearHistory());
    await tap(/^Find a song$/);
    expect(at()).toMatch(/^\/search/);
  });
});
