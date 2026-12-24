// Songs that fit a playlist. Which ones the whole list brings is tested in site/test/suggest.spec.ts.
import { beforeAll, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { AccessibilityInfo } from "react-native";
import { useApp } from "../app-context.tsx";
import { useEffect, useState } from "react";
import type { App, Kept } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { PlaylistPage } from "../pages/playlist.tsx";
import { type Library, openLibrary } from "../shared.ts";
import { pretendApp, type PretendApp, PretendSongs, show } from "../test/pretend.tsx";
import { FIND, PLAYLIST } from "../texts.ts";
import { SuggestedSongs } from "./suggest.tsx";

let real: Library;
beforeAll(async () => { real = await openLibrary(builtIn()); }, 60_000);

/** The rows of three songs from one film */
const FILM = () => real.shop.songs.flatMap(({ film }, row) => (real.places.films[film] === "Aashiqui 2" ? [row] : [])).slice(0, 3);

/** A page that shows the playlist as the store has it, as pages/playlist.tsx does */
function Page({ near = true }: { near?: boolean }) {
  const { store } = useApp();
  const [songs, setSongs] = useState<Kept[]>();
  useEffect(() => {
    const load = () => { void store.playlist(1).then((list) => setSongs(list?.songs)); };
    load();
    return store.watch(load);
  }, [store]);
  return songs ? <SuggestedSongs playlist={1} songs={songs} near={near} /> : null;
}

async function playlist(rows: number[], change: (app: PretendApp) => void = () => {}, near = true) {
  // The library stays the same in every test, so what one test has seen must not count in the next
  const songs = new PretendSongs({ ...real });
  const app = await pretendApp({ songs } as Partial<App>);
  await app.store.makePlaylist("Night drive");
  app.store.lists[0]!.songs = rows.map((row) => songs.kept(row));
  change(app);
  const shown = await show(<Page near={near} />, "/playlist/1", app);
  await settle();
  return { ...shown, songs, app };
}
const settle = async () => { for (let i = 0; i < 5; i++) await act(async () => {}); };
const adds = () => screen.queryAllByRole("button", { name: /^Add / });
const titles = () => adds().map(({ props }) => String(props["accessibilityLabel"]).replace(/^Add /, ""));
const inList = (app: PretendApp) => app.store.lists[0]!.songs.map(({ title }) => title);
const wait = async (ms: number) => { await act(async () => { jest.advanceTimersByTime(ms); }); };

describe("under a playlist", () => {
  it("with three songs of one film stand five that fit, each with a true reason", async () => {
    const { songs } = await playlist(FILM());
    expect(screen.getByRole("header", { name: FIND.fits })).toBeTruthy();
    expect(titles()).toHaveLength(5);
    const theirs = FILM().map((row) => songs.kept(row));
    expect(titles().filter((title) => theirs.some((song) => song.title === title))).toEqual([]);
    const said = screen.getAllByRole("button").map(({ props }) => String(props["accessibilityLabel"])).filter((label) => titles().some((title) => label.startsWith(`${title}, `)));
    expect(said).toHaveLength(5);
    for (const label of said) {
      const singer = /Also by (.+)$/.exec(label)?.[1];
      if (singer) expect(theirs.some(({ singers }) => singers.includes(singer))).toBe(true);
      else if (!label.includes("Popular in")) expect(label).toMatch(/Same film: Aashiqui 2$/);
    }
  });

  it("nothing is worked out before the listener gets there", async () => {
    const next = jest.spyOn(PretendSongs.prototype, "next");
    await playlist(FILM(), undefined, false);
    expect([next.mock.calls.length, adds().length]).toEqual([0, 0]);
    next.mockRestore();
  });

  it("\"Add\" puts the song at the end, another one comes in its place, and the others stay", async () => {
    const spoken = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    const { app } = await playlist(FILM());
    const before = titles();
    await fireEvent.press(adds()[1]!);
    await settle();
    expect(inList(app).at(-1)).toBe(before[1]);
    const after = titles();
    expect(after).toHaveLength(5);
    expect(after[1]).not.toBe(before[1]);
    expect(after.toSpliced(1, 1)).toEqual(before.toSpliced(1, 1));
    expect(spoken).toHaveBeenCalledWith(FIND.added(before[1]!));
    spoken.mockRestore();
  });

  it("five quick taps on five songs add all five, and a double tap adds one", async () => {
    const { app } = await playlist(FILM());
    // The phone is slow: nothing is stored before the last tap
    const waiting: (() => void)[] = [];
    const addTo = app.store.addTo.bind(app.store);
    app.store.addTo = async (id, song) => { await new Promise<void>((done) => { waiting.push(done); }); await addTo(id, song); };
    const before = titles();
    for (let place = 0; place < 5; place++) await fireEvent.press(adds()[place]!);
    await fireEvent.press(adds()[4]!);
    for (const done of waiting) { done(); await settle(); }
    expect(inList(app).slice(3)).toEqual(before);
    expect(titles().filter((title) => before.includes(title))).toEqual([]);
    expect(titles()).toHaveLength(5);
    await wait(700);
    const next = titles()[4]!;
    await fireEvent.press(adds()[4]!);
    waiting.at(-1)!();
    await settle();
    expect(inList(app).at(-1)).toBe(next);
  });

  it("\"Five others\" brings five others, and none of the first, of the added or of the skipped ones comes back", async () => {
    const skipped = real.shop.popular("hi").slice(0, 40);
    const { app } = await playlist(FILM(), ({ store, songs }) => { store.skipped = skipped.map((row) => songs.kept(row)); });
    const never = new Set([...skipped.map((row) => real.shop.song(row).title), ...inList(app)]);
    for (let turn = 0; turn < 6; turn++) {
      for (const title of titles()) {
        expect(never.has(title)).toBe(false);
        never.add(title);
      }
      if (turn === 2) {
        await wait(700);
        await fireEvent.press(adds()[0]!);
      } else await fireEvent.press(screen.getByRole("button", { name: FIND.others }));
      await settle();
      if (turn === 2) for (const title of titles().slice(1)) never.delete(title); // these stayed
    }
  });

  it("a song that cannot be stored is not said to be there for long", async () => {
    const { app } = await playlist(FILM());
    app.store.addTo = async () => { throw new Error("full"); };
    await fireEvent.press(adds()[0]!);
    await settle();
    expect(screen.getByText(FIND.failed)).toBeTruthy();
    expect(inList(app)).toHaveLength(3);
    expect(titles()).toHaveLength(5);
  });

  it("with 500 songs, ten of them speak, and no song of the list comes", async () => {
    const rows = real.shop.popular("hi").slice(0, 500);
    const next = jest.spyOn(PretendSongs.prototype, "next");
    await playlist(rows);
    expect(new Set(next.mock.calls.flat(2)).size).toBeLessThanOrEqual(10);
    next.mockRestore();
    const theirs = new Set(rows.map((row) => real.shop.song(row).title));
    expect(titles()).toHaveLength(5);
    expect(titles().filter((title) => theirs.has(title))).toEqual([]);
  });

  it("a tap on the song opens its page", async () => {
    const { at } = await playlist(FILM());
    await fireEvent.press(screen.getByText(titles()[0]!));
    expect(at()).toMatch(/^\/song\/\d+\?from=playlist$/);
  });
});

describe("under an empty playlist", () => {
  /** So many of the songs are in this language */
  const countIn = (code: string) => titles().filter((title) => real.shop.songs.some((song) => song.title === title && song.language === code)).length;

  it("stand songs that fit the likes", async () => {
    await playlist([], ({ store, songs }) => {
      store.settings.set("languages", "pa");
      store.liked = real.shop.popular("ta").slice(0, 6).map((row) => songs.kept(row));
    });
    expect(screen.getByRole("header", { name: FIND.begin })).toBeTruthy();
    // A singer of them may also sing in Hindi, so not every song has to be in Tamil
    expect(titles()).toHaveLength(5);
    expect(countIn("ta")).toBeGreaterThan(2);
    expect(countIn("pa")).toBe(0);
  });

  it("without likes, the best known songs of the chosen languages, whatever was heard so far", async () => {
    await playlist([], ({ store, songs }) => {
      store.settings.set("languages", "te");
      store.opened = [songs.kept(0)];
    });
    expect([titles().length, countIn("te")]).toEqual([5, 5]);
  });

  it("without anything to go by, the best known of all", async () => {
    await playlist([]);
    expect(titles()).toHaveLength(5);
  });
});

it("the page of a playlist has them below its songs, but not while it is sorted", async () => {
  const app = await pretendApp({ songs: new PretendSongs({ ...real }) } as Partial<App>);
  await app.store.makePlaylist("Night drive");
  app.store.lists[0]!.songs = FILM().map((row) => app.songs.kept(row));
  await show(<PlaylistPage />, "/playlist/1", app);
  await settle();
  const [first] = titles();
  await fireEvent.press(adds()[0]!);
  await settle();
  expect([inList(app).at(-1), titles().length]).toEqual([first, 5]);
  await fireEvent.press(screen.getByRole("button", { name: PLAYLIST.edit }));
  expect(adds()).toEqual([]);
});

it("artist songs, and songs that have left our list, do not stop it", async () => {
  await playlist(FILM(), ({ store }) => {
    store.lists[0]!.songs = [{ key: "o:test000001", title: "Own Song", singers: ["Farah"], film: "", year: 2026, language: "hi" }, { key: "a:7", title: "Gone", singers: [], film: "", year: 0, language: "" }, ...store.lists[0]!.songs];
  });
  expect(titles()).toHaveLength(5);
});
