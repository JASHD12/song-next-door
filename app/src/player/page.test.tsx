// The player: every button does what its label says. Below, the same screens with the real logic: tests 36, 38, 40 and 41 of HANDOVER-APP.md
import { describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { router } from "expo-router";
import { renderRouter } from "expo-router/testing-library";
import { AccessibilityInfo } from "react-native";
import { TWICE } from "../parts/taps.ts";
import { ARTIST_SONGS, pretendApp, type PretendApp, PretendArtists, PretendClips, PretendStore, PretendSwitches, show } from "../test/pretend.tsx";
import { PretendSound } from "../test/sound.ts";
import { MiniPlayer } from "./mini.tsx";
import { PlayerPage } from "./page.tsx";
import { clock, keyOf } from "./parts.tsx";
import { PhonePlayer } from "./player.ts";
import { ArtistShelf } from "./shelf.tsx";

let mockApp: PretendApp; // Jest wants this name
jest.mock("../start.ts", () => ({ makeApp: async () => mockApp }));

const ALL = ARTIST_SONGS.map(keyOf);
const FAILED = "Could not play this song. Check your connection.";
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
/** The times under the bar. The screen reader does not hear them: the bar says them better */
const time = (text: string) => screen.getByText(text, { includeHiddenElements: true });
/** Timers stand still in these tests */
const soon = (time = 1) => act(async () => { jest.advanceTimersByTime(time); });
const bar = () => screen.getByRole("adjustable", { name: "Place in the song" });

async function page(songs = ARTIST_SONGS) {
  const app = await pretendApp();
  app.artists.songs = songs;
  app.player.on = true;
  app.player.play(songs.map(keyOf));
  const { at } = await show(<PlayerPage />, "/player", app);
  const { player, store } = app;
  return { app, at, player, store, change: (to: Partial<NonNullable<typeof player.now>>) => act(async () => { player.now = { ...player.now!, ...to }; player.tell(); }) };
}

it("shows the song, and leads back when nothing was started yet or its song is taken away", async () => {
  const { player, at } = await page();
  expect(screen.getByText("Now playing")).toBeTruthy();
  expect(screen.getByRole("header", { name: "Own Song" })).toBeTruthy();
  expect(at()).toBe("/player");
  await act(async () => { player.now = null; player.tell(); });
  await soon();
  expect(at()).toBe("/");
  await screen.unmount();
  const app = await pretendApp();
  app.player.on = true;
  const empty = await show(<PlayerPage />, "/player", app);
  await soon();
  expect(empty.at()).toBe("/");
});

it("closes", async () => {
  const { at } = await page();
  await press("Close the player");
  expect(at()).toBe("/");
});

it("plays, pauses, and goes to the next song and to the one before", async () => {
  const { player, change } = await page();
  const before = jest.spyOn(player, "previous");
  await press("Pause");
  expect(player.now?.playing).toBe(false);
  await press("Play");
  expect(player.now?.playing).toBe(true);
  await press("Next song");
  expect(player.now?.title).toBe("Night Song");
  await press("Previous song");
  expect(before).toHaveBeenCalledTimes(1);
  await change({ waiting: true });
  expect(screen.getByRole("button", { name: "Pause", busy: true })).toBeTruthy();
});

it("the last song has no next one, unless all songs repeat", async () => {
  const { player } = await page(ARTIST_SONGS.slice(0, 1));
  expect(button("Next song")).toBeDisabled();
  expect(screen.getByText("No song comes after this one. You can add some in the menu of a song.")).toBeTruthy();
  await act(async () => { player.setRepeat("all"); });
  expect(button("Next song")).toBeEnabled();
});

it("Shuffle and Repeat show how they stand, and say it", async () => {
  const { player } = await page();
  const say = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
  await press("Shuffle");
  expect(player.shuffled).toBe(true);
  expect(screen.getByRole("button", { name: "Shuffle", selected: true })).toBeTruthy();
  await press("Shuffle");
  expect(player.shuffled).toBe(false);
  for (const [label, mode, words] of [["Repeat all songs", "all", "All songs repeat"], ["Repeat this song", "single", "This song repeats"], ["Stop repeating", "none", "Repeat is off"]] as const) {
    await press(label);
    expect([player.repeat, say.mock.calls.at(-1)?.[0]]).toEqual([mode, words]);
  }
  expect(screen.getByRole("button", { name: "Repeat all songs", selected: false })).toBeTruthy();
});

describe("the bar", () => {
  it("a screen reader moves it by ten seconds, and never out of the song", async () => {
    const { player, change } = await page();
    const step = (actionName: string) => fireEvent(bar(), "accessibilityAction", { nativeEvent: { actionName } });
    await change({ at: 65 });
    expect(bar().props["accessibilityValue"]).toEqual({ min: 0, max: 180, now: 65, text: "1 minute 5 seconds of 3 minutes 0 seconds" });
    await step("increment");
    expect(player.now?.at).toBe(75);
    await step("decrement");
    await step("decrement");
    expect(player.now?.at).toBe(55);
    await change({ at: 4 });
    await step("decrement");
    expect(player.now?.at).toBe(0);
    await change({ at: 175 });
    await step("increment");
    expect(player.now?.at).toBe(180);
  });

  it("a finger moves it, and the song follows when the finger is lifted", async () => {
    const { player, change } = await page();
    const move = jest.spyOn(player, "seek");
    const finger = (what: string, pageX: number, locationX = 0) => fireEvent(bar(), what, { nativeEvent: { pageX, locationX } });
    await fireEvent(bar(), "layout", { nativeEvent: { layout: { width: 300, height: 48, x: 0, y: 0 } } });
    await finger("responderGrant", 46, 30); // the bar begins at 16
    expect(time("0:18")).toBeTruthy();
    await finger("responderMove", 166);
    expect(time("1:30")).toBeTruthy();
    await change({ at: 20 }); // the song goes on, but the bar stays under the finger
    expect(time("1:30")).toBeTruthy();
    expect(move).not.toHaveBeenCalled();
    await finger("responderRelease", 900);
    expect(move.mock.calls).toEqual([[180]]);
    await finger("responderGrant", 46, 30);
    await finger("responderTerminate", 46);
    expect(move).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("played")).toHaveStyle({ width: "100%" });
  });

  it("writes times as people do", () => {
    expect([0, 9.9, 65, 599, 3600, 3725].map(clock)).toEqual(["0:00", "0:09", "1:05", "9:59", "1:00:00", "1:02:05"]);
  });
});

describe("the queue", () => {
  const titles = (player: { queue: { title: string }[] }) => player.queue.map(({ title }) => title);

  it("a double tap counts once, although by then another song stands under the finger", async () => {
    const { player } = await page();
    player.queue = [ARTIST_SONGS[1]!, ARTIST_SONGS[2]!, ARTIST_SONGS[1]!];
    await act(async () => { player.tell(); });
    const first = (name: RegExp) => fireEvent.press(screen.getAllByRole("button", { name })[0]!);
    await first(/^Remove/);
    await first(/^Remove/);
    expect(titles(player)).toEqual(["Morning Song", "Night Song"]);
    await soon(TWICE);
    await first(/^Remove/);
    expect(titles(player)).toEqual(["Night Song"]);
  });

  it("a tap goes on from that song", async () => {
    const { player } = await page();
    await press("Play Morning Song by Gopal");
    expect([player.now?.title, titles(player)]).toEqual(["Morning Song", []]);
  });

  it("songs go up and down and out, and the screen reader hears where they are now", async () => {
    const { player } = await page();
    const say = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    expect(screen.queryByRole("button", { name: "Up: Night Song" })).toBeNull(); // the first one
    expect(screen.queryByRole("button", { name: "Down: Morning Song" })).toBeNull(); // the last one
    await press("Down: Night Song");
    expect(titles(player)).toEqual(["Morning Song", "Night Song"]);
    expect(say).toHaveBeenLastCalledWith("Night Song is number 2 now");
    await press("Up: Night Song");
    expect(titles(player)).toEqual(["Night Song", "Morning Song"]);
    expect(say).toHaveBeenLastCalledWith("Night Song is number 1 now");
    await press("Remove Night Song from the queue");
    expect(titles(player)).toEqual(["Morning Song"]);
    expect(say).toHaveBeenLastCalledWith("Night Song is no longer in the queue");
  });

  it("the same song may wait twice", async () => {
    const { player } = await page();
    await act(async () => { player.addToQueue(ALL[1]!); });
    expect(screen.getAllByRole("button", { name: "Play Night Song by Farah" })).toHaveLength(2);
    await fireEvent.press(screen.getAllByRole("button", { name: "Remove Night Song from the queue" })[1]!);
    expect(titles(player)).toEqual(["Night Song", "Morning Song"]);
  });
});

it("the sleep timer: 15, 30, 45 or 60 minutes, the end of the song, or off", async () => {
  const { player } = await page();
  await press("Sleep timer");
  for (const name of ["15 minutes", "45 minutes", "60 minutes"]) expect(button(name)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Off", selected: true })).toBeTruthy();
  await press("30 minutes");
  expect(player.sleep).toBe(30);
  expect(screen.getByText("30 min left")).toBeTruthy();
  await press("Sleep timer. Stops in 30 minutes");
  await press("At the end of this song");
  expect(player.sleep).toBe("song");
  await press("Sleep timer. Stops after this song");
  await press("Off");
  expect(player.sleep).toBeNull();
  expect(button("Sleep timer")).toBeTruthy();
});

it("Like is the same heart as everywhere, and a double tap is one tap", async () => {
  const { store } = await page();
  await press("Like Own Song");
  await press("Liked Own Song");
  expect(store.liked.map(({ key }) => key)).toEqual([ALL[0]]);
  await soon(TWICE + 1);
  await press("Liked Own Song");
  expect(store.liked).toEqual([]);
});

it("a panel stays with the song for which it was opened, even if the next one begins", async () => {
  const { player, store } = await page();
  const id = await store.makePlaylist("Evening");
  await press("Add to playlist: Own Song");
  await act(async () => { player.next(); });
  await fireEvent.press(await screen.findByRole("checkbox", { name: /Evening/ }));
  expect((await store.playlist(id))?.songs.map(({ title }) => title)).toEqual(["Own Song"]);
});

it("its menu and the name of its artist lead to the page of the song", async () => {
  const first = await page();
  await press("More for Own Song");
  await press("About this song");
  expect(first.at()).toBe("/artist-song/test000001?from=list");
  await screen.unmount();
  const second = await page();
  await fireEvent.press(screen.getByRole("link", { name: "Farah" }));
  expect(second.at()).toBe("/artist-song/test000001?from=list");
});

it("says that a song is explicit, shows our own cover, and has room for a title of any length", async () => {
  const title = "The Song of a Hundred Rivers That Nobody Has Ever Sung to Its End in One Night, Not Even Grandmother";
  await page(ARTIST_SONGS.map((song) => ({ ...song, title, explicit: true, cover: "own.jpg" })));
  expect(screen.getByRole("header", { name: title })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Farah · Explicit" })).toBeTruthy();
  expect(screen.getAllByText("Farah · Explicit").length).toBeGreaterThan(1);
});

it("in the whole app: the mini-player opens it, and it makes way for the page of a song", async () => {
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
  mockApp.artists.songs = ARTIST_SONGS;
  mockApp.player.on = true;
  mockApp.player.play(ALL);
  const app = await renderRouter("./src/app", { initialUrl: "/library" });
  await soon(10);
  const at = () => [...app.getSegments().slice(0, 2), app.getPathnameWithParams()].join(" ");
  await press("Open the player: Own Song by Farah");
  expect(at()).toBe("player /player");
  await fireEvent.press(screen.getByRole("link", { name: "Farah" }));
  expect(at()).toBe("(tabs) (library) /artist-song/test000001?from=list");
  await press("Open the player: Own Song by Farah");
  await press("Close the player");
  await act(async () => router.back());
  expect(at()).toBe("(tabs) (library) /library");
});

it("in the whole app: a link to it leads Home while nothing was started, with one set of tabs only", async () => {
  mockApp = await pretendApp();
  mockApp.store.settings.set("welcome", "done");
  const app = await renderRouter("./src/app", { initialUrl: "/player" });
  await soon(10);
  await soon(10);
  expect(app.getPathname()).toBe("/");
  expect(app.getRouterState()?.routes[0]?.state?.routes.map(({ name }) => name)).toEqual(["(tabs)"]);
});

describe("with the real logic and a pretend sound", () => {
  /** The app on a phone. The same store again is the same phone after a restart */
  async function phone(store = new PretendStore(), songs = ARTIST_SONGS, on = true) {
    const switches = new PretendSwitches();
    const [artists, clips, sound] = [new PretendArtists(), new PretendClips(switches), new PretendSound()];
    artists.songs = songs;
    const player = new PhonePlayer({ on, store, artists, clips, now: () => 0, sound: () => sound });
    const app = await pretendApp({ store, artists, clips, switches, player });
    await show(<><ArtistShelf /><MiniPlayer /><PlayerPage /></>, "/player", app);
    return { store, sound, player, clips, tell: (what: () => void) => act(async () => what()) };
  }
  const small = () => within(screen.getByLabelText("Now playing"));

  it("test 36: after a restart the last song is there, paused, at its old place, and goes on from there", async () => {
    const first = await phone();
    await first.tell(() => { first.player.play(ALL, ALL[1]); });
    await first.tell(() => { first.sound.runs(45); });
    await first.tell(() => { first.player.pause(); });
    await screen.unmount();
    const { sound, tell } = await phone(first.store);
    expect(small().getByText("Night Song")).toBeTruthy();
    expect(small().getByRole("button", { name: "Play" })).toBeTruthy();
    expect(screen.getByTestId("played")).toHaveStyle({ width: `${(100 * 45) / 181}%` });
    expect(time("0:45")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Play Morning Song by Gopal" })).toHaveLength(2); // in the row of Home, and in the queue
    expect(sound.playing).toBe(false);
    await fireEvent.press(small().getByRole("button", { name: "Play" }));
    await tell(() => { sound.runs(5); });
    expect([sound.title, sound.playing, sound.at]).toEqual(["Night Song", true, 50]);
    expect(time("0:50")).toBeTruthy();
  });

  it("test 38: a song that fails says so, and Try again plays it from where it was", async () => {
    const { sound, player, tell } = await phone();
    await tell(() => { player.play(ALL); });
    await tell(() => { sound.runs(20); });
    await tell(() => { sound.fails(); });
    expect(screen.getAllByText(FAILED)).toHaveLength(2); // in the mini-player and in the player
    expect(screen.getByRole("alert", { name: FAILED })).toBeTruthy();
    expect(small().getByRole("button", { name: "Try again" })).toBeTruthy();
    await fireEvent.press(screen.getAllByRole("button", { name: "Try again" })[1]!);
    await tell(() => { sound.runs(1); });
    expect([sound.title, sound.playing, sound.at]).toEqual(["Own Song", true, 21]);
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("test 40: of a mixed playlist, only the artist songs are in the queue", async () => {
    const { player, tell } = await phone();
    await tell(() => { player.play(["a:1001", ALL[0]!, "a:1002", ALL[2]!, "a:1003"], ALL[0]); });
    expect(screen.getAllByRole("button", { name: /^Remove/ }).map((it) => it.props["accessibilityLabel"])).toEqual(["Remove Morning Song from the queue"]);
  });

  it("test 41: without artist songs, or with the player switched off, there is no player, no mini-player and no Play", async () => {
    for (const [songs, on] of [[[], true], [ARTIST_SONGS, false]] as const) {
      const { player, tell } = await phone(new PretendStore(), [...songs], on);
      await tell(() => { player.play(ALL); });
      expect(screen.queryByLabelText(/play|artist/i)).toBeNull();
      expect(screen.queryByText(/play|artist/i)).toBeNull();
      await screen.unmount();
    }
  });
});
