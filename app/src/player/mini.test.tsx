// The mini-player above the tabs: tests 36, 38 and 41 as far as they can be seen in it
import { expect, it } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { ARTIST_SONGS, pretendApp, show } from "../test/pretend.tsx";
import { MiniPlayer } from "./mini.tsx";
import { keyOf } from "./parts.tsx";

const ALL = ARTIST_SONGS.map(keyOf);
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));

async function mini(on = true, first: number | null = 0) {
  const app = await pretendApp();
  app.artists.songs = ARTIST_SONGS;
  app.player.on = on;
  if (first !== null) app.player.play(ALL, ALL[first]);
  return show(<MiniPlayer />, "/", app);
}

it("is not there while the player is switched off, and not before the first song was started", async () => {
  await mini(false);
  expect(screen.queryByLabelText("Now playing")).toBeNull();
  await screen.unmount();
  const { app } = await mini(true, null);
  expect(screen.queryByLabelText("Now playing")).toBeNull();
  await act(async () => { app.player.play(ALL); });
  expect(screen.getByLabelText("Now playing")).toBeTruthy();
});

it("shows the song and its artist, and pauses, goes on and goes to the next song", async () => {
  const { app } = await mini();
  expect(screen.getByText("Own Song")).toBeTruthy();
  expect(screen.getByText("Farah")).toBeTruthy();
  await press("Pause");
  expect(app.player.now?.playing).toBe(false);
  await press("Play");
  expect(app.player.now?.playing).toBe(true);
  await press("Next song");
  expect(screen.getByText("Night Song")).toBeTruthy();
});

it("a tap on the song opens the player", async () => {
  const { at } = await mini();
  await press("Open the player: Own Song by Farah");
  expect(at()).toBe("/player");
});

it("at the end of the queue there is no next song, unless all of them repeat", async () => {
  const { app } = await mini(true, 2);
  expect(button("Next song")).toBeDisabled();
  await act(async () => { app.player.setRepeat("all"); });
  expect(button("Next song")).toBeEnabled();
});

it("has a line that grows with the song. It stays empty while nobody knows how long the song is", async () => {
  const { app } = await mini();
  const far = () => screen.getByTestId("far");
  expect(far()).toHaveStyle({ width: "0%" });
  await act(async () => { app.player.seek(45); });
  expect(far()).toHaveStyle({ width: "25%" });
  await act(async () => { app.player.now = { ...app.player.now!, at: 500 }; app.player.tell(); });
  expect(far()).toHaveStyle({ width: "100%" });
  await act(async () => { app.player.now = { ...app.player.now!, length: 0 }; app.player.tell(); });
  expect(far()).toHaveStyle({ width: "0%" });
});

it("a song that fails says so, and its button tries again", async () => {
  const { app } = await mini();
  await act(async () => { app.player.now = { ...app.player.now!, playing: false, error: "Could not play this song. Check your connection." }; app.player.tell(); });
  expect(screen.getByText("Could not play this song. Check your connection.")).toBeTruthy();
  await press("Try again");
  expect(app.player.now).toMatchObject({ playing: true, error: "" });
});

it("a screen reader hears that the song is still on its way", async () => {
  const { app } = await mini();
  await act(async () => { app.player.now = { ...app.player.now!, waiting: true }; app.player.tell(); });
  expect(screen.getByRole("button", { name: "Pause", busy: true })).toBeTruthy();
});
