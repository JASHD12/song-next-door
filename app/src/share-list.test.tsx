// A playlist goes to a friend in a link and arrives there: "Share", the page of the friend, and "Keep this playlist".
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { testRouter } from "expo-router/testing-library";
import { AccessibilityInfo, Share } from "react-native";
import { AppProvider } from "./app-context.tsx";
import type { App, Kept } from "./contracts.ts";
import { builtIn } from "./data.ts";
import { inLink, keepList, ShareList } from "./share-list.tsx";
import { addChart, type Library, listLink, openLibrary, readLink } from "./shared.ts";
import { link, openApp, settle } from "./test/phone.ts";
import { ARTIST_SONGS, CHART_SONG, pretendApp, type PretendApp, PretendSongs, PretendStore, ROW } from "./test/pretend.tsx";
import { SHARE } from "./texts.ts";

const SITE = "https://site.example";
let mockApp: PretendApp; // Jest wants this name
jest.mock("./start.ts", () => ({ makeApp: async () => mockApp }));

const share = jest.spyOn(Share, "share");
const said = jest.spyOn(AccessibilityInfo, "announceForAccessibility");

let time = 1_800_000_000_000;
beforeEach(async () => {
  share.mockReset().mockResolvedValue({ action: "sharedAction", activityType: undefined });
  said.mockReset();
  jest.spyOn(Date, "now").mockImplementation(() => time);
  time += 60_000;
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
});

/** The titles of the made-up songs on screen, from top to bottom */
const titles = () => screen.queryAllByRole("button").flatMap((button) => /^[A-Z][a-z]+(?: Song)?(?=,|$)/.exec(String(button.props["accessibilityLabel"]))?.[0] ?? []).filter((title) => / Song$|^Duet$/.test(title));
const songsOf = (app: App, rows: number[]) => rows.map((row) => app.songs.kept(row));
const linkTo = (name: string, ids: number[]) => SITE + listLink({ name, songs: ids.map((id) => ({ id })) });

const NAMES = ["Night drive", "Rain 🌧️🎵", "மழை பாடல்கள்", "<b>Loud</b> & \"quiet\"", "रात के गाने", "A", "x".repeat(80)];

describe("the way of a list", () => {
  it("1, 50 and 200 songs arrive in their order, through the app's own links, closed and open", async () => {
    const lib = await openLibrary(builtIn());
    const songs = new PretendSongs(lib);
    for (const [i, count] of [1, 50, 200].entries()) {
      // From all over the list, and not in its order
      const ids = Array.from({ length: count }, (_, n) => lib.shop.song((n * 7919 + i) % lib.shop.shipped).id);
      const store = new PretendStore();
      store.settings.set("welcome", "done");
      mockApp = await pretendApp({ songs, store });
      const name = NAMES[i] ?? "";
      const kept = ids.map((id) => songs.kept(lib.shop.rowOf.get(id) ?? -1));
      const { songs: inIt, without } = inLink(kept, songs);
      const address = SITE + listLink({ name, songs: inIt });
      expect([without, address.length < 2000]).toEqual(["", true]);
      const { at } = await openApp(count === 50 ? null : address);
      if (count === 50) await link(address);
      await settle();
      expect(at()).toBe("/shared");
      expect(screen.getByText(name)).toBeTruthy();
      expect(screen.getByText(count === 1 ? "1 song" : `${count} songs`)).toBeTruthy();
      await fireEvent.press(screen.getByLabelText(SHARE.keep));
      await settle();
      expect(mockApp.store.lists.map((list) => [list.playlist.name, list.songs])).toEqual([[name, kept]]);
      await screen.unmount();
    }
  }, 120_000);

  it("names with emoji, with letters of all kinds and with < are shown as they are", async () => {
    await openApp();
    for (const name of NAMES) {
      await link(linkTo(name, [1004, 1001]));
      await settle();
      expect([name, screen.queryAllByText(name).length > 0]).toEqual([name, true]);
    }
    await link(linkTo("", [1004]));
    await settle();
    expect(screen.getByText(SHARE.nameless)).toBeTruthy();
  });

  it("a cut, a changed and a foreign link say so, and lead to the search", async () => {
    const whole = linkTo("Night drive", [1001, 1004, 1007]);
    const changed = whole.replace(/.$/, (last) => (last === "a" ? "b" : "a"));
    for (const broken of [whole.slice(0, -1), whole.slice(0, -8), changed, `${SITE}/list`, `${SITE}/list#hello`, `${SITE}/list#${"a".repeat(5000)}`]) {
      const { at } = await openApp(broken);
      await settle();
      expect([at(), screen.queryAllByText(SHARE.broken).length > 0, screen.queryByLabelText(SHARE.keep)]).toEqual(["/shared", true, null]);
      await fireEvent.press(screen.getByLabelText(SHARE.find));
      expect(at()).toBe("/search");
      await screen.unmount();
    }
  });
});

describe("the page of the friend", () => {
  it("shows the songs in the order of the link. A tap opens one, and Back leads to the list and then to Home", async () => {
    const { at } = await openApp(linkTo("Night drive", [1004, 1001, 1007]));
    await settle();
    expect([titles(), screen.queryByText(SHARE.from) !== null, screen.queryByText("3 songs") !== null]).toEqual([["Duet", "First Song", "Tamil Song"], true, true]);
    await fireEvent.press(screen.getByLabelText(/^First Song/));
    expect(at()).toBe("/song/1001");
    await testRouter.back();
    expect(at()).toBe("/shared");
    await testRouter.back();
    expect(at()).toBe("/");
    expect(mockApp.store.lists).toEqual([]); // nothing is kept before a tap
  });

  it("waits until the songs are open", async () => {
    const { lib } = mockApp.songs;
    mockApp.songs.lib = null;
    await openApp(linkTo("Night drive", [1004, 1001]));
    await settle();
    expect([screen.queryByText("Loading songs…") !== null, titles(), screen.queryByLabelText(SHARE.keep)]).toEqual([true, [], null]);
    await act(async () => { mockApp.songs.lib = lib; mockApp.songs.tell(); });
    await settle();
    expect([titles(), screen.queryByText("2 songs") !== null]).toEqual([["Duet", "First Song"], true]);
  });

  it("a song of the chart comes late and gets its place. Songs that we do not have are counted, and not kept", async () => {
    const waiting: (() => void)[] = []; // one for each song that is not there
    const { songs } = mockApp;
    songs.wait = async (id) => { await new Promise<void>((done) => { waiting.push(done); }); return songs.rowOf(`a:${id}`); };
    await openApp(linkTo("Night drive", [1004, 999, CHART_SONG.id, 1001, 998]));
    await settle();
    expect([screen.queryByText("Loading songs…") !== null, titles()]).toEqual([true, []]);
    await act(async () => { addChart(songs.lib as Library, [CHART_SONG]); songs.tell(); for (const done of waiting) done(); });
    await settle();
    expect([titles(), screen.queryByText("3 songs, and 2 that we do not have") !== null]).toEqual([["Duet", "Chart Song", "First Song"], true]);
    await fireEvent.press(screen.getByLabelText(SHARE.keep));
    await settle();
    expect(mockApp.store.lists[0]?.songs.map(({ key }) => key)).toEqual(["a:1004", "a:2001", "a:1001"]);
  });

  it("waits for every song of the chart, not only for the first: they come in pieces", async () => {
    const arrive = new Map<number, () => void>();
    const { songs } = mockApp;
    const second = { ...CHART_SONG, id: 2002, title: "Second Song" };
    songs.wait = async (id) => { await new Promise<void>((done) => { arrive.set(id, done); }); return songs.rowOf(`a:${id}`); };
    const piece = (song: typeof CHART_SONG) => act(async () => { addChart(songs.lib as Library, [song]); songs.tell(); arrive.get(song.id)?.(); });
    await openApp(linkTo("Night drive", [CHART_SONG.id, 1004, second.id]));
    await settle();
    await piece(CHART_SONG);
    await settle();
    expect([screen.queryByText("Loading songs…") !== null, screen.queryByLabelText(SHARE.keep)]).toEqual([true, null]);
    await piece(second);
    await settle();
    expect([titles(), screen.queryByText("3 songs") !== null]).toEqual([["Chart Song", "Duet", "Second Song"], true]);
  });

  it("a link with songs from the charts of languages lets the app wait for those charts", async () => {
    const asked: unknown[] = [];
    const { songs } = mockApp;
    songs.wait = async (id, charts) => { asked.push([id, charts]); addChart(songs.lib as Library, [CHART_SONG], "kn"); return songs.rowOf(`a:${id}`); };
    await openApp(SITE + listLink({ name: "Night drive", songs: [{ id: 1004 }, { id: CHART_SONG.id, chart: "kn" }] }));
    await settle();
    expect([asked, titles()]).toEqual([[[CHART_SONG.id, ["kn"]]], ["Duet", "Chart Song"]]);
  });

  it("without a single song that we have, it leads to the search", async () => {
    await openApp(linkTo("Night drive", [998, 999]));
    await settle();
    expect([screen.queryByText(SHARE.none) !== null, screen.queryByLabelText(SHARE.keep)]).toEqual([true, null]);
  });

  it("a newer song list changes nothing on screen", async () => {
    await openApp(linkTo("Night drive", [1004, 1001]));
    await settle();
    const old = mockApp.songs.lib as Library;
    const newer = await openLibrary({ ...old.file, songs: old.file.songs.toReversed() });
    await act(async () => { mockApp.songs.lib = newer; mockApp.songs.tell(); });
    await settle();
    expect(titles()).toEqual(["Duet", "First Song"]);
  });
});

describe("Keep this playlist", () => {
  it("makes one playlist, however quickly somebody taps, and leads to it", async () => {
    const { at } = await openApp(linkTo("Night drive", [1004, 1001]));
    await settle();
    await act(async () => { const { onPress, onClick } = screen.getByLabelText(SHARE.keep).props as Record<string, (e: unknown) => void>; for (let i = 0; i < 3; i++) (onPress ?? onClick)?.({}); });
    await settle();
    expect(mockApp.store.lists.map(({ playlist, songs }) => [playlist.name, songs.map(({ title }) => title)])).toEqual([["Night drive", ["Duet", "First Song"]]]);
    expect(said.mock.calls).toEqual([[SHARE.kept]]);
    await fireEvent.press(screen.getByLabelText(SHARE.toKept));
    expect(at()).toBe("/playlist/1");
  });

  it("the same link again makes a second one with a number behind its name", async () => {
    for (let i = 0; i < 3; i++) {
      await openApp(linkTo("Night drive", [1004]));
      await settle();
      await fireEvent.press(screen.getByLabelText(SHARE.keep));
      await settle();
      await screen.unmount();
    }
    expect(mockApp.store.lists.map(({ playlist }) => playlist.name).toReversed()).toEqual(["Night drive", "Night drive 2", "Night drive 3"]);
  });

  it("another list that opens on the same page can be kept too", async () => {
    await openApp(linkTo("Night drive", [1004]));
    await settle();
    await fireEvent.press(screen.getByLabelText(SHARE.keep));
    await settle();
    await link(linkTo("Rain", [1001, 1007]));
    await settle();
    expect(screen.getByText("Rain")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(SHARE.keep));
    await settle();
    expect(mockApp.store.lists.map(({ playlist, songs }) => [playlist.name, songs.length])).toEqual([["Rain", 2], ["Night drive", 1]]);
  });

  it("a full phone leaves no half playlist behind, and another try is possible", async () => {
    const { store } = mockApp;
    const add = store.addTo.bind(store);
    let room = 1;
    store.addTo = async (id, song) => { if (!room--) throw new Error("full"); await add(id, song); };
    await openApp(linkTo("Night drive", [1004, 1001, 1007]));
    await settle();
    await fireEvent.press(screen.getByLabelText(SHARE.keep));
    await settle();
    expect([store.lists, screen.queryByText(SHARE.failed) !== null]).toEqual([[], true]);
    room = -1;
    await fireEvent.press(screen.getByLabelText(SHARE.keep));
    await settle();
    expect([store.lists.length, store.lists[0]?.songs.length, screen.queryByText(SHARE.failed)]).toEqual([1, 3, null]);
  });

  it("small and capital letters make no other name", async () => {
    const { store, songs } = mockApp;
    await store.makePlaylist("NIGHT drive");
    await keepList(store, "Night Drive", [songs.kept(ROW.first)]);
    expect(store.lists[0]?.playlist.name).toBe("Night Drive 2");
  });
});

describe("Share", () => {
  const draw = (songs: Kept[] | undefined, app: PretendApp = mockApp) => render(<AppProvider app={app}><ShareList name="Night drive" songs={songs} wall={1} /></AppProvider>);
  const message = () => (share.mock.calls[0]?.[0] as { message: string }).message;

  it("sends the name, how many songs there are, and the website's address", async () => {
    await draw(songsOf(mockApp, [ROW.duet, ROW.first]));
    await fireEvent.press(screen.getByLabelText("Share Night drive"));
    expect(message()).toBe(`Night drive: 2 songs\n${linkTo("Night drive", [1004, 1001])}`);
    expect(readLink(message().split("#")[1] ?? "")).toMatchObject({ name: "Night drive", songs: [{ id: 1004 }, { id: 1001 }] });
  });

  it("names the chart of a language that a song is from, also when only the library still has the song", async () => {
    const [row = -1] = addChart(mockApp.songs.lib as Library, [{ ...CHART_SONG, genre: "Kannada" }], "kn");
    const [first, news] = songsOf(mockApp, [ROW.first, row]) as [Kept, Kept];
    await draw([first, news, { ...news, key: "a:2077", language: "ta" }]);
    await fireEvent.press(screen.getByLabelText("Share Night drive"));
    expect(readLink(message().split("#")[1] ?? "")).toMatchObject({ charts: ["kn", "ta"], songs: [{ id: 1001 }, { id: 2001 }, { id: 2077 }] });
  });

  it("says before the tap which songs are not in the link: those by artists, and all after 200", async () => {
    const artists = ARTIST_SONGS.map((song) => mockApp.artists.kept(song));
    const [first, duet] = songsOf(mockApp, [ROW.first, ROW.duet]) as [Kept, Kept];
    await draw([artists[0]!, first, artists[1]!, duet]);
    expect(screen.getByText("The 2 full songs by artists are not in the link.")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Share Night drive"));
    expect(message()).toBe(`Night drive: 2 songs\n${linkTo("Night drive", [1001, 1004])}`);

    const many = Array.from({ length: 230 }, (_, i): Kept => ({ ...first, key: `a:${5000 + i}` }));
    expect(inLink([artists[0]!, ...many], mockApp.songs)).toMatchObject({ without: "The full song by an artist is not in the link. The link takes only the first 200 songs." });
    expect(inLink(many, mockApp.songs).songs.map(({ id }) => id)).toEqual(Array.from({ length: 200 }, (_, i) => 5000 + i));
  });

  it("is not there without an address of the website, without songs, and for artist songs alone", async () => {
    const songs = songsOf(mockApp, [ROW.first]);
    for (const [list, app] of [[songs, { ...mockApp, site: "" }], [[], mockApp], [undefined, mockApp], [[mockApp.artists.kept(ARTIST_SONGS[0]!)], mockApp]] as const) {
      await draw(list as Kept[] | undefined, app);
      expect(screen.queryAllByRole("button")).toEqual([]);
      await screen.unmount();
    }
  });
});
