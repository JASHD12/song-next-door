// The library of the phone as the record that the website's functions take.
import { expect, it } from "@jest/globals";
import { act, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import type { Kept, Key } from "./contracts.ts";
import { mineOf, useMine } from "./taste.ts";
import { pretendApp, show } from "./test/pretend.tsx";

const song = (key: Key, title: string, ...singers: string[]): Kept => ({ key, title, singers, film: "", year: 2001, language: "hi" });
const [first, second, duet, own] = [song("a:1001", "First Song", "Asha", "Music Man"), song("a:1002", "Second Song", "Bela"), song("a:1004", "Duet", "Bela", "Asha"), song("o:test000001", "Own Song", "Farah")];
/** A song that has left our list, and one without a singer */
const [gone, nobody] = [song("a:4444", "Gone Song", "Hema"), song("a:1006", "Lonely Song")];

it("an empty library gives an empty record", async () => {
  const { store } = await pretendApp();
  expect(await mineOf(store)).toEqual({ agreed: 0, keep: false, small: false, may: "yes", keys: true, likes: [], lately: [], lists: [] });
});

it("likes, history and playlists, each in its order, with our own songs only", async () => {
  const { store } = await pretendApp();
  for (const one of [first, own, gone, second]) await store.like(one);
  for (const one of [nobody, own, duet]) await store.heard(one);
  const [night, empty] = [await store.makePlaylist("Night"), await store.makePlaylist("Empty")];
  for (const one of [second, own, first]) await store.addTo(night, one);

  const mine = await mineOf(store);
  expect(mine.likes).toEqual([{ id: 1002, title: "Second Song", singer: "Bela", at: 0 }, { id: 4444, title: "Gone Song", singer: "Hema", at: 0 }, { id: 1001, title: "First Song", singer: "Asha", at: 0 }]);
  expect(mine.lately).toEqual([{ id: 1004, title: "Duet", singer: "Bela", at: 0 }, { id: 1006, title: "Lonely Song", singer: "", at: 0 }]);
  const [newer, older] = await store.playlists();
  expect(mine.lists.map(({ id, name, made, songs }) => [id, name, made, songs.map((one) => one.id)])).toEqual([[empty, "Empty", newer?.made, []], [night, "Night", older?.made, [1002, 1001]]]);
});

it("takes the times of a store that knows them, and 0 for all others", async () => {
  const { store } = await pretendApp();
  await store.like(first);
  await store.like(second);
  await store.heard(first);
  const mine = await mineOf(Object.assign(store, { times: async () => ({ liked: new Map<Key, number>([["a:1002", 1801476000000]]), heard: new Map<Key, number>([["a:1001", 1801476000005]]) }) }));
  expect([mine.likes.map(({ at }) => at), mine.lately.map(({ at }) => at)]).toEqual([[1801476000000, 0], [1801476000005]]);
});

it("a playlist that is deleted in the same moment is left out", async () => {
  const { store } = await pretendApp();
  const [night, day] = [await store.makePlaylist("Night"), await store.makePlaylist("Day")];
  const mine = await mineOf({ likes: () => store.likes(), history: () => store.history(), playlists: () => store.playlists(), playlist: async (id) => (id === day ? null : store.playlist(id)) });
  expect(mine.lists.map(({ id }) => id)).toEqual([night]);
});

it("useMine() follows the library, and a late answer does not take the place of a newer one", async () => {
  const app = await pretendApp();
  const seen: string[] = [];
  function Page() {
    const mine = useMine();
    const text = mine ? mine.likes.map(({ title }) => title).join(", ") || "none" : "reading";
    if (seen.at(-1) !== text) seen.push(text);
    return <Text>{text}</Text>;
  }
  await show(<Page />, "/", app);
  expect(await screen.findByText("none")).toBeTruthy();
  await act(() => app.store.like(first));
  expect(await screen.findByText("First Song")).toBeTruthy();

  // The next reading hangs, and the one after it does not
  const likes = app.store.likes.bind(app.store);
  let late = () => {};
  app.store.likes = () => new Promise((done) => { late = () => done([]); });
  await act(() => app.store.like(second));
  app.store.likes = likes;
  await act(() => app.store.like(duet));
  expect(await screen.findByText("Duet, Second Song, First Song")).toBeTruthy();
  await act(async () => late());
  expect(screen.getByText("Duet, Second Song, First Song")).toBeTruthy();
  expect(seen).toEqual(["reading", "none", "First Song", "Duet, Second Song, First Song"]);
});
