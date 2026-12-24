// The next songs on the page of a song: how they are dealt, how they stay, and what Back, a newer list and Apple do to them.
// Tests 10, 11, 14 and 28 of HANDOVER-APP.md as far as they are about this page, and its sections 6.6 and 7.2. A single card has its tests in parts/card.test.tsx.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { PhoneClips } from "../../apple/clips.ts";
import type { Heard, Sound } from "../../apple/sound.ts";
import type { Dealt } from "../../contracts.ts";
import { openSong } from "../../go.ts";
import type { SongCardProps } from "../../parts/card.tsx";
import { TWICE } from "../../parts/taps.ts";
import { LIGHT } from "../../parts/theme.ts";
import { type Card, factsOf, openLibrary, reasonText, type SongFile } from "../../shared.ts";
import { FILE, type PretendApp, pretendApp, PretendSongs, PretendSwitches, ROW, show } from "../../test/pretend.tsx";
import { PretendScreen } from "../../test/screen.ts";
import { SONG } from "../../texts.ts";
import { PhoneVisit } from "../../visit.ts";
import { SongPage } from "../song.tsx";

jest.mock("expo-audio", () => ({})); // its phone half is missing here, and the sound is a pretend one

/** What each card was last drawn with, by the number of its song. The cards are the real ones */
const mockDrawn = new Map<number, SongCardProps>();
jest.mock("../../parts/card.tsx", () => {
  const real = jest.requireActual("../../parts/card.tsx") as { SongCard: (props: SongCardProps) => React.ReactNode };
  const { createElement } = require("react") as typeof import("react");
  const { useApp } = require("../../app-context.tsx") as typeof import("../../app-context.tsx");
  return { ...real, SongCard: (props: SongCardProps) => { mockDrawn.set(Number(useApp().songs.keyOf(props.row).slice(2)), props); return createElement(real.SongCard, props); } };
});

/** The nine songs of the tests, and two hundred more by singers of their own, so that there is always something left to deal */
const MANY: SongFile = {
  ...FILE,
  singers: [...FILE.singers, ...Array.from({ length: 200 }, (_, i) => `Singer ${i}`)],
  songs: [...FILE.songs, ...Array.from({ length: 200 }, (_, i): SongFile["songs"][number] => [3001 + i, `Song number ${i}`, -1, [FILE.singers.length + i], 1980 + (i % 40), "hi", 0])],
};
const library = (change: Partial<SongFile> = {}) => openLibrary(structuredClone({ ...MANY, ...change }));
const phone = async (changes: Parameters<typeof pretendApp>[0] = {}) => pretendApp({ songs: new PretendSongs(await library()), ...changes });

const settle = () => act(async () => { jest.advanceTimersByTime(10); });
const later = () => act(async () => { jest.advanceTimersByTime(TWICE + 1); });
const change = (to: () => void) => act(async () => to());
async function open(address = "/song/1001?from=search", app?: PretendApp) {
  mockDrawn.clear();
  const shown = await show(<SongPage />, address, app ?? (await phone()));
  await settle();
  return shown;
}
async function press(name: string | RegExp) {
  await later();
  await fireEvent.press(screen.getAllByRole("button", { name })[0]!);
  await settle();
}
const title = () => screen.getAllByRole("header")[0]?.children.join("");
const labels = (name: RegExp) => screen.queryAllByRole("button", { name }).map((one) => String(one.props["accessibilityLabel"]));
/** The titles on the cards in sight, in order */
const cards = () => labels(/^Skip(ped)? /).map((label) => label.replace(/^Skip(ped)? /, ""));
const idOf = (app: PretendApp, name: string | undefined) => app.songs.lib!.shop.songs.find((_, row) => app.songs.kept(row).title === name)?.id ?? 0;
const ids = (app: PretendApp) => cards().map((name) => idOf(app, name));
const front = (name: string | undefined) => new RegExp(`^${name}, `);
/** The colour that a title stands on */
function ground(name: string | undefined) {
  let one = screen.getAllByText(name ?? "").find((text) => text.props["accessibilityRole"] === "header")?.parent;
  while (one && !StyleSheet.flatten(one.props["style"])?.backgroundColor) one = one.parent;
  return StyleSheet.flatten(one?.props["style"])?.backgroundColor as string | undefined;
}

let deals: jest.Spied<PretendApp["visit"]["deal"]>;
const counted = (app: PretendApp) => { deals = jest.spyOn(app.visit, "deal"); return app; };
afterEach(() => { jest.restoreAllMocks(); });

it("14: five cards with the website's reasons, in their order, on walls that tell them apart. A song keeps its colour when it is opened", async () => {
  const { app } = await open();
  const lib = app.songs.lib!;
  expect(cards()).toHaveLength(5);
  const drawn = ids(app).map((id) => mockDrawn.get(id)!);
  expect(drawn.map(({ place, from, real }) => [place, from, real])).toEqual([1, 2, 3, 4, 5].map((place) => [place, ROW.first, true]));
  const house = (row: number) => { const { film, id } = lib.shop.song(row); return film >= 0 ? `film ${film}` : id; };
  const page = [{ row: ROW.first, wall: ground("First Song") }, ...drawn.map(({ row, wall, card }) => {
    expect(card.row).toBe(row);
    expect(screen.getAllByText(reasonText(lib, card)).length).toBeGreaterThan(0);
    expect(ground(factsOf(lib, row).title)).toBe(LIGHT.wall(wall));
    return { row, wall: LIGHT.wall(wall) };
  })];
  for (const one of page) for (const other of page) expect(one.wall === other.wall).toBe(house(one.row) === house(other.row));
  for (const name of cards()) {
    const before = ground(name);
    await press(front(name));
    expect([title(), ground(name)]).toEqual([name, before]);
    await press("Back");
    expect(ground("First Song")).toBe(page[0]?.wall);
  }
});

it("7.2: \"Five more\" brings five others, says nothing to anybody, and leads to the first of them. A double tap counts once", async () => {
  const spoken = jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {});
  const app = counted(await phone());
  await open("/song/1001?from=search", app);
  const before = cards();
  await press(SONG.fiveMore);
  await fireEvent.press(screen.getByRole("button", { name: SONG.fiveMore })); // the second half of a double tap
  await settle();
  expect(deals).toHaveBeenCalledTimes(2);
  expect([cards().length, cards().filter((name) => before.includes(name))]).toEqual([5, []]);
  expect(spoken.mock.calls.map(([, what]) => what)).toEqual(["focus"]);
  expect([app.visit.ways, app.visit.rows, app.votes.sent, app.store.opened.length]).toEqual([[[ROW.first, "search"]], [ROW.first], [], 1]);
});

it("the cards stay until the next five are there, however long that takes, and nobody asks twice", async () => {
  const app = counted(await phone());
  await open("/song/1001?from=search", app);
  const before = cards();
  let done: (dealt: Dealt) => void = () => {};
  deals.mockImplementation(() => new Promise((answer) => { done = answer; }));
  await press(SONG.fiveMore);
  expect([cards(), !!screen.getByRole("button", { name: SONG.fiveMore, busy: true })]).toEqual([before, true]);
  await press(SONG.fiveMore);
  expect(deals).toHaveBeenCalledTimes(2);
  await change(() => done({ cards: [{ row: ROW.tamil, reason: "popular", because: -1, src: "fallback" } as unknown as Card], real: true }));
  expect([cards(), !!screen.getByRole("button", { name: SONG.fiveMore, busy: false })]).toEqual([["Tamil Song"], true]);
});

it("nothing left to deal, or no answer: the page says so and leads on", async () => {
  for (const deal of [async () => ({ cards: [], real: true }), async () => { throw new Error("no"); }]) {
    const app = await phone();
    app.visit.deal = deal;
    const { at } = await open("/song/1001", app);
    expect([!!screen.getByText(SONG.none), labels(/^Five more$/)]).toEqual([true, []]);
    await press(SONG.another);
    expect(at()).toBe("/search?type=1");
  }
});

it("11: stand-in cards come without a word about it and are no votes. The real list changes nothing on screen", async () => {
  const app = await phone();
  app.songs.standIns.add(ROW.first);
  await open("/song/1001?from=search", app);
  const before = cards();
  expect(before).toHaveLength(5);
  expect(screen.queryByText(/wrong|error|sorry|internet/i)).toBeNull();
  await press(`Like ${before[0]}`);
  expect([app.store.liked.length, app.votes.sent]).toEqual([1, []]);
  app.songs.lib!.shop.next.set(ROW.first, [[ROW.tamil, 99, "played"]] as never);
  await change(() => { app.songs.standIns.clear(); app.songs.tell(); });
  await settle();
  expect(cards()).toEqual(before);
});

it("Back after three songs: each page is as it was left, and the visit does not change. Only its \"Five more\" does that, once", async () => {
  const app = counted(await phone());
  const { at } = await open("/song/1001?from=search", app);
  const first = cards();
  await press(`Like ${first[0]}`);
  await press(`Skip ${first[1]}`);
  await press(front(first[2]));
  expect([title(), at()]).toEqual([first[2], `/song/${idOf(app, first[2])}?from=card`]);
  const second = cards();
  await press(front(second[4]));
  expect(title()).toBe(second[4]);
  const [ways, rows, history] = [[...app.visit.ways], [...app.visit.rows], app.store.opened.map(({ key }) => key)];
  expect(ways.map(([, from]) => from)).toEqual(["search", "card", "card"]);

  await press("Back");
  expect([title(), cards()]).toEqual([first[2], second]);
  await press("Back");
  expect([title(), cards()]).toEqual(["First Song", first]);
  expect(labels(/^(Liked|Skipped) /)).toEqual([`Liked ${first[0]}`, `Skipped ${first[1]}`]);
  expect([app.visit.ways, app.visit.rows, app.store.opened.map(({ key }) => key)]).toEqual([ways, rows, history]);
  expect(deals).toHaveBeenCalledTimes(3);

  await press(SONG.fiveMore);
  expect([app.visit.ways.slice(3), app.visit.rows.at(-1)]).toEqual([[[ROW.first, "card"]], ROW.first]);
  await press(SONG.fiveMore);
  expect([app.visit.ways.length, deals.mock.calls.length]).toEqual([4, 5]);
});

it("a like on its own card stays the newest of the visit when \"Five more\" follows", async () => {
  const { app } = await open();
  const [liked] = cards();
  await press(`Like ${liked}`);
  await press(SONG.fiveMore);
  expect([app.visit.ways.length, app.songs.kept(app.visit.rows.at(-1)!).title]).toEqual([1, liked]);
});

it("a page that was left before its cards came has them when Back leads to it", async () => {
  const app = counted(await phone());
  app.switches.clips = true;
  const real = app.visit.deal.bind(app.visit);
  let done = () => {};
  const early = await (async () => { app.visit.opened(ROW.first, "search"); const dealt = await real(); app.visit.ways.length = 0; return dealt; })();
  deals.mockClear().mockImplementationOnce(() => new Promise((answer) => { done = () => answer(early); }));
  await open("/song/1001?from=search", app);
  expect([cards(), !!screen.getByText(SONG.loadingNext)]).toEqual([[], true]);
  await change(() => openSong("a:1007", "card"));
  await settle();
  const here = ids(app);
  expect([title(), here.length > 0]).toEqual(["Tamil Song", true]);
  await change(() => done());
  expect([title(), ids(app)]).toEqual(["Tamil Song", here]);
  expect(app.clips.wanted).toEqual([[1007, ...here]]); // nothing for the hidden page
  await press("Back");
  expect([title(), cards()]).toEqual(["First Song", early.cards.map(({ row }) => app.songs.kept(row).title)]);
  expect(app.clips.inSight).toEqual([1001, ...ids(app)]);
  expect(deals).toHaveBeenCalledTimes(2);
});

it("the same with the real visit: every page gets the cards of its own song, and \"Five more\" after Back moves that song to the end", async () => {
  const { songs, store } = await phone();
  const app = await phone({ songs, store, visit: new PhoneVisit({ songs, store, now: Date.now, random: () => 0, uuid: () => "one visit" }) });
  const next = songs.next.bind(songs);
  let go = () => {};
  songs.next = (rows) => { songs.next = next; return new Promise((done) => { go = () => done(next(rows)); }); };
  await open("/song/1001?from=search", app);
  expect(cards()).toEqual([]);
  await change(() => openSong("a:1007", "card"));
  await settle();
  const second = cards();
  expect([title(), second.length > 0, app.visit.rows]).toEqual(["Tamil Song", true, [ROW.first, ROW.tamil]]);
  await change(() => go());
  await press("Back");
  const first = cards();
  expect([title(), first.length, first.filter((name) => second.includes(name)), app.visit.rows]).toEqual(["First Song", 5, [], [ROW.first, ROW.tamil]]);
  await press(SONG.fiveMore);
  expect([cards().filter((name) => first.includes(name)), app.visit.rows]).toEqual([[], [ROW.tamil, ROW.first]]);
  expect(JSON.parse(store.setting("visit") ?? "")).toMatchObject({ songs: [1007, 1001] });
  expect(store.opened.map(({ key }) => key)).toEqual(["a:1001", "a:1007"]);
});

it("10: a newer list with other rows: the page, its cards, their colours and votes stay, and a tap means the same song", async () => {
  const { app, at } = await open();
  const before = cards();
  await press(`Like ${before[1]}`);
  const walls = ["First Song", ...before].map(ground);
  const newer = await library({ version: "fedcba9876", songs: MANY.songs.toReversed() });
  await change(() => { app.songs.lib = newer; app.songs.tell(); });
  await settle();
  expect([title(), cards(), ["First Song", ...before].map(ground)]).toEqual(["First Song", before, walls]);
  expect(labels(/^Liked /)).toEqual([`Liked ${before[1]}`]);
  expect(app.visit.ways).toHaveLength(1);
  await press(`Like ${before[2]}`);
  expect(app.store.liked[0]?.title).toBe(before[2]);
  expect(app.votes.sent.at(-1)).toMatchObject({ from: app.songs.rowOf("a:1001"), to: app.songs.rowOf(`a:${idOf(app, before[2])}`), card: 3 });
  await press(front(before[3]));
  expect(at()).toBe(`/song/${idOf(app, before[3])}?from=card`);
});

it("10: what a newer list does not have any more goes: a card, or the cards of a song that has left", async () => {
  const { app } = await open();
  const [lost, ...others] = cards();
  await change(async () => { app.songs.lib = await library({ songs: MANY.songs.filter(([id]) => id !== idOf(app, lost)) }); app.songs.tell(); });
  await settle();
  expect([title(), cards()]).toEqual(["First Song", others]);
  await change(async () => { app.songs.lib = await library({ songs: MANY.songs.filter(([id]) => id !== 1001) }); app.songs.tell(); });
  await settle();
  expect([title(), cards(), !!screen.getByText(SONG.left)]).toEqual(["First Song", [], true]);
});

it("only the page in sight wants anything from Apple: one call for the song and its cards, none while clips are off", async () => {
  const { app } = await open();
  expect([app.clips.wanted, app.switches.asked]).toEqual([[], 1]);
  await change(() => { app.switches.clips = true; app.switches.tell(); });
  const first = [1001, ...ids(app)];
  expect(app.clips.wanted).toEqual([first]);
  await press(`Hear a clip of ${cards()[0]}`);
  expect(app.clips.playing).toBe(first[1]);
  await press(front(cards()[1]));
  const second = [first[2], ...ids(app)];
  expect([app.clips.playing, app.clips.wanted, app.clips.inSight, app.switches.asked]).toEqual([0, [first, second], second, 2]);
  await press("Back");
  expect([app.clips.wanted, app.switches.asked]).toEqual([[first, second, first], 3]);
  await press(SONG.fiveMore);
  expect(app.clips.wanted[3]).toEqual([1001, ...ids(app)]);
});

// The real clips behind the page, with a made-up Apple and sound
const apple = jest.fn<(address: string) => Promise<Response>>();
const fetched = globalThis.fetch;
class Speaker implements Sound {
  now = "";
  play(address: string, tell: (now: Heard) => void) { this.now = address; tell("playing"); }
  stop() { this.now = ""; }
}
beforeEach(() => {
  apple.mockReset().mockImplementation(async (address) => Response.json({
    results: new URL(address).searchParams.get("id")!.split(",").map(Number).map((trackId) => ({
      wrapperType: "track", kind: "song", trackId, trackViewUrl: `https://music.apple.com/in/album/test-song/2?i=${trackId}&uo=4`,
      artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${trackId}/100x100bb.jpg`, previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/test/${trackId}.m4a`,
    })),
  }));
});
afterEach(() => { globalThis.fetch = fetched; });
async function withApple() {
  const switches = new PretendSwitches();
  switches.clips = true;
  const sound = new Speaker();
  const app = await phone({ switches, clips: new PhoneClips({ switches, sound, screen: new PretendScreen() }) });
  globalThis.fetch = apple as unknown as typeof fetch;
  return { app, sound };
}
const asked = () => apple.mock.calls.map(([address]) => new URL(address).searchParams.get("id"));

it("25: the clip of a card stops when \"Five more\" takes the card away, that of the song goes on, and both stop when the page is left", async () => {
  const { app, sound } = await withApple();
  await open("/song/1001?from=search", app);
  await press(`Hear a clip of ${cards()[0]}`);
  expect(sound.now).toContain(String(ids(app)[0]));
  await press(SONG.fiveMore);
  expect([sound.now, app.clips.playing]).toEqual(["", 0]);
  await press("Hear a clip of First Song");
  await press(SONG.fiveMore);
  expect(app.clips.playing).toBe(1001);
  await press(front(cards()[0]));
  expect([sound.now, app.clips.playing]).toEqual(["", 0]);
  await press("Back");
  expect(app.clips.playing).toBe(0);
});

it("28: many song pages quickly one after the other: 15 calls in a minute at most, and hidden pages ask for nothing", async () => {
  const { app } = await withApple();
  await open("/song/1001?from=search", app);
  expect(asked()).toEqual([[1001, ...ids(app)].join()]);
  for (let i = 0; i < 20; i++) {
    await change(() => openSong(`a:${3181 + i}`, "search"));
    await settle();
  }
  expect([title(), asked().length]).toEqual(["Song number 199", 15]);
  await act(async () => { await jest.advanceTimersByTimeAsync(60_000); });
  // Of all the pages that had to wait, only the one in sight is asked about
  expect(asked().slice(15)).toEqual([[3200, ...ids(app)].join()]);
});
