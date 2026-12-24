import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Profiler } from "react";
import { Text } from "react-native";
import type { Kept } from "../contracts.ts";
import { ARTIST_SONGS, pretendApp, ROW, show } from "../test/pretend.tsx";
import { SongRow } from "./row.tsx";

const FACTS = ["Big Film", "Asha", "2001"];

it("has the title, the facts and a label with all of it, and a tap opens the song", async () => {
  const app = await pretendApp();
  const open = jest.fn();
  await show(<SongRow song={app.songs.kept(ROW.first)} facts={FACTS} wall={0} onPress={open} />, "/", app);
  expect(screen.getByText("First Song")).toBeTruthy();
  expect(screen.getByText("Big Film · Asha · 2001")).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "First Song, Big Film, Asha, 2001" }));
  expect(open).toHaveBeenCalledTimes(1);
});

it("says that a song is explicit, and that it is liked", async () => {
  const app = await pretendApp();
  const song = app.songs.kept(ROW.sameAlbum);
  await show(<SongRow song={song} facts={["Asha"]} wall={0} onPress={() => {}} />, "/", app);
  expect(screen.getByRole("button", { name: "Album Song, Asha, Explicit" })).toBeTruthy();
  await act(async () => { await app.store.like(song); });
  expect(screen.getByRole("button", { name: "Album Song, Asha, Explicit, Liked" })).toBeTruthy();
  await act(async () => { await app.store.unlike(song.key); });
  expect(screen.queryByRole("button", { name: /Liked/ })).toBeNull();
});

it("knows an artist song, and a song that has left our list", async () => {
  const app = await pretendApp();
  app.artists.songs = ARTIST_SONGS.map((song) => ({ ...song, explicit: true }));
  const gone: Kept = { key: "a:77", title: "Gone", singers: [], film: "", year: 0, language: "" };
  await show(<>
    <SongRow song={app.artists.kept(ARTIST_SONGS[0]!)} facts={["Farah"]} wall={0} onPress={() => {}} />
    <SongRow song={gone} facts={[]} wall={0} onPress={() => {}} />
  </>, "/", app);
  expect(screen.getByRole("button", { name: "Own Song, Farah, Explicit" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Gone" })).toBeTruthy();
});

it("opens its menu with the button and with a long press. The lines of the page are in it", async () => {
  const app = await pretendApp();
  const out = jest.fn();
  await show(<SongRow song={app.songs.kept(ROW.first)} facts={FACTS} wall={0} onPress={() => {}} extra={[{ label: "Remove from playlist", onPress: out }]} />, "/", app);
  await fireEvent.press(screen.getByRole("button", { name: "More for First Song" }));
  await fireEvent.press(screen.getByRole("button", { name: "Remove from playlist" }));
  expect(out).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Close" })).toBeNull();
  await fireEvent(screen.getByRole("button", { name: /^First Song/ }), "longPress");
  expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
});

it("can have a button of its own in place of the menu", async () => {
  const app = await pretendApp();
  await show(<SongRow song={app.songs.kept(ROW.first)} facts={FACTS} wall={0} onPress={() => {}} right={<Text>Add</Text>} />, "/", app);
  expect(screen.getByText("Add")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /^More/ })).toBeNull();
});

it("a like draws the row of that song again, and no other one", async () => {
  const app = await pretendApp();
  const drawn: string[] = [];
  const rows = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((row) => app.songs.kept(row));
  await show(<>{rows.map((song) => <Profiler key={song.key} id={song.key} onRender={(id) => { drawn.push(id); }}><SongRow song={song} facts={[]} wall={0} onPress={() => {}} /></Profiler>)}</>, "/", app);
  drawn.length = 0;
  await act(async () => { await app.store.like(rows[4]!); });
  expect(new Set(drawn)).toEqual(new Set([rows[4]!.key]));
});
