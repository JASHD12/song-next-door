// "Your songs in numbers": made-up libraries give exactly the right facts, and every tap leads to the right list.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { cleanup, fireEvent, screen } from "@testing-library/react-native";
import { Share, StyleSheet } from "react-native";
import type { Kept, Key } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { type Fact, facts, numbers, openLibrary, type SongFile } from "../shared.ts";
import { pretendApp, PretendSongs, PretendStore, show } from "../test/pretend.tsx";
import { NUMBERS, WORDS } from "../texts.ts";
import { LibraryPage } from "./library.tsx";
import { NumbersPage } from "./numbers.tsx";

const FILE: SongFile = {
  version: "0123456789",
  made: "2026-12-23",
  languages: { hi: "Hindi", ta: "Tamil", cl: "Classical", "": "Other" },
  films: [["Big Film", 1], ["Small Album", 0], ["Late Film", 1]],
  singers: ["Asha", "Bela", "Chand", "Music Man", "Dev"],
  music: [3],
  songs: [
    [1, "One", 0, [0, 3], 1961, "hi", 0],
    [2, "Two", 0, [0, 1], 1975, "hi", 0],
    [3, "Three", 0, [0], 1975, "hi", 0],
    [4, "Four", 1, [1, 3], 1994, "hi", 0],
    [5, "Five", 1, [1], 1994, "hi", 0],
    [6, "Six", 2, [2, 3], 2001, "ta", 0],
    [7, "Seven", 2, [2], 2003, "ta", 0],
    [8, "Eight", -1, [3], 2005, "ta", 0],
    [9, "Nine", -1, [0, 2], 2008, "hi", 0],
    [10, "Ten", -1, [4], 2009, "hi", 0],
    [11, "Eleven", -1, [], 0, "", 0],
    [12, "Twelve", 0, [0], 1961, "cl", 0],
  ],
};
/** Ten songs of two films, five each, all in one language and from one year */
const TWO_FILMS: SongFile = { ...FILE, songs: Array.from({ length: 10 }, (_, i) => [i + 1, `Song ${i + 1}`, i % 2 ? 2 : 0, [i % 5], 2001, "hi", 0]) };

/** Songs with these numbers of Apple's. Above 100 they have left our list */
const kept = (ids: number[]): Kept[] => ids.map((id) => ({ key: `a:${id}`, title: FILE.songs[id - 1]?.[1] ?? `Gone ${id}`, singers: id > 100 ? ["Zeb"] : [], film: "", year: 0, language: "" }));
interface Mine { likes?: number[]; history?: number[]; lists?: number[][]; file?: SongFile; site?: string; likedAt?: (i: number) => number }
async function open({ likes = [], history = [], lists = [], file = FILE, site = "https://site.example", likedAt }: Mine = {}) {
  const store = new PretendStore();
  store.liked = kept(likes);
  store.opened = kept(history);
  store.lists = lists.map((ids, i) => ({ playlist: { id: i + 1, name: `List ${i + 1}`, made: 1, count: ids.length }, songs: kept(ids) }));
  if (likedAt) Object.assign(store, { times: async () => ({ liked: new Map<Key, number>(store.liked.map(({ key }, i) => [key, likedAt(i)])), heard: new Map() }) });
  const app = await pretendApp({ store, songs: new PretendSongs(await openLibrary(structuredClone(file))), site });
  const shown = await show(<NumbersPage />, "/numbers", app);
  await screen.findByText(NUMBERS.here);
  await screen.findAllByRole("header");
  return shown;
}
const labels = (role: "button" | "header") => screen.queryAllByRole(role).map((one) => String(one.props["accessibilityLabel"] ?? one.props["children"]));
/** What a screen reader reads of the houses and their lines, in order */
const street = () => screen.getAllByLabelText(/./).map((one) => String(one.props["accessibilityLabel"])).filter((says) => !([WORDS.back, NUMBERS.share, NUMBERS.title] as string[]).includes(says));

const TWELVE: Mine = { likes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], history: [1, 11], lists: [[1, 2, 12], [1, 4, 5, 6, 7], [8, 9, 1, 3]], likedAt: (i) => new Date(2026, i < 4 ? 11 : 10, 20 - i).getTime() };

const fetched = jest.fn<typeof fetch>();
beforeEach(() => { globalThis.fetch = fetched; });
afterEach(() => { expect(fetched).not.toHaveBeenCalled(); }); // nothing is sent and nobody is asked

it("tells every fact of a library, each in one sentence for the screen reader", async () => {
  await open(TWELVE);
  expect(street()).toEqual([
    "On your street stand: 12 songs. liked, opened or put in a playlist",
    "At home on your street: Asha. 5 songs, more than by any other singer",
    "Bela, 3 songs", "Chand, 3 songs",
    "Your songs speak: 2 languages. most of all Hindi. Hindi 7, Tamil 3. 2 songs are not counted: we do not know their language",
    "Hindi, 7 songs", "Tamil, 3 songs",
    "Your songs come from: 4 decades. most of all from the 2000s. 1960s 2, 1970s 2, 1980s 0, 1990s 2, 2000s 5. 1 song is not counted: we do not know its year",
    "1960s, 2 songs", "1970s, 2 songs", "1980s, 0 songs", "1990s, 2 songs", "2000s, 5 songs",
    "The oldest on your street: One and Twelve. both from 1961",
    "One", "Twelve",
    "The newest on your street: Ten. from 2009, by Dev",
    "In 3 of your playlists stands: One. no other song is in as many",
    "You liked the most songs in: November 2026. 6 songs",
  ]);
});

it("a tap leads to the list or to the song, and everything that can be tapped is high enough", async () => {
  const ways: [name: string | RegExp, to: string][] = [
    [/^At home on your street: Asha/, "/list?singer=Asha"], ["Chand, 3 songs", "/list?singer=Chand"], ["Tamil, 3 songs", "/list?language=Tamil"],
    ["1970s, 2 songs", "/list?best=hi-1970"], ["Twelve", "/song/12?from=list"], [/^The newest on your street/, "/song/10?from=list"], [/^In 3 of your playlists/, "/song/1?from=list"],
  ];
  for (const [name, to] of ways) {
    await cleanup();
    const { at } = await open(TWELVE);
    for (const one of screen.getAllByRole("button")) {
      const { minHeight, height } = StyleSheet.flatten(one.props["style"]) as { minHeight?: number; height?: number };
      if (!String(one.props["accessibilityLabel"]).includes(":")) expect(minHeight ?? height).toBeGreaterThanOrEqual(48); // a front with painted words is higher anyway
    }
    await fireEvent.press(screen.getByRole("button", { name }));
    expect(at()).toBe(to);
  }
});

it("a decade without a song leads nowhere, and neither does a singer whom we do not have any more", async () => {
  await open({ likes: [1, 2, 3, 4, 5, 9, 10, 8, 101, 102, 103, 104, 105, 106] });
  expect(labels("button").filter((says) => /1980s|Zeb/.test(says))).toEqual([]);
  expect(street().filter((says) => says.includes("Zeb"))).toEqual(["At home on your street: Zeb. 6 songs, more than by any other singer"]);
});

it("nine songs: how many are missing, and a way on. The tenth builds the street", async () => {
  const { app, at } = await open({ likes: [1, 2, 3], history: [3, 4, 5, 6], lists: [[7, 8, 9]] });
  expect(screen.getByLabelText(`${NUMBERS.soon}: 1 song to go`)).toBeTruthy();
  expect(screen.getByText(`${NUMBERS.why} ${NUMBERS.have(9)}`)).toBeTruthy();
  expect(screen.queryByRole("button", { name: NUMBERS.share })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: NUMBERS.find }));
  expect(at()).toMatch(/^\/search/);
  await cleanup();
  app.store.liked = kept([1, 2, 3, 10]);
  await show(<NumbersPage />, "/numbers", app);
  expect(await screen.findByLabelText(/^On your street stand: 10 songs/)).toBeTruthy();
});

it("a new phone: ten songs to go", async () => {
  await open();
  expect(screen.getByLabelText(`${NUMBERS.soon}: 10 songs to go`)).toBeTruthy();
  expect(screen.getByText(`${NUMBERS.why} ${NUMBERS.have(0)}`)).toBeTruthy();
});

it("films that share the first place stand together, and with one language and one year there is nothing to compare", async () => {
  await open({ likes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], file: TWO_FILMS });
  expect(street()).toEqual([
    "On your street stand: 10 songs. liked, opened or put in a playlist",
    // Four singers and the composer have two songs each: too many for a first place, and all of them are named
    expect.stringMatching(/^At home on your street: \d singers\. 2 songs each/), "Asha, 2 songs", "Bela, 2 songs", "Chand, 2 songs", "Music Man, 2 songs", "Dev, 2 songs",
    "Your songs speak: Hindi. all of them",
    "A house full of songs: Big Film and Late Film. 5 songs each, more than from any other film", "Big Film, 5 songs", "Late Film, 5 songs",
    "Your songs come from: the 2000s. all of them",
  ]);
  await fireEvent.press(screen.getByRole("button", { name: "Late Film, 5 songs" }));
  expect((screen as unknown as { getSearchParams: () => object }).getSearchParams()).toEqual({ film: "Late Film", of: "2" });
});

it("songs without a year and songs that left our list count, but not where we do not know enough", async () => {
  await open({ likes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 101] });
  expect(street()[0]).toBe("On your street stand: 12 songs. liked, opened or put in a playlist");
  expect(street().find((says) => says.startsWith("Your songs come from"))).toMatch(/\. 2 songs are not counted: we do not know their year$/);
  await cleanup();
  await open({ likes: [101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111] });
  expect(street()).toEqual(["On your street stand: 11 songs. liked, opened or put in a playlist", "At home on your street: Zeb. 11 songs, more than by any other singer"]);
});

it("a library of 5,000 songs needs no noticeable wait", async () => {
  const lib = await openLibrary(builtIn());
  const songs = lib.shop.songs.slice(0, 5000).map(({ id, title }, i) => ({ id, title, singer: "", at: Date.UTC(2026, i % 12, 1 + (i % 28)) }));
  const mine = { likes: songs.slice(0, 2000), lately: songs.slice(1900, 2100), lists: [{ id: 1, name: "All", made: 1, songs }] };
  let told: Fact[] = [];
  const took = [1, 2, 3].map(() => { const from = performance.now(); told = facts(numbers(lib, mine)); return performance.now() - from; });
  expect(told[0]?.big).toBe("5,000 songs");
  expect(Math.min(...took)).toBeLessThan(600); // about 40 on an idle machine
});

it("Share opens the phone's window with the best three facts and the website's address. Without an address there is no button", async () => {
  const window = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction" } as Awaited<ReturnType<typeof Share.share>>);
  await open(TWELVE);
  await fireEvent.press(screen.getByRole("button", { name: NUMBERS.share }));
  expect(window.mock.calls).toEqual([[{ message: "Of my 12 songs, 5 are by Asha, 5 are from the 2000s and 7 are in Hindi. And yours?\nhttps://site.example" }]]);
  window.mockRestore();
  await cleanup();
  await open({ ...TWELVE, site: "" });
  expect(screen.queryByRole("button", { name: NUMBERS.share })).toBeNull();
});

it("the wall in the Library leads here", async () => {
  const { at } = await show(<LibraryPage />, "/library");
  await fireEvent.press(await screen.findByRole("button", { name: `${NUMBERS.title}, ${NUMBERS.door}` }));
  expect(at()).toBe("/numbers");
});
