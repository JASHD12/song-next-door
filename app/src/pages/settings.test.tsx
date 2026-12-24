// Settings: test 21 of HANDOVER-APP.md as the listener meets it, and tests 19, 23, 31 and 32 as far as they are about this page.
// The library is a real one, in a file on this computer. The phone's windows for sharing and choosing a file are pretended.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { File } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { AccessibilityInfo, Linking, Platform } from "react-native";
import SettingsRoute from "../app/(tabs)/(library)/settings.tsx";
import { AppProvider } from "../app-context.tsx";
import { APPS } from "../apple/apps.ts";
import { PhoneVotes } from "../apple/votes.ts";
import type { Store, Vote } from "../contracts.ts";
import * as settings from "../settings.ts";
import { MOST } from "../store/save.ts";
import { openStore } from "../store/store.ts";
import { type PretendApp, pretendApp, show } from "../test/pretend.tsx";
import { CLIPS, SETTINGS, STORE } from "../texts.ts";
import { SettingsPage } from "./settings.tsx";

jest.mock("expo-sqlite", () => require("../test/sqlite.ts"));
/** The version and the number of this build, which Jest does not read from app.config.ts */
jest.mock("expo-constants", () => {
  const real = jest.requireActual<typeof import("expo-constants")>("expo-constants");
  return { ...real, __esModule: true, default: Object.create(real.default, { expoConfig: { value: { version: "1.2.0", ios: { buildNumber: "34" }, android: { versionCode: 34 } } } }) };
});
jest.mock("expo-sharing", () => ({ shareAsync: jest.fn() }));
const share = jest.mocked(shareAsync);
/** jest-expo's pretend phone, with files in memory. The package does not give out this part of it */
const phone = (require(path.join(path.dirname(require.resolve("expo-file-system/package.json")), "build/ExpoFileSystem.js")) as { default: { pickFileAsync: () => Promise<{ uri: string }> } }).default;

const folder = mkdtempSync(path.join(tmpdir(), "settings-"));
afterAll(() => { rmSync(folder, { recursive: true }); });
let files = 0;
/** Another empty library, and the way to open the same one again, as after a restart */
async function library(): Promise<{ store: Store; again: () => Promise<Store> }> {
  const name = path.join(folder, `${++files}.db`);
  return { store: await openStore(name), again: () => openStore(name) };
}

async function open(store: Store, change: (app: PretendApp) => void = () => {}): Promise<PretendApp> {
  const app = await pretendApp({ store });
  change(app);
  await render(<AppProvider app={app}><SettingsPage /></AppProvider>);
  return app;
}
const button = (name: string) => screen.getByRole("button", { name });
const press = (name: string) => fireEvent.press(button(name));
/** Puts a file somewhere and lets the listener choose it */
function choose(content: string | Uint8Array): File {
  const file = new File("content://documents/1");
  file.create({ intermediates: true, overwrite: true });
  file.writeSync(content);
  phone.pickFileAsync = async () => ({ uri: file.uri });
  return file;
}
/** Two liked songs, one of them in a playlist too, and one song that was opened */
async function fill(store: Store) {
  const { songs } = await pretendApp();
  for (const row of [0, 1]) await store.like(songs.kept(row));
  await store.addTo(await store.makePlaylist("Night"), songs.kept(1));
  await store.heard(songs.kept(2));
}
const inside = async (store: Store) => [await store.likes(), await store.history(), await Promise.all((await store.playlists()).map(({ id }) => store.playlist(id)))];

beforeEach(() => {
  jest.restoreAllMocks();
  share.mockReset();
});

describe("the choices", () => {
  it("languages, several of them, are there at once and after a restart", async () => {
    const { store, again } = await library();
    await open(store);
    for (const name of ["Tamil", "Hindi"]) await fireEvent.press(screen.getByRole("checkbox", { name }));
    await waitFor(() => expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(2));
    expect((await again()).setting("languages")).toBe("ta,hi");
    await fireEvent.press(screen.getByRole("checkbox", { name: "Tamil" }));
    await waitFor(() => expect(store.setting("languages")).toBe("hi"));
    await fireEvent.press(screen.getByRole("checkbox", { name: "Hindi" }));
    await waitFor(() => expect(store.setting("languages")).toBeUndefined());
  });

  it("the usual app, or to be asked each time", async () => {
    const { store, again } = await library();
    await open(store);
    expect(screen.getByRole("button", { name: CLIPS.askEachTime, selected: true })).toBeTruthy();
    await press("JioSaavn");
    await waitFor(() => expect(screen.getByRole("button", { name: "JioSaavn", selected: true })).toBeTruthy());
    expect((await again()).setting("usual_app")).toBe("JioSaavn");
    await press(CLIPS.askEachTime);
    await waitFor(() => expect(screen.getByRole("button", { name: CLIPS.askEachTime, selected: true })).toBeTruthy());
    expect(store.setting("usual_app") ?? "").toBe("");
  });

  it("31: with ONE_TAP = false there is no usual app to choose", async () => {
    jest.replaceProperty(settings as { ONE_TAP: boolean }, "ONE_TAP", false);
    await open((await library()).store);
    expect(screen.queryByText(SETTINGS.usualApp)).toBeNull();
    for (const name of APPS) expect(screen.queryByText(name)).toBeNull();
  });

  it("32: nothing is sent before a yes, and nothing after a no that follows it. The page says which answer holds", async () => {
    const { store, again } = await library();
    const app = await open(store);
    const post = jest.fn(async () => new Response(null, { status: 204 }));
    const votes = new PhoneVotes({ store, songs: app.songs, visit: app.visit, site: "https://site.example", fetch: post as unknown as typeof fetch });
    const vote: Vote = { kind: "like", from: 0, to: 3, card: 2, src: "engine", real: true };

    expect(screen.getByText(SETTINGS.noAnswer)).toBeTruthy();
    votes.send(vote);
    expect(post).toHaveBeenCalledTimes(0);

    await press(CLIPS.yes);
    expect(await screen.findByText(SETTINGS.sends)).toBeTruthy();
    votes.send(vote);
    expect(post).toHaveBeenCalledTimes(1);

    await press(CLIPS.no);
    expect(await screen.findByText(SETTINGS.sendsNot)).toBeTruthy();
    for (const kind of ["like", "skip", "clip", "open"] as const) votes.send({ ...vote, kind });
    expect(post).toHaveBeenCalledTimes(1);
    expect((await again()).setting("send")).toBe("no");
  });

  it("a no counts at once even if the phone is full, and the page says that it could not be kept", async () => {
    const { store } = await library();
    await store.set("send", "yes");
    const app = await open(store);
    const post = jest.fn(async () => new Response(null, { status: 204 }));
    const votes = new PhoneVotes({ store, songs: app.songs, visit: app.visit, site: "https://site.example", fetch: post as unknown as typeof fetch });
    const { db } = store as unknown as { db: { execAsync(sql: string): Promise<void> } };
    await db.execAsync("PRAGMA query_only = 1"); // from now on every write fails

    await press(CLIPS.no);
    expect(await screen.findByText(CLIPS.noNotKept)).toBeTruthy();
    expect(screen.getByText(SETTINGS.sendsNot)).toBeTruthy();
    for (const kind of ["like", "skip", "clip", "open"] as const) votes.send({ kind, from: 0, to: 3, card: 2, src: "engine", real: true });
    expect(post).not.toHaveBeenCalled();
    // A yes that cannot be kept changes nothing
    await press(CLIPS.yes);
    expect(await screen.findByText(CLIPS.notKept)).toBeTruthy();
    expect(store.setting("send")).toBe("no");

    await db.execAsync("PRAGMA query_only = 0");
    await press(CLIPS.no);
    await waitFor(() => expect(screen.queryByText(CLIPS.notKept)).toBeNull());
    expect(screen.queryByText(CLIPS.noNotKept)).toBeNull();
  });

  it("\"Save data\" is only there with the player, and is kept", async () => {
    const { store, again } = await library();
    const app = await open(store);
    expect(screen.queryByRole("switch")).toBeNull();
    app.player.on = true;
    await act(() => { app.player.tell(); });
    const box = () => screen.getByRole("switch", { name: SETTINGS.saveData });
    expect(box()).not.toBeChecked();
    await fireEvent.press(box());
    await waitFor(() => expect(box()).toBeChecked());
    expect((await again()).setting("save_data")).toBe("yes");
    await fireEvent.press(box());
    await waitFor(() => expect(box()).not.toBeChecked());
    expect(store.setting("save_data")).toBeUndefined();
  });

  it("what the phone cannot store is not shown as chosen", async () => {
    const { store } = await library();
    store.set = async () => { throw new Error("the phone is full"); };
    await open(store);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Hindi" }));
    await press("Spotify");
    await act(async () => {});
    expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([]);
    expect(screen.getByRole("button", { name: "Spotify" })).not.toBeSelected();
  });
});

describe("21: the library as a file", () => {
  it("goes out through the share window, and comes back into an empty app. A second time adds nothing", async () => {
    const { store } = await library();
    await fill(store);
    await open(store);
    let sent = { name: "", text: "" };
    share.mockImplementation(async (uri) => { const file = new File(uri); sent = { name: file.name, text: await file.text() }; });
    await press(SETTINGS.save);
    await waitFor(() => expect(sent.name).toMatch(/^song-next-door-20\d\d-\d\d-\d\d\.json$/));
    await waitFor(() => expect(button(SETTINGS.save)).not.toBeBusy());
    await screen.unmount();

    const other = (await library()).store;
    await open(other);
    choose(sent.text);
    await press(SETTINGS.restore);
    expect(await screen.findByText("Added 2 liked songs, 1 playlist, 1 song in playlists and 1 song in your history.")).toBeTruthy();
    const all = await inside(other);
    expect(all).toEqual(await inside(store));
    await press(SETTINGS.restore);
    expect(await screen.findByText(SETTINGS.nothingNew)).toBeTruthy();
    expect(await inside(other)).toEqual(all);
  });

  it.each<[string, string | Uint8Array]>([
    ["broken", '{"app": "song-next-door", "format": 1, "likes": [['],
    ["foreign", JSON.stringify({ app: "another-app", format: 1, songs: {}, likes: [], history: [], playlists: [] })],
    ["too big", new Uint8Array(MOST + 1).fill(32)],
    ["no text at all", Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)],
  ])("a file that is %s changes nothing, and the page says so", async (_, content) => {
    const { store } = await library();
    await fill(store);
    const before = await inside(store);
    await open(store);
    choose(content);
    await press(SETTINGS.restore);
    expect(await screen.findByText("This file is not a saved library. Nothing has changed.")).toBeTruthy();
    expect(await inside(store)).toEqual(before);
  });

  it.each(["newer", "closed"] as const)("while the library is \"%s\", nothing is saved, added or cleared, and the page says why", async (trouble) => {
    const { store } = await library();
    await fill(store);
    const before = await inside(store);
    const good = await store.save();
    await open(Object.assign(store, { trouble }));
    const pick = jest.fn(async () => ({ uri: choose(good).uri }));
    phone.pickFileAsync = pick;
    for (const of of ["save", "restore", "clear"] as const) {
      await press(SETTINGS[of]);
      if (of === "clear") await press(SETTINGS.clearYes);
      expect(await screen.findByText(`${SETTINGS.notNow[of]} ${STORE[trouble]}`)).toBeTruthy();
    }
    expect([share.mock.calls.length, pick.mock.calls.length, await inside(store)]).toEqual([0, 0, before]);
  });

  it("who gives up in the middle sees the page as before", async () => {
    const { store } = await library();
    await open(store);
    const page = JSON.stringify(screen.toJSON());
    phone.pickFileAsync = async () => { throw new Error("canceled"); };
    await press(SETTINGS.restore);
    await waitFor(() => expect(button(SETTINGS.restore)).not.toBeBusy());
    expect(JSON.stringify(screen.toJSON())).toBe(page);
  });

  it("a file that the phone cannot read is not called a wrong one", async () => {
    await open((await library()).store);
    choose("{}").delete();
    await press(SETTINGS.restore);
    expect(await screen.findByText(SETTINGS.failed)).toBeTruthy();
    expect(screen.queryByText(/not a saved library/)).toBeNull();
    // The words of the last try go as soon as something else begins
    share.mockRejectedValue(new Error("no window"));
    await press(SETTINGS.save);
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(await screen.findAllByText(SETTINGS.failed)).toHaveLength(1);
  });

  it("one thing at a time: a second tap opens no second window", async () => {
    const { store } = await library();
    await open(store);
    let close = (_: { uri: string }) => {};
    const pick = jest.fn(() => new Promise<{ uri: string }>((done) => { close = done; }));
    const { uri } = choose("{}");
    phone.pickFileAsync = pick;
    await press(SETTINGS.restore);
    await press(SETTINGS.restore);
    expect(button(SETTINGS.restore)).toBeBusy();
    for (const name of [SETTINGS.save, SETTINGS.clear]) expect(button(name)).toBeDisabled();
    await press(SETTINGS.save);
    expect([pick.mock.calls.length, share.mock.calls.length]).toEqual([1, 0]);
    await act(async () => { close({ uri }); });
    expect(await screen.findByText(/not a saved library/)).toBeTruthy();
    expect(button(SETTINGS.save)).toBeEnabled();
  });

  it("new songs in a full history are counted, though it stays as long", async () => {
    const app = await pretendApp();
    const kept = (row: number) => app.songs.kept(row);
    app.store.opened = [kept(0), kept(1)];
    app.store.restore = async () => { app.store.opened = [kept(2), kept(0)]; return true; };
    await render(<AppProvider app={app}><SettingsPage /></AppProvider>);
    choose("{}");
    await press(SETTINGS.restore);
    expect(await screen.findByText("Added 1 song in your history.")).toBeTruthy();
  });

  it("the screen reader says what came of it on both phones", async () => {
    const say = jest.spyOn(AccessibilityInfo, "announceForAccessibilityWithOptions").mockReset();
    choose("nonsense");
    for (const system of ["ios", "android"] as const) {
      jest.replaceProperty(Platform, "OS", system);
      await open((await library()).store);
      await press(SETTINGS.restore);
      const words = await screen.findByText(/not a saved library/);
      expect(words.parent).toHaveProp("accessibilityLiveRegion", "polite"); // for Android
      await screen.unmount();
    }
    expect(say.mock.calls).toEqual([["This file is not a saved library. Nothing has changed.", { queue: true }]]); // for an iPhone
  });
});

describe("23: \"Clear history\"", () => {
  it("asks first. A no, or Close, keeps everything", async () => {
    const { store } = await library();
    await fill(store);
    const before = await inside(store);
    await open(store);
    for (const way of [SETTINGS.clearNo, "Close"]) {
      await press(SETTINGS.clear);
      expect(screen.getByRole("header", { name: SETTINGS.clearAsk })).toBeTruthy();
      await press(way);
      expect(screen.queryByText(SETTINGS.clearAsk)).toBeNull();
    }
    expect(await inside(store)).toEqual(before);
  });

  it("empties the history and ends the visit. Likes and playlists stay", async () => {
    const { store, again } = await library();
    await fill(store);
    const [likes, , lists] = await inside(store);
    const app = await open(store);
    await act(() => { app.visit.opened(4, "search"); });
    await press(SETTINGS.clear);
    await press(SETTINGS.clearYes);
    expect(await screen.findByText(SETTINGS.cleared)).toBeTruthy();
    expect(screen.queryByText(SETTINGS.clearAsk)).toBeNull();
    expect(app.visit.rows).toEqual([]); // or Home would go on with "Next after"
    expect(await inside(await again())).toEqual([likes, [], lists]);
  });
});

describe("the page itself", () => {
  it("leads to About, Privacy, Licences and our public page, and says which version this is", async () => {
    const opened = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
    expect(SettingsRoute).toBe(SettingsPage);
    for (const [name, address] of [["About", "/about"], ["Privacy policy", "/app-privacy"], ["Licences", "/licences"]] as const) {
      const { at } = await show(<SettingsPage />, "/settings");
      expect(screen.getByText("Version 1.2.0, build 34")).toBeTruthy();
      await press(name);
      expect(at()).toBe(address);
      await screen.unmount();
    }
    expect(SETTINGS.version("1.2.0", NaN)).toBe("Version 1.2.0"); // a build without a number
    await show(<SettingsPage />, "/settings");
    await press(`${SETTINGS.contact}, ${SETTINGS.contactHint}`);
    expect(opened.mock.calls).toEqual([[settings.CONTACT]]);
  });

  it("everything that can be tapped has a name, and every part a heading", async () => {
    await open((await library()).store, (app) => { app.player.on = true; });
    expect(screen.getAllByRole("header").map((title) => title.props["children"])).toEqual(
      ["Settings", SETTINGS.languages, SETTINGS.usualApp, CLIPS.question, SETTINGS.data, SETTINGS.library, SETTINGS.app]);
    const all = (["button", "checkbox", "switch"] as const).flatMap((role) => screen.getAllByRole(role));
    const names = all.map((one) => one.props["accessibilityLabel"] as string);
    expect(names.every((name) => name?.trim())).toBe(true);
    expect(new Set(names).size).toBe(names.length);
  });

  it("shows nothing of Apple's, and names other services only among the usual apps", async () => {
    const app = await open((await library()).store, (there) => { there.switches.clips = true; });
    expect(app.clips.wanted).toEqual([]);
    expect(screen.queryByRole("image")).toBeNull();
    const services = /apple|youtube|spotify|amazon|saavn|gaana/i;
    expect(screen.getAllByText(services).map((one) => one.props["children"])).toEqual([...APPS]);
    expect(Object.values(SETTINGS).filter((text) => typeof text === "string" && services.test(text))).toEqual([]);
  });
});
