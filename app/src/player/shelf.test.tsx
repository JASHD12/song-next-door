// "Full songs by artists" on Home: test 41, and what a tap on a house does
import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Dimensions, StyleSheet } from "react-native";
import { TWICE } from "../parts/taps.ts";
import { ARTIST_SONGS, pretendApp, show } from "../test/pretend.tsx";
import { ArtistShelf } from "./shelf.tsx";

const button = (name: string) => screen.getByRole("button", { name });

async function shelf(on = true, songs = ARTIST_SONGS) {
  const app = await pretendApp();
  app.artists.songs = songs;
  app.player.on = on;
  return show(<ArtistShelf />, "/", app);
}

it("is not there without artist songs, and not while the player is switched off", async () => {
  await shelf(false);
  expect(screen.queryByText("Full songs by artists")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  await screen.unmount();
  const { app } = await shelf(true, []);
  expect(screen.queryByText("Full songs by artists")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
  await act(async () => { app.artists.songs = ARTIST_SONGS; app.artists.tell(); });
  expect(screen.getByRole("header", { name: "Full songs by artists" })).toBeTruthy();
});

it("a tap plays the song, and those after it follow. A second tap pauses it", async () => {
  const { app } = await shelf();
  await fireEvent.press(button("Play Night Song by Farah"));
  expect([app.player.now?.title, app.player.queue.map(({ title }) => title)]).toEqual(["Night Song", ["Morning Song"]]);
  expect(screen.getByRole("button", { name: "Pause Night Song by Farah", selected: true })).toBeTruthy();
  await fireEvent.press(button("Pause Night Song by Farah")); // the second half of a double tap
  expect(app.player.now?.playing).toBe(true);
  await act(async () => { app.player.seek(30); jest.advanceTimersByTime(TWICE); });
  await fireEvent.press(button("Pause Night Song by Farah"));
  expect(app.player.now).toMatchObject({ title: "Night Song", playing: false, at: 30 });
  await act(async () => { jest.advanceTimersByTime(TWICE); });
  await fireEvent.press(button("Play Night Song by Farah"));
  expect(app.player.now).toMatchObject({ title: "Night Song", playing: true, at: 30 });
});

it("after an error, a tap tries again", async () => {
  const { app } = await shelf();
  app.player.play(["o:test000001"]);
  await act(async () => { app.player.now = { ...app.player.now!, playing: false, at: 12, error: "No" }; app.player.tell(); });
  await fireEvent.press(button("Play Own Song by Farah"));
  expect(app.player.now).toMatchObject({ playing: true, at: 12, error: "" });
});

it("says that a song is explicit, and shows our own cover", async () => {
  await shelf(true, [{ ...ARTIST_SONGS[0]!, explicit: true, cover: "own.jpg" }]);
  expect(button("Play Own Song by Farah · Explicit")).toBeTruthy();
  expect(screen.getByText("Own Song")).toBeTruthy();
});

it("its houses are wider with large letters, so that no word of a title breaks", async () => {
  const wide = () => Number(StyleSheet.flatten(button("Play Own Song by Farah").props.style).width);
  const real = Dimensions.get("window");
  for (const [fontScale, width] of [[1, 148], [2, 222]] as const) {
    Dimensions.set({ window: { ...real, fontScale } });
    await shelf();
    expect(wide()).toBe(width);
    await screen.unmount();
  }
  Dimensions.set({ window: real });
});
