// Mixes for you: the shelf on Home and the page of a mix, with the real list of songs and a made-up listener.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, cleanup, fireEvent, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import type { Kept, Key } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { HomePage } from "../pages/home.tsx";
import { type Library, MIX_SONGS, type Mix, openLibrary } from "../shared.ts";
import { PhoneSongs } from "../songs/songs.ts";
import { PretendDisk } from "../test/disk.ts";
import { FILE, pretendApp, type PretendApp, PretendSongs, PretendStore, show } from "../test/pretend.tsx";
import { HOME, MIXES, WORDS } from "../texts.ts";
import { MixPage } from "./page.tsx";
import { MixShelf } from "./shelf.tsx";
import { mixesOf } from "./today.ts";

const DAY = 24 * 3600_000;
const NOW = new Date(2026, 11, 24, 10).getTime();
beforeEach(() => { jest.useFakeTimers({ now: NOW }); });

/** A library that knows its times, as the real one does */
class TimedStore extends PretendStore {
  at = { liked: new Map<Key, number>(), heard: new Map<Key, number>() };
  async times() { return this.at; }
  override async like(song: Kept) { this.at.liked.set(song.key, Date.now()); await super.like(song); }
  override async heard(song: Kept) { this.at.heard.set(song.key, Date.now()); await super.heard(song); }
  /** Liked so many days ago, the first one longest ago */
  likedBefore(songs: Kept[], days = 3) {
    songs.forEach((song, i) => this.at.liked.set(song.key, NOW - days * DAY + i));
    this.liked = [...songs].reverse();
  }
}

/** The app with the real songs. Twice with the same store: it was closed and started again */
async function start(store = new TimedStore()) {
  const songs = new PretendSongs(await openLibrary(builtIn()));
  const app = await pretendApp({ store, songs });
  return { app, store, lib: songs.lib! };
}
/** Well known songs in this language since this year */
const known = ({ songs }: Pick<PretendApp, "songs">, code: string, count: number, since = 0) =>
  songs.lib!.shop.popular(code).filter((row) => songs.lib!.shop.song(row).language === code && songs.lib!.shop.song(row).year >= since).slice(0, count).map((row) => songs.kept(row));
const tenLikes = (app: PretendApp) => [...known(app, "hi", 6, 2015), ...known(app, "ta", 4)];

const draw = async () => { for (let batch = 0; batch < 6; batch++) await act(async () => { await jest.advanceTimersByTimeAsync(60); }); };
/** Opens the page of a mix, on a screen that is high enough for all of it */
async function open(app: PretendApp, number = 1) {
  await cleanup(); // the app was closed before it starts again
  const shown = await show(<MixPage />, `/mix?number=${number}`, app);
  await draw();
  const list = screen.queryByTestId("songs");
  if (list) {
    await fireEvent(list, "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 9000 } } });
    await fireEvent(list, "contentSizeChange", 360, 9000);
    await draw();
  }
  return shown;
}
/** What a screen reader reads of each song, in order */
const rows = () => screen.getAllByRole("button").map((one) => String(one.props["accessibilityLabel"])).filter((says, i, all) => (all[i + 1] ?? "").startsWith("More for "));
const house = (mix: Mix) => screen.getByRole("button", { name: `${mix.title}, ${mix.own.length ? MIXES.from(mix.from.length) : MIXES.fresh}` });
const today = (lib: Library, store: TimedStore) => mixesOf(lib, store.liked.map(({ key, title }) => ({ id: Number(key.slice(2)), title, singer: "", at: store.at.liked.get(key) ?? 0 })), "2026-12-24").mixes;

it("ten likes make at least two mixes, each with a name that says what is in it, and a tap opens its page", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  const { at } = await show(<MixShelf />, "/", app);
  expect(await screen.findByRole("header", { name: MIXES.title })).toBeTruthy();
  await draw();
  const mixes = today(lib, store);
  expect(mixes.length).toBeGreaterThanOrEqual(3); // Hindi, Tamil, and something new
  expect(mixes.map(({ title }) => title).join()).toMatch(/Hindi songs.*Tamil songs.*Something new|Tamil songs.*Hindi songs.*Something new/);
  for (const mix of mixes) expect(StyleSheet.flatten(house(mix).props["style"]).minHeight).toBeGreaterThanOrEqual(48);
  await fireEvent.press(house(mixes[1]!));
  expect(at()).toBe("/mix?number=2");
});

it("stands on Home right after the next songs", async () => {
  const { app, store } = await start();
  store.likedBefore(tenLikes(app));
  const [song] = known(app, "hi", 1);
  app.visit.opened(app.songs.rowOf(song!.key)!, "search");
  await show(<HomePage />, "/", app);
  await draw();
  const headers = screen.getAllByRole("header").map((one) => String(one.props["accessibilityLabel"] ?? one.props["children"]));
  const at = headers.indexOf(MIXES.title);
  expect(at).toBeGreaterThan(headers.indexOf(HOME.nextAfter(song!.title)));
  expect(headers.slice(headers.indexOf(HOME.nextAfter(song!.title)) + 1, at)).toHaveLength(5); // the five titles on their walls
});

it("with fewer than five likes there is no shelf, and with the fifth it comes", async () => {
  const { app, store } = await start();
  const likes = tenLikes(app);
  for (const song of likes.slice(0, 4)) await store.like(song);
  await show(<MixShelf />, "/", app);
  await draw();
  expect(screen.queryByRole("header")).toBeNull();
  expect(screen.queryByLabelText(WORDS.loading)).toBeNull();
  await act(() => store.like(likes[4]!));
  await draw();
  expect(screen.getByRole("header", { name: MIXES.title })).toBeTruthy();
});

it("keeps its room while the songs open", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  app.songs.lib = null;
  await show(<MixShelf />, "/", app);
  expect(await screen.findByLabelText(WORDS.loading)).toBeTruthy();
  await act(async () => { app.songs.lib = lib; app.songs.tell(); });
  await draw();
  expect(screen.queryByLabelText(WORDS.loading)).toBeNull();
  expect(screen.getAllByRole("button").length).toBe(today(lib, store).length);
});

it("the page has thirty songs, says which likes they come from, and why each one is there. Nothing of Apple's is on it", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  const { at } = await open(app);
  const [mix, ...others] = today(lib, store);
  expect(screen.getByRole("header", { name: mix!.title })).toBeTruthy();
  expect(screen.getByText(mix!.about)).toBeTruthy();
  expect(screen.getByTestId("songs").props["keyboardShouldPersistTaps"]).toBe("handled"); // for the field on the panel of a song
  expect(screen.getByText(MIXES.count(MIX_SONGS))).toBeTruthy();
  const all = rows();
  expect(all).toHaveLength(MIX_SONGS);
  const reason = /, (You liked this, Liked|Often played with .+|Same (film|album): .+|Also by .+|Fans of .+ also play .+|Popular.*|Also (in|from the) .+|Also international.*|Only our guess)$/;
  expect(all.filter((says) => !reason.test(says))).toEqual([]);
  expect(all.filter((says) => says.endsWith("You liked this, Liked"))).toHaveLength(mix!.own.length);
  for (const other of others) expect(house(other)).toBeTruthy();
  expect(screen.getByText(MIXES.tomorrow)).toBeTruthy();
  expect(app.clips.wanted).toEqual([]);

  const first = screen.getByRole("button", { name: all[0]! });
  await fireEvent.press(first);
  expect(at()).toMatch(/^\/song\/\d+\?from=list$/);
});

it("is the same after a new start, also when songs were liked and opened in the meantime, and another one tomorrow", async () => {
  const { app, store, lib } = await start();
  const likes = tenLikes(app);
  store.likedBefore(likes);
  await store.heard(likes[0]!);
  store.at.heard.set(likes[0]!.key, NOW - DAY);
  await open(app);
  const [before, names] = [rows(), today(lib, store).map(({ title }) => title)];

  // A song of yesterday is opened again, and new ones are liked
  const again = await start(store);
  await store.heard(likes[0]!);
  for (const song of known(app, "pa", 4)) await store.like(song);
  jest.setSystemTime(NOW + DAY / 2);
  await open(again.app);
  expect(rows()).toEqual(before);
  expect(today(again.lib, store).map(({ title }) => title)).toEqual(names);

  // Half past three in the night is still the same day, half past four is a new one
  jest.setSystemTime(new Date(2026, 11, 25, 3, 30));
  await open((await start(store)).app);
  expect(rows()).toEqual(before);
  jest.setSystemTime(new Date(2026, 11, 25, 4, 30));
  await open((await start(store)).app);
  const next = rows();
  expect(next).toHaveLength(MIX_SONGS);
  expect(next.filter((song) => !before.includes(song)).length).toBeGreaterThan(5);
});

it("stays as it is while it is open, whatever is liked, and its songs keep their places after a skip somewhere else", async () => {
  const { app, store } = await start();
  store.likedBefore(tenLikes(app));
  await open(app);
  const before = rows();
  await act(async () => { await store.unlike(store.liked[0]!.key); await store.skip(store.liked[1]!); jest.setSystemTime(NOW + DAY); });
  await draw();
  const bare = (all: string[]) => all.map((says) => says.replace(/, Liked$/, ""));
  expect(bare(rows())).toEqual(bare(before));
});

it("skipped songs stay out, and the others are the same", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  await open(app);
  const before = rows();
  const out = before.find((says) => !says.endsWith("Liked"))!;
  const row = lib.shop.songs.findIndex((song) => out.startsWith(`${song.title}, `) && out.includes(lib.places.singers[song.singers[0] ?? -1] ?? ""));
  await store.skip(app.songs.kept(row));
  await open((await start(store)).app);
  const after = rows();
  expect(after).not.toContain(out);
  expect(after).toHaveLength(MIX_SONGS);
  expect(after.filter((says) => before.includes(says)).length).toBeGreaterThanOrEqual(MIX_SONGS - 3);
});

it("works without a connection from the first start on", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  const fetch = jest.fn<typeof globalThis.fetch>(async () => { throw new TypeError("Network request failed"); });
  const songs = new PhoneSongs({ store, disk: new PretendDisk(), site: "https://site.example", fetch, now: Date.now, rest: async () => {} });
  await songs.open();
  const away = await pretendApp({ store, songs });
  await open(away);
  expect(screen.getByRole("header", { name: today(lib, store)[0]!.title })).toBeTruthy();
  expect(rows()).toHaveLength(MIX_SONGS);
});

it("says that it is mixing while the next songs are on their way, and there is nothing to keep yet", async () => {
  const { app, store } = await start();
  store.likedBefore(tenLikes(app));
  let come = () => {};
  const next = app.songs.next.bind(app.songs);
  app.songs.next = (all) => new Promise((done) => { come = () => done(next(all)); });
  await open(app);
  expect(screen.getByText(MIXES.mixing)).toBeTruthy();
  expect(screen.getByRole("button", { name: MIXES.keep }).props["accessibilityState"]).toMatchObject({ disabled: true });
  await act(async () => come());
  await draw();
  expect(screen.queryByText(MIXES.mixing)).toBeNull();
  expect(rows().length).toBeGreaterThan(5);
});

it("a newer list of songs that comes while it is mixing takes over", async () => {
  const { app, store } = await start();
  store.likedBefore(tenLikes(app));
  const newer = await openLibrary(builtIn());
  const next = app.songs.next.bind(app.songs);
  let asked = 0;
  app.songs.next = async (all) => {
    if (!asked++) app.songs.lib = newer; // the change-over, just then
    await next(all);
  };
  await open(app);
  await act(async () => app.songs.tell());
  await draw();
  expect(asked).toBe(2);
  expect(screen.getByText(MIXES.count(MIX_SONGS))).toBeTruthy();
});

it("Keep as a playlist: two quick taps make one, then the button leads to it, also on the next visit", async () => {
  const { app, store, lib } = await start();
  store.likedBefore(tenLikes(app));
  const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation(() => {});
  await open(app);
  const keep = screen.getByRole("button", { name: MIXES.keep });
  await act(async () => { const { onPress, onClick } = keep.props as Record<string, (e: unknown) => void>; for (let i = 0; i < 2; i++) (onPress ?? onClick)?.({}); });
  await draw();
  expect(store.lists.map(({ playlist, songs }) => [playlist.name, songs.length])).toEqual([[`${today(lib, store)[0]!.title}, 24 December`, MIX_SONGS]]);
  expect(said.mock.calls).toEqual([[MIXES.kept]]);
  expect(store.lists[0]!.songs.map(({ title }) => title)).toEqual(rows().map((says) => store.lists[0]!.songs.find(({ title }) => says.startsWith(`${title}, `))?.title));

  const { app: later } = await start(store);
  const { at } = await open(later);
  expect(screen.queryByRole("button", { name: MIXES.keep })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: MIXES.toKept }));
  expect(at()).toBe("/playlist/1");

  // Without it, it can be kept once more
  await open((await start(store)).app);
  await act(() => store.deletePlaylist(1));
  await draw();
  expect(screen.getByRole("button", { name: MIXES.keep })).toBeTruthy();
  said.mockRestore();
});

it("Keep as a playlist on a phone that is full: nothing half is left, and the page says so", async () => {
  const { app, store } = await start();
  store.likedBefore(tenLikes(app));
  await open(app);
  const add = store.addTo.bind(store);
  let room = 12;
  store.addTo = async (id, song) => { if (!room--) throw new Error("full"); await add(id, song); };
  await fireEvent.press(screen.getByRole("button", { name: MIXES.keep }));
  await draw();
  expect(store.lists).toEqual([]);
  expect(screen.getByText(MIXES.failed)).toBeTruthy();
  expect(screen.getByRole("button", { name: MIXES.keep }).props["accessibilityState"]).toMatchObject({ disabled: false, busy: false });
});

it("an address that leads to no mix, too few likes, and likes that we do not have any more", async () => {
  const { app, store, lib } = await start();
  const likes = tenLikes(app);
  store.likedBefore(likes);
  await open(app, 9);
  expect(screen.getByRole("header", { name: MIXES.none })).toBeTruthy();
  expect(screen.getAllByRole("button").length).toBe(today(lib, store).length + 1); // and Back

  store.likedBefore(likes.slice(0, 4));
  const { at } = await open((await start(store)).app);
  expect(screen.getByText(MIXES.soon(1))).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: MIXES.find }));
  expect(at()).toMatch(/^\/search/);

  // The made-up list has none of them
  const small = await pretendApp({ store, songs: new PretendSongs(await openLibrary(structuredClone(FILE))) });
  store.likedBefore(likes);
  await open(small);
  expect(screen.getByRole("header", { name: MIXES.title })).toBeTruthy();
});
