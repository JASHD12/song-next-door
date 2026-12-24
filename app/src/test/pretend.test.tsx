import { expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { FILE as SITE_FILE, ROW as SITE_ROW } from "../../../site/test/small.ts";
import { useApp, useWatch } from "../app-context.tsx";
import type { App } from "../contracts.ts";
import { openList, openSong } from "../go.ts";
import { addChart, reasonText } from "../shared.ts";
import { PretendDisk } from "./disk.ts";
import { ARTIST_SONGS, CHART_SONG, FILE, pretendApp, ROW, show } from "./pretend.tsx";

it("the made-up songs are those of the website's tests", () => expect([FILE, ROW]).toEqual([SITE_FILE, SITE_ROW]));

it("a page is drawn inside the app, draws again after a change, and its ways lead on", async () => {
  let drawn = 0;
  function Page() {
    const { store, songs } = useApp();
    useWatch(store, songs);
    drawn++;
    const song = songs.kept(ROW.first);
    return (
      <>
        <Text>{store.isLiked(song.key) ? "a heart" : "no heart"}</Text>
        <Pressable accessibilityLabel="like" onPress={() => void store.like(song)} />
        <Pressable accessibilityLabel="song" onPress={() => openSong(song.key, "search")} />
        <Pressable accessibilityLabel="artist song" onPress={() => openSong("o:test000001", "search")} />
        <Pressable accessibilityLabel="film" onPress={() => openList({ film: "Big Film", of: 1001 })} />
        <Pressable accessibilityLabel="singer" onPress={() => openList({ singer: "Asha & Co" })} />
      </>
    );
  }
  const { app, at } = await show(<Page />, "/search");
  expect([at(), drawn]).toEqual(["/search", 1]);
  expect(screen.getByText("no heart")).toBeTruthy();
  await fireEvent.press(screen.getByLabelText("like"));
  expect(screen.getByText("a heart")).toBeTruthy();
  expect(drawn).toBe(2);
  app.store.liked = [];
  await act(() => app.store.tell());
  expect(screen.getByText("no heart")).toBeTruthy();

  await fireEvent.press(screen.getByLabelText("song"));
  expect(at()).toBe("/song/1001?from=search");
});

it("a change between drawing and watching is not lost, and a page that is gone is not drawn any more", async () => {
  const app = await pretendApp();
  const states: boolean[] = [];
  const Page = () => {
    const { store } = useApp();
    useWatch(store);
    states.push(store.isLiked("a:1001"));
    if (states.length === 1) void Promise.resolve().then(() => store.like(app.songs.kept(ROW.first)));
    return null;
  };
  await show(<Page />, "/", app);
  expect(states.at(-1)).toBe(true);
  await screen.unmount();
  const before = states.length;
  await app.store.unlike("a:1001");
  expect(states.length).toBe(before);
});

it("useApp() outside of the app says so", async () => {
  const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
  const { render } = require("@testing-library/react-native") as typeof import("@testing-library/react-native");
  const Lost = () => { useApp(); return null; };
  await expect(render(<Lost />)).rejects.toThrow("AppProvider");
  quiet.mockRestore();
});

it("the pretend parts work together: a visit with cards and votes, a library, clips and artist songs", async () => {
  const app: App = await pretendApp();
  const { store, songs, visit } = app;
  visit.opened(ROW.first, "search");
  const { cards, real } = await visit.deal();
  expect([cards.length, real]).toEqual([5, true]);
  expect(cards.map((card) => songs.lib && reasonText(songs.lib, card)).filter(Boolean)).toHaveLength(5);
  visit.liked(cards[0]?.row ?? -1);
  visit.skipped(cards[1]?.row ?? -1);
  expect([(await store.history()).length, (await store.likes()).length, (await store.skips()).length, visit.rows.length]).toEqual([1, 1, 1, 2]);
  expect(songs.find("asha").singers).toEqual(["Asha"]);
  expect(songs.find("big").films).toEqual([{ name: "Big Film", of: 1001 }]);
  expect(songs.lib && addChart(songs.lib, [CHART_SONG])).toEqual([9]);
  expect(songs.find("chart song").songs[0]).toBe(9);

  const night = await store.makePlaylist("Night");
  for (const row of [ROW.first, ROW.duet, ROW.tamil, ROW.first]) await store.addTo(night, songs.kept(row));
  await store.move(night, "a:1007", 0);
  expect((await store.playlist(night))?.songs.map((song) => song.title)).toEqual(["Tamil Song", "First Song", "Duet"]);
  expect((await store.playlists()).map(({ name, count }) => [name, count])).toEqual([["Night", 3]]);
  expect([await store.restore("something else"), await store.restore(await store.save())]).toEqual([false, true]);
});

it("clips and artist songs are off until a test switches them on", async () => {
  const app = await pretendApp();
  app.clips.want([1001]);
  expect([app.clips.track(1001), app.player.on, app.artists.songs]).toEqual([undefined, false, []]);
  app.switches.clips = true;
  expect(app.clips.track(1001)?.link).toBe("https://music.apple.com/in/song/1001");
  app.artists.songs = ARTIST_SONGS;
  app.player.play(["a:1001", "o:test000001", "o:test000002", "o:test000003"], "o:test000002");
  expect([app.player.now?.title, app.player.queue.map((song) => song.title)]).toEqual(["Night Song", ["Morning Song"]]);
  app.player.next();
  app.player.next();
  expect([app.player.now?.title, app.player.now?.playing]).toEqual(["Morning Song", false]);
});

it("the pretend cache folder", async () => {
  const disk = new PretendDisk();
  await disk.write("next/v1/1.json", "one");
  await disk.write("next/v1/12.json", "twelve");
  await disk.write("next/v2.part/1.json", "new");
  expect([await disk.list("next"), await disk.list("next/v1"), await disk.list("songs")]).toEqual([["v1", "v2.part"], ["1.json", "12.json"], []]);
  await disk.move("next/v2.part", "next/v1");
  expect([...disk.files]).toEqual([["next/v1/1.json", "new"]]);
  await disk.remove("next");
  expect([await disk.read("next/v1/1.json"), await disk.list("next")]).toEqual([null, []]);
  await expect(disk.move("a", "b")).rejects.toThrow("no such file");
});
