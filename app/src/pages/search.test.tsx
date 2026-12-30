// Search, as a listener meets it. Tests 7, 8, 15 and 17 of section 13 in HANDOVER-APP.md, the keyboard, and what a screen reader hears.
import { beforeAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { router } from "expo-router";
import type { ReactElement } from "react";
import { AccessibilityInfo, Platform, ScrollView, TextInput } from "react-native";
import type { App, Store } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { openSearch } from "../go.ts";
import { OWN_NAMES } from "../parts/languages.tsx";
import { addChart, fold, nothingFound, openLibrary, type SongFile } from "../shared.ts";
import { PhoneSongs } from "../songs/songs.ts";
import { PretendDisk } from "../test/disk.ts";
import { ARTIST_SONGS, CHART_SONG, FILE, pretendApp, type PretendApp, PretendSongs, show } from "../test/pretend.tsx";
import { LIBRARY, SEARCH, SETTINGS, WORDS } from "../texts.ts";
import { HistoryPage } from "./history.tsx";
import { matchIn, SearchPage } from "./search.tsx";
import { SettingsPage } from "./settings.tsx";

type Node = { type: string; children: Node[] | null } | string;
const said = (node: Node): string => (typeof node === "string" ? node : (node.children ?? []).map(said).join(""));
/** Every piece of text on the page, from top to bottom */
function read(node: Node | Node[] | null = screen.toJSON() as Node | null): string[] {
  if (Array.isArray(node)) return node.flatMap(read);
  if (!node || typeof node === "string") return [];
  return node.type === "Text" ? [said(node)].filter(Boolean) : read(node.children);
}
/** The same, but only these */
const order = (...names: string[]) => read().filter((text) => names.includes(text));

const box = () => screen.getByLabelText(SEARCH.box);
const type = (text: string) => fireEvent.changeText(box(), text);
const wait = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
const search = async (text: string) => { await type(text); await wait(80); };
const languages = () => LANGUAGES.filter(([, name]) => screen.queryByRole("button", { name })).length;
/** An address as a listener would write it */
const plain = (address: string) => decodeURIComponent(address.replaceAll("+", " "));
/** What a screen reader is told by itself */
const told = () => (screen.getByTestId("said").props["children"] as string);

const focus = (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype.focus;
const scrollTo = (ScrollView as unknown as { prototype: { scrollTo: jest.Mock } }).prototype.scrollTo;
const announce = AccessibilityInfo.announceForAccessibilityWithOptions as unknown as jest.Mock;
beforeEach(() => { for (const mock of [focus, scrollTo, announce]) mock.mockClear(); });

/** The page with nine made-up songs, or with those of another file */
const open = async (address = "/search", app?: PretendApp) => show(<SearchPage />, address, app);
const appWith = async (file: SongFile) => pretendApp({ songs: new PretendSongs(await openLibrary(file)) } as Partial<App>);

describe("with the real songs, as the app opens them", () => {
  const store = { setting: () => undefined, set: async () => {}, renumber: async () => {} } as unknown as Store;
  const phone = () => new PhoneSongs({ store, disk: new PretendDisk(), site: "", fetch: async () => { throw new Error("no website here"); }, now: Date.now, rest: async () => {} });
  const real = phone();
  beforeAll(() => real.open(), 60_000);
  const start = async (songs = real) => open("/search", await pretendApp({ songs } as unknown as Partial<App>));

  it.each(["tumhi ho", "तुम ही हो", "aashiqui"])("%s: Tum Hi Ho is among the five", async (text) => {
    const { at } = await start();
    await search(text);
    expect(screen.getAllByRole("button", { name: /^More for / })).toHaveLength(5);
    await fireEvent.press(screen.getAllByText("Tum Hi Ho")[0]!);
    expect(at()).toBe("/song/1073359419?from=search");
  });

  it("xqzt: we do not have it, in the words of the website, and the languages are a way on", async () => {
    await start();
    await search("xqzt");
    expect(screen.getByText("We don't have this song yet. Try the film or singer.")).toBeTruthy();
    expect(languages()).toBe(LANGUAGES.length);
    await search("தமிழ்");
    expect(screen.getByText("We don't have this song yet. Try the film or singer. Search works with English and Hindi letters.")).toBeTruthy();
  });

  it("arij: Arijit Singh is among the singers, and a tap leads to his songs", async () => {
    const { at } = await start();
    await search("arij");
    const singer = screen.getByRole("button", { name: `Arijit Singh, ${SEARCH.singer}` });
    expect(within(singer).getByText("Arijit Singh")).toBeTruthy();
    expect(within(singer).getByText("Arij")).toBeTruthy();
    await fireEvent.press(singer);
    expect(plain(at())).toBe("/list?singer=Arijit Singh");
  });

  it("aashiqui: the film says that it is one, and leads to its songs", async () => {
    const { at } = await start();
    await search("aashiqui 2");
    await fireEvent.press(screen.getByRole("button", { name: "Aashiqui 2, Film, 2013" }));
    expect(plain(at())).toMatch(/^\/list\?film=Aashiqui 2&of=\d+$/);
  });

  it("deewana: films of one name are told apart by their years", async () => {
    await start();
    await search("deewana");
    const films = screen.getAllByRole("button", { name: /^Deewana, (Film|Album), \d{4}$/ }).map(({ props }) => props["accessibilityLabel"] as string);
    expect(films.length).toBeGreaterThan(1);
    expect(new Set(films).size).toBe(films.length);
  });

  it("letters typed while the songs open give results as soon as they are there", async () => {
    const songs = phone();
    await start(songs);
    await search("tum");
    expect(screen.getByText(WORDS.loading)).toBeTruthy();
    await search("tumhi ho");
    expect([told(), screen.queryByText("Tum Hi Ho")]).toEqual([WORDS.loading, null]);
    await act(() => songs.open());
    expect(screen.getAllByText("Tum Hi Ho").length).toBeGreaterThan(0);
    expect(screen.queryByText(WORDS.loading)).toBeNull();
  }, 60_000);
});

it("the two names of a language are one text, so Android cannot break its button into two lines, and the own one comes first, also in Urdu", async () => {
  await open();
  for (const [code, name] of LANGUAGES) {
    const pill = screen.getByRole("button", { name });
    expect(within(pill).getByText(OWN_NAMES[code] ? `\u200e${OWN_NAMES[code]}  ${name}` : name)).toBeTruthy();
    expect(pill).not.toHaveStyle({ flexWrap: "wrap" });
  }
});

describe("while typing", () => {
  it("songs come first, then films, then singers, 80 milliseconds after the last letter and not before", async () => {
    const { app } = await open();
    const find = jest.spyOn(app.songs, "find");
    for (const text of ["a", "as", "ash", "asha"]) {
      await type(text);
      await wait(79);
    }
    expect(screen.queryByText("First Song")).toBeNull();
    expect(languages()).toBe(LANGUAGES.length);
    await wait(1);
    expect(order("First Song", "Album Song", "Duet", "Asha")).toEqual(["First Song", "Album Song", "Duet", "Asha"]);
    expect(find.mock.calls.filter(([text]) => text)).toEqual([["asha"]]);
    await search("big");
    expect(order("First Song", "Second Song", "Big Film", "Asha")).toEqual(["First Song", "Second Song", "Big Film"]);
    expect(languages()).toBe(0);
  });

  it("an older text never replaces a newer one, also not after deleting", async () => {
    await open();
    await type("asha");
    await wait(79);
    await type("bela");
    await wait(79);
    expect(screen.queryByText("Asha")).toBeNull();
    await wait(1);
    expect(screen.getByText("Bela")).toBeTruthy();
    await wait(1000);
    expect(screen.queryByText("Asha")).toBeNull();

    await type("asha");
    await wait(40);
    await type("");
    expect(languages()).toBe(LANGUAGES.length); // at once
    expect(screen.queryByText("Bela")).toBeNull();
    await wait(1000);
    expect(screen.queryByText("Asha")).toBeNull();
    await type("d");
    await wait(79);
    expect(languages()).toBe(LANGUAGES.length); // and not "Bela" again
    await wait(1);
    expect(screen.getByText("Dev")).toBeTruthy();
  });

  it("the songs open in the middle of a word: only the last text gets an answer", async () => {
    const { app } = await open();
    const { lib } = app.songs;
    app.songs.lib = null;
    await act(() => app.songs.tell());
    expect(languages()).toBe(LANGUAGES.length); // before the first letter there is nothing to wait for
    await search("asha");
    expect([told(), languages()]).toEqual([WORDS.loading, LANGUAGES.length]);
    await type("bel");
    app.songs.lib = lib;
    await act(() => app.songs.tell());
    await type("bela");
    await wait(80);
    expect(order("Asha", "Bela")).toEqual(["Bela"]);
    await type("");
    app.songs.lib = null;
    await act(() => app.songs.tell());
    expect(screen.queryByText(WORDS.loading)).toBeNull();
  });

  it("a single letter that finds nothing says nothing yet", async () => {
    await open();
    await search("x");
    expect(told()).toBe("");
    expect(languages()).toBe(LANGUAGES.length);
    await search("  ");
    expect([told(), languages()]).toEqual(["", LANGUAGES.length]);
  });

  it("a pasted page of text is cut, so that the search stays quick", async () => {
    await open();
    expect(box().props["maxLength"]).toBe(100);
  });

  it("the list begins at its top again with every new answer", async () => {
    await open();
    await search("asha");
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 0, animated: false });
    scrollTo.mockClear();
    await type("ash");
    expect(scrollTo).not.toHaveBeenCalled();
    await wait(80);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });
});

describe("songs of the chart", () => {
  const arrive = async (app: PretendApp) => {
    addChart(app.songs.lib!, [CHART_SONG]);
    await act(() => app.songs.tell());
  };

  it("that come after the last letter stand below everything else, so that nothing moves", async () => {
    const { app, at } = await open();
    await search("asha");
    const before = read().filter((text) => !/results?$/.test(text));
    await arrive(app);
    const after = read().filter((text) => !/results?$/.test(text));
    expect(after.slice(0, before.length)).toEqual(before);
    expect(after.slice(before.length)).toEqual(expect.arrayContaining([SEARCH.late, "Chart Song"]));
    await type("");
    await search("asha");
    expect(screen.queryByText(SEARCH.late)).toBeNull();
    expect(order("First Song", "Chart Song", "Asha").at(-1)).toBe("Asha");
    await fireEvent.press(screen.getByText("Chart Song"));
    expect(at()).toBe("/song/2001?from=search");
  });

  it("are shown at once where nothing was found before", async () => {
    const { app } = await open();
    await search("chart");
    expect(told()).toBe(nothingFound("chart", fold("chart")));
    await arrive(app);
    expect([told(), screen.queryByText(SEARCH.late)]).toEqual([SEARCH.found(1), null]);
    expect(screen.getByText("Chart Song")).toBeTruthy();
  });

  it("a newer song list with other rows: the same songs, and the last finds without those that are gone", async () => {
    const { app } = await open();
    await search("tamil");
    await fireEvent.press(screen.getByText("Tamil Song"));
    await act(() => router.back());
    await search("ninth");
    await fireEvent.press(screen.getByText("Ninth Song"));
    await act(() => router.back());
    app.songs.lib = await openLibrary({ ...structuredClone(FILE), version: "1111111111", songs: FILE.songs.filter(([id]) => id !== 1009).toReversed() });
    await act(() => app.songs.tell());
    await search("tamil");
    expect(screen.getAllByText("Tamil Song")).toHaveLength(1);
    await type("");
    expect(order("Tamil Song", "Ninth Song")).toEqual(["Tamil Song"]);
  });
});

describe("clearing the history", () => {
  /** Search stays open under the page that clears */
  const find = async (page: ReactElement) => {
    const { app } = await show(<><SearchPage />{page}</>, "/search");
    await search("tamil");
    await fireEvent.press(screen.getByText("Tamil Song"));
    await act(() => router.back());
    await type("");
    expect(order(SEARCH.last, "Tamil Song")).toEqual([SEARCH.last, "Tamil Song"]);
    return app;
  };

  it("in History takes the last finds away too, also from a Search that is still open", async () => {
    const app = await find(<HistoryPage />);
    app.store.opened = [app.songs.kept(0)];
    await act(() => app.store.tell());
    await fireEvent.press(await screen.findByRole("button", { name: LIBRARY.clearHistory }));
    await fireEvent.press(screen.getAllByRole("button", { name: LIBRARY.clearHistory }).at(-1)!);
    expect(order(SEARCH.last, "Tamil Song")).toEqual([]);
  });

  it("in Settings does the same", async () => {
    await find(<SettingsPage />);
    await fireEvent.press(await screen.findByRole("button", { name: SETTINGS.clear }));
    await fireEvent.press(screen.getByRole("button", { name: SETTINGS.clearYes }));
    expect(order(SEARCH.last, "Tamil Song")).toEqual([]);
  });
});

describe("the keyboard", () => {
  it("is open when the listener comes from the box of Home, every time, and the box is empty then", async () => {
    const { at } = await open("/search?type=1");
    expect(box().props["autoFocus"]).toBeDefined();
    expect(at()).toBe("/search");
    await wait(200);
    expect(focus).toHaveBeenCalledTimes(1);
    await search("asha");
    await fireEvent.press(screen.getByText("First Song"));
    expect(at()).toBe("/song/1001?from=search");
    await act(() => openSearch());
    await wait(200);
    expect(at()).toBe("/search");
    expect(focus).toHaveBeenCalledTimes(2);
    expect(box().props["value"]).toBe("");
    expect(languages()).toBe(LANGUAGES.length);
  });

  it("stays closed when the listener comes from the tab, or goes back to what was found", async () => {
    await open();
    await wait(200);
    await search("asha");
    await fireEvent.press(screen.getByText("First Song"));
    await act(() => router.back());
    await wait(200);
    expect(focus).not.toHaveBeenCalled();
    expect([box().props["value"], screen.queryAllByText("First Song").length]).toEqual(["asha", 1]);
  });

  it("does not get in the way of the list: the first tap counts, and moving the list puts it away", async () => {
    await open();
    await search("asha");
    const list = screen.getByTestId("found");
    expect(list.props).toMatchObject({ keyboardShouldPersistTaps: "handled", keyboardDismissMode: "on-drag" });
  });

  it("its key Search opens the first result, also before the pause is over, and nothing where nothing is found", async () => {
    const { at } = await open();
    expect(box().props["returnKeyType"]).toBe("search");
    await fireEvent(box(), "submitEditing");
    await search("xqzt");
    await fireEvent(box(), "submitEditing");
    expect(at()).toBe("/search");
    await type("ninth song");
    await fireEvent(box(), "submitEditing");
    expect(at()).toBe("/song/1009?from=search");
    await act(() => router.back());
    await search("music man");
    await fireEvent(box(), "submitEditing");
    expect(at()).toBe("/song/1001?from=search");
  });

  it("Clear empties the box and keeps the keyboard", async () => {
    await open();
    expect(screen.queryByRole("button", { name: SEARCH.clear })).toBeNull();
    await search("asha");
    await fireEvent.press(screen.getByRole("button", { name: SEARCH.clear }));
    expect(box().props["value"]).toBe("");
    expect(focus).toHaveBeenCalledTimes(1);
    expect([told(), languages()]).toEqual(["", LANGUAGES.length]);
    expect(screen.queryByRole("button", { name: SEARCH.clear })).toBeNull();
  });
});

describe("before the first letter", () => {
  it("every language is a button, with its name in its own letters, and leads to its songs, also while these still open", async () => {
    const { app, at } = await open();
    app.songs.lib = null;
    await act(() => app.songs.tell());
    expect(languages()).toBe(LANGUAGES.length);
    expect(within(screen.getByRole("button", { name: "Tamil" })).getByText(`\u200e${OWN_NAMES["ta"]}  Tamil`)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Tamil" }));
    expect(at()).toBe("/list?language=Tamil");
  });

  it("what was opened from Search stands there, newest first, each once, five at most", async () => {
    const { app, at } = await open();
    expect(screen.queryByText(SEARCH.last)).toBeNull();
    const back = () => act(() => router.back());
    for (const [text, name] of [["ninth", "Ninth Song"], ["big", "Big Film"], ["dev", "Dev"], ["asha", "First Song"], ["duet", "Duet"], ["lonely", "Lonely Song"], ["asha", "First Song"]] as const) {
      await search(text);
      await fireEvent.press(screen.getAllByText(name)[0]!);
      await back();
    }
    await type("");
    expect(read().slice(read().indexOf(SEARCH.last)).filter((text) => ["First Song", "Lonely Song", "Duet", "Dev", "Big Film", "Ninth Song"].includes(text))).toEqual(["First Song", "Lonely Song", "Duet", "Dev", "Big Film"]);
    await fireEvent.press(screen.getByRole("button", { name: `Dev, ${SEARCH.singer}` }));
    expect(at()).toBe("/list?singer=Dev");
    await back();
    await fireEvent.press(screen.getByText("Duet"));
    expect(at()).toBe("/song/1004?from=search");
    // Only in memory, and only in this run of the app
    expect([[...app.store.settings], app.store.opened, app.store.liked]).toEqual([[], [], []]);
  });

  it("a page that is made anew still knows them, another run of the app does not", async () => {
    const { app } = await open();
    await search("ninth");
    await fireEvent.press(screen.getByText("Ninth Song"));
    await screen.unmount();
    await open("/search", app);
    expect(screen.getByText("Ninth Song")).toBeTruthy();
    await screen.unmount();
    await open("/search");
    expect(screen.queryByText("Ninth Song")).toBeNull();
  });
});

describe("artist songs", () => {
  const withOwn = async (count = ARTIST_SONGS.length) => {
    const app = await pretendApp();
    app.player.on = true;
    app.artists.songs = Array.from({ length: count }, (_, i) => ARTIST_SONGS[i] ?? { ...ARTIST_SONGS[0]!, id: `test0001${String(i).padStart(2, "0")}`, title: `Farah ${i}` });
    return open("/search", app);
  };

  it("stand below the others under a name of their own, and a tap plays them here", async () => {
    const { app, at } = await withOwn();
    await search("farah");
    expect(order(SEARCH.artistSongs, "Own Song", "Night Song", "Morning Song")).toEqual([SEARCH.artistSongs, "Own Song", "Night Song"]);
    expect(told()).toBe(SEARCH.found(2));
    await fireEvent.press(screen.getByText("Own Song"));
    expect(at()).toBe("/search");
    expect([app.player.now?.title, app.player.queue.map((song) => song.title)]).toEqual(["Own Song", ["Night Song"]]);
    await type("");
    expect(order(SEARCH.last, "Own Song")).toEqual([SEARCH.last, "Own Song"]);
    await search("morn");
    await fireEvent(box(), "submitEditing");
    expect([app.player.now?.title, app.player.queue]).toEqual(["Morning Song", []]);
  });

  it("wait for the listed songs, and are never too many to draw", async () => {
    const { app } = await withOwn(60);
    const { lib } = app.songs;
    app.songs.lib = null;
    await act(() => app.songs.tell());
    await search("farah");
    expect([told(), screen.queryByText("Own Song")]).toEqual([WORDS.loading, null]);
    app.songs.lib = lib;
    await act(() => app.songs.tell());
    expect(told()).toBe(SEARCH.found(10));
  });

  it("nothing hints at them as long as there are none", async () => {
    await open();
    await search("song");
    expect(screen.queryByText(SEARCH.artistSongs)).toBeNull();
  });
});

describe("for a screen reader", () => {
  it("says how many results there are, on Android by watching, on an iPhone by telling", async () => {
    await open();
    expect(screen.getByTestId("said").props["accessibilityLiveRegion"]).toBe("polite");
    await search("bela");
    const count = screen.getAllByRole("button").length;
    expect(count).toBeGreaterThan(2);
    expect(told()).toBe("3 results");
    expect(announce).toHaveBeenLastCalledWith("3 results", { queue: true });
    await search("ninth");
    expect(told()).toBe("1 result");
    await search("xqzt");
    expect(told()).toMatch(/^We don't have this song yet/);
    await type("");
    expect(told()).toBe("");
    expect(announce).toHaveBeenCalledTimes(3);
    jest.replaceProperty(Platform, "OS", "android");
    await search("bela");
    expect([told(), announce.mock.calls.length]).toEqual(["3 results", 3]);
    jest.restoreAllMocks();
  });

  it("every part has a name", async () => {
    await open();
    expect(box().props["accessibilityLabel"]).toBe("Search for a song, film or singer");
    expect(screen.getByRole("header", { name: SEARCH.languages })).toBeTruthy();
    await search("a");
    expect(screen.getByRole("button", { name: SEARCH.clear })).toBeTruthy();
    await search("music");
    expect(screen.getByRole("button", { name: `Music Man, ${SEARCH.composer}` })).toBeTruthy();
    await search("small");
    expect(screen.getByRole("button", { name: "Small Album, Album, 2005" })).toBeTruthy();
  });
});

it("strange titles are shown in full: 300 letters, page code, Tamil letters", async () => {
  const long = "Dil ".repeat(75).trim();
  const [code, tamil] = ["<b>Bold</b> & <img src=x onerror=alert(1)>", "உயிரே உயிரே"];
  const file: SongFile = {
    ...structuredClone(FILE), films: [[`${long} Film`, 1], [code, 0]], singers: [`${long} Singer`, tamil],
    songs: [[1, long, 0, [0], 2001, "hi", 0], [2, code, 1, [1], 2002, "hi", 0], [3, `Uyire ${tamil}`, -1, [1], 1998, "ta", 0]], music: [],
  };
  await open("/search", await appWith(file));
  await search("dil dil");
  for (const text of [long, `${long} Film`, `${long} Singer`]) {
    for (const found of screen.getAllByText(text)) expect(found.props["numberOfLines"]).toBeUndefined();
  }
  await search("bold");
  expect(screen.getAllByText(code).length).toBeGreaterThan(0);
  await search("uyire");
  expect(screen.getByText(`Uyire ${tamil}`)).toBeTruthy();
});

it("the part of a name that fits the typed text", () => {
  const part = (name: string, typed: string) => { const [start, end] = matchIn(name, typed); return name.slice(start, end); };
  expect(part("Arijit Singh", "arij")).toBe("Arij");
  expect(part("Arijit Singh", "sin")).toBe("Sin");
  expect(part("Arijit Singh", "arijit")).toBe("Arijit");
  expect(part("Arijit Singh", "arijit s")).toBe("Arijit S");
  expect(part("Shaan", "sh")).toBe("Sh");
  expect(part("Shahrukh", "shah ru")).toBe("Shahru");
  expect(part("Seema", "si")).toBe("See");
  expect(part("Xavier", "k")).toBe("X");
  expect(part("K. S. Chithra", "ks chi")).toBe("K. S. Chi");
  expect(part("तुम ही हो", "tum")).toBe("तुम");
  expect(part("तुम ही हो", "t")).toBe("तु");
  expect(part("Love 💔 Song", "love")).toBe("Love");
  expect(part("Love💔Song", "loves")).toBe("Love💔S");
  expect([matchIn("Arijit Singh", "xyz"), matchIn("Arijit Singh", ""), matchIn("", "a"), matchIn("தமிழ்", "தமிழ்")]).toEqual([[0, 0], [0, 0], [0, 0], [0, 0]]);
});
