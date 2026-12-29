// "Open the full song": tests 25, 29 and 31 of HANDOVER-APP.md, as far as they are about this button and its panel. No test opens a real app.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import { AppProvider } from "../app-context.tsx";
import type { Kept } from "../contracts.ts";
import * as settings from "../settings.ts";
import { pretendApp } from "../test/pretend.tsx";
import { OpenFull, UsualApp } from "./parts.tsx";

/** Section 7.6 of HANDOVER.md, for a title and a singer with signs that mean something in an address */
const SONG: Kept = { key: "a:1001", title: "50/50 & More? #1", singers: ["A+B", "Bela"], film: "", year: 2001, language: "hi" };
const TEXT = "50%2F50%20%26%20More%3F%20%231%20A%2BB";
const SEARCH: Record<string, string> = {
  YouTube: `https://www.youtube.com/results?search_query=${TEXT}`,
  Spotify: `https://open.spotify.com/search/${TEXT}`,
  "YouTube Music": `https://music.youtube.com/search?q=${TEXT}`,
  "Amazon Music": `https://music.amazon.in/search/${TEXT}`,
  JioSaavn: `https://www.jiosaavn.com/search/song/${TEXT}`,
  "Apple Music": `https://music.apple.com/in/search?term=${TEXT}`,
};
const NAMES = Object.keys(SEARCH);
const BADGE = "https://music.apple.com/in/song/1001";

let openURL: jest.Spied<typeof Linking.openURL>;
beforeEach(() => {
  jest.restoreAllMocks();
  openURL = jest.spyOn(Linking, "openURL").mockReset().mockResolvedValue(undefined);
});

/** Draws the button. usual: the app that was chosen before. badge: does Apple know the song? */
async function draw({ song = SONG, usual, clips = true, badge = true }: { song?: Kept; usual?: string; clips?: boolean; badge?: boolean } = {}) {
  const app = await pretendApp();
  app.switches.clips = clips;
  if (badge) app.clips.want([1001]);
  if (usual !== undefined) app.store.settings.set("usual_app", usual);
  const stop = jest.spyOn(app.clips, "stop");
  const onOpen = jest.fn();
  await render(<AppProvider app={app}><OpenFull song={song} wall={2} onOpen={onOpen} /></AppProvider>);
  return { app, stop, onOpen, usual: () => app.store.setting("usual_app"), opened: () => openURL.mock.calls.map(([address]) => address) };
}
const tap = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const tapFull = () => tap(`Open the full song: ${SONG.title}`);
const panel = () => screen.container.queryAll((one) => one.type === "Modal")[0];
/** The names on the panel, in their order */
const names = () => screen.getAllByRole("button").map((one) => one.props["accessibilityLabel"] as string).filter((name) => NAMES.includes(name));

it.each(NAMES)("31: with %s as the usual app, one tap stops the clip and opens it at the search for title and main singer", async (usual) => {
  const { stop, onOpen, opened } = await draw({ usual, badge: false });
  await tapFull();
  expect(opened()).toEqual([SEARCH[usual]]);
  expect(panel()).toBeUndefined();
  expect(stop).toHaveBeenCalled();
  expect(onOpen).toHaveBeenCalledTimes(1);
});

it("31: Apple Music as the usual app opens the song itself, by the link of its badge. With clips off it searches", async () => {
  const { opened } = await draw({ usual: "Apple Music" });
  await tapFull();
  expect(opened()).toEqual([BADGE]);
  openURL.mockClear();
  await draw({ usual: "Apple Music", clips: false });
  await tapFull();
  expect(opened()).toEqual([SEARCH["Apple Music"]]);
});

it.each([undefined, "", "An app that is gone"])("without a usual app (%j) there is the panel, and nothing opens by itself", async (usual) => {
  const { opened, onOpen, stop } = await draw(usual === undefined ? {} : { usual });
  expect(panel()).toBeUndefined();
  await tapFull();
  expect(panel()).toBeDefined();
  expect(stop).toHaveBeenCalled();
  expect(opened()).toEqual([]);
  expect(onOpen).not.toHaveBeenCalled();
});

it("31: the panel covers everything at once, has nothing of Apple's, and Apple Music is not named while clips are on", async () => {
  const { app } = await draw();
  await tapFull();
  const props = panel()!.props;
  // Not see-through, and there at once: while a panel slides or fades in, the cover would stand beside the names
  expect([props["transparent"] ?? false, props["animationType"] ?? "none", props["presentationStyle"] ?? "fullScreen"]).toEqual([false, "none", "fullScreen"]);
  expect(names()).toEqual(NAMES.slice(0, 5));
  expect(panel()!.queryAll((one) => one.type.includes("ExpoImage") || one.props["accessibilityRole"] === "link")).toEqual([]);
  expect(JSON.stringify(panel()!.toJSON())).not.toMatch(/apple|itunes|hear a clip/i);
  expect(screen.getByRole("header", { name: SONG.title })).toBeTruthy();
  expect(screen.getByText("A+B")).toBeTruthy();
  // With clips off there is no badge on the page, so its name may stand with the others
  await act(async () => { app.switches.clips = false; app.switches.tell(); });
  expect(names()).toEqual(NAMES);
});

it.each(NAMES)("31: %s on the panel opens at the right search, the panel closes, and nothing is remembered without a word", async (name) => {
  const { opened, onOpen, usual } = await draw({ clips: false });
  await tapFull();
  expect(screen.getByRole("checkbox", { name: "Remember my choice", checked: false })).toBeTruthy();
  await tap(name);
  expect(opened()).toEqual([SEARCH[name]]);
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(panel()).toBeUndefined();
  expect(usual()).toBeUndefined();
});

it("the panel remembers a choice when asked to, and from then on one tap is enough", async () => {
  const { opened, onOpen, usual } = await draw();
  await tapFull();
  await fireEvent.press(screen.getByRole("checkbox", { name: "Remember my choice" }));
  expect(screen.getByRole("checkbox", { checked: true })).toBeTruthy();
  expect(usual()).toBeUndefined(); // not before an app is chosen
  await tap("JioSaavn");
  expect(usual()).toBe("JioSaavn");
  await tapFull();
  expect(panel()).toBeUndefined();
  expect(opened()).toEqual([SEARCH["JioSaavn"], SEARCH["JioSaavn"]]);
  expect(onOpen).toHaveBeenCalledTimes(2);
});

it("the button Close and the phone's Back close the panel. Then nothing opens, and the choice is asked anew", async () => {
  const { opened, onOpen, usual } = await draw();
  await tapFull();
  await fireEvent.press(screen.getByRole("checkbox"));
  await tap("Close");
  expect(panel()).toBeUndefined();
  await tapFull();
  expect(screen.getByRole("checkbox", { checked: false })).toBeTruthy();
  await fireEvent(panel()!, "requestClose");
  expect(panel()).toBeUndefined();
  expect([opened(), usual()]).toEqual([[], undefined]);
  expect(onOpen).not.toHaveBeenCalled();
});

it("31: with ONE_TAP = false the panel always opens, and offers nothing to remember", async () => {
  jest.replaceProperty(settings as { ONE_TAP: boolean }, "ONE_TAP", false);
  const { opened, usual } = await draw({ usual: "Spotify" });
  await tapFull();
  expect(opened()).toEqual([]);
  expect(names()).toEqual(NAMES.slice(0, 5));
  expect(screen.queryByRole("checkbox")).toBeNull();
  await tap("YouTube Music");
  expect(opened()).toEqual([SEARCH["YouTube Music"]]);
  expect(usual()).toBe("Spotify");
});

it.each([true, false])("29: a song that has left our list opens too, before the songs are loaded as well. Clips on: %s", async (clips) => {
  const { app, opened } = await draw({ song: { ...SONG, key: "a:999", singers: [] }, clips });
  app.songs.lib = null;
  await tapFull();
  await tap("YouTube");
  expect(opened()).toEqual(["https://www.youtube.com/results?search_query=50%2F50%20%26%20More%3F%20%231"]);
  await act(() => app.store.set("usual_app", "Apple Music"));
  await tapFull();
  expect(opened().at(-1)).toBe("https://music.apple.com/in/search?term=50%2F50%20%26%20More%3F%20%231");
});

it("a phone that cannot open or remember anything stays calm", async () => {
  openURL.mockRejectedValue(new Error("nothing opens this"));
  const { app, onOpen } = await draw();
  app.store.set = async () => { throw new Error("the phone is full"); };
  await tapFull();
  await fireEvent.press(screen.getByRole("checkbox"));
  await tap("Spotify");
  expect(onOpen).toHaveBeenCalledTimes(1);
  expect(panel()).toBeUndefined();
});

it("the choice of Welcome and Settings has the six apps and Ask me each time, which also stands for no choice", async () => {
  const onChange = jest.fn();
  const chosen = () => screen.getAllByRole("button", { selected: true }).map((one) => one.props["accessibilityLabel"]);
  await render(<UsualApp value={undefined} onChange={onChange} />);
  expect(screen.getAllByRole("button").map((one) => one.props["accessibilityLabel"])).toEqual(["YouTube", "Spotify", "YouTube Music", "Amazon Music", "JioSaavn", "Apple Music", "Ask me each time"]);
  expect(chosen()).toEqual(["Ask me each time"]);
  await screen.rerender(<UsualApp value="JioSaavn" onChange={onChange} />);
  expect(chosen()).toEqual(["JioSaavn"]);
  await tap("YouTube");
  await tap("Ask me each time");
  expect(onChange.mock.calls).toEqual([["YouTube"], [""]]);
});

