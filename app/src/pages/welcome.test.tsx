import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen, within } from "@testing-library/react-native";
import { AccessibilityInfo, BackHandler } from "react-native";
import { LANGUAGES } from "../data.ts";
import * as settings from "../settings.ts";
import { pretendApp, show } from "../test/pretend.tsx";
import { CLIPS, WELCOME, WORDS } from "../texts.ts";
import { WelcomePage } from "./welcome.tsx";

const mockTap = { one: true };
jest.mock("../settings.ts", () => Object.defineProperty({ ...jest.requireActual<typeof settings>("../settings.ts") }, "ONE_TAP", { get: () => mockTap.one }));

/** Android's own Back, as a phone presses it: the newest listener that wants it gets it */
type Listener = Parameters<typeof BackHandler.addEventListener>[1];
let backs: Listener[] = [];
const pressBack = () => act(async () => { answer = [...backs].reverse().some((listen) => listen({} as Parameters<Listener>[0]) === true); });
let answer = false;

beforeEach(() => {
  mockTap.one = true;
  backs = [];
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, listen) => {
    backs.push(listen);
    return { remove: () => { backs = backs.filter((other) => other !== listen); } } as ReturnType<typeof BackHandler.addEventListener>;
  });
  jest.spyOn(AccessibilityInfo, "sendAccessibilityEvent").mockImplementation(() => {}).mockClear();
});
afterEach(() => { jest.restoreAllMocks(); });

const tap = (name: string) => fireEvent.press(screen.getByRole("button", { name }));
const choose = (language: string) => fireEvent.press(screen.getByRole("checkbox", { name: language }));
const title = (asking: keyof typeof WELCOME.title) => screen.queryByRole("header", { name: WELCOME.title[asking] });

it("asks three questions, one after the other, and keeps the answers", async () => {
  const { app, at } = await show(<WelcomePage />, "/welcome");
  expect(title("languages")).toBeTruthy();
  expect(screen.getByLabelText("Question 1 of 3")).toBeTruthy();
  expect(screen.getAllByRole("checkbox")).toHaveLength(LANGUAGES.length);
  await choose("Tamil");
  await choose("Hindi");
  await tap(WELCOME.next);

  expect(title("languages")).toBeNull();
  expect(title("app")).toBeTruthy();
  expect(screen.getByLabelText("Question 2 of 3")).toBeTruthy();
  await tap("JioSaavn");
  await tap(WELCOME.next);

  expect(title("question")).toBeTruthy();
  expect(screen.getByLabelText("Question 3 of 3")).toBeTruthy();
  expect(screen.getByText(CLIPS.question)).toBeTruthy();
  expect(app.store.setting("welcome")).toBeUndefined();
  await tap(CLIPS.yes);

  expect(Object.fromEntries(app.store.settings)).toEqual({ languages: "ta,hi", usual_app: "JioSaavn", send: "yes", welcome: "done" });
  expect(at()).toBe("/");
});

/** Every way through the page: each question answered or not */
const ways = [true, false].flatMap((languages) => [true, false].flatMap((usual) => [CLIPS.yes, CLIPS.no, ""].map((send) => ({ languages, usual, send }))));
it.each(ways)("comes to its end with $languages, $usual and the answer '$send'", async ({ languages, usual, send }) => {
  const { app, at } = await show(<WelcomePage />, "/welcome");
  if (languages) await choose("Punjabi");
  await tap(languages ? WELCOME.next : WELCOME.skip);
  if (usual) await tap(CLIPS.askEachTime);
  await tap(usual ? WELCOME.next : WELCOME.skip);
  await tap(send || WELCOME.skip);
  expect(at()).toBe("/");
  const { store } = app;
  expect(store.setting("welcome")).toBe("done");
  expect(store.setting("languages")).toBe(languages ? "pa" : undefined);
  expect(store.setting("usual_app")).toBe(usual ? "" : undefined);
  // Only a clear yes is a yes, and only a missing answer has a time
  expect(store.setting("send")).toBe({ [CLIPS.yes]: "yes", [CLIPS.no]: "no" }[send]);
  expect(Number(store.setting("question")) > 0).toBe(send === "");
  expect(app.votes.sent).toEqual([]);
});

it("nothing is chosen beforehand but 'Ask me each time', and the way on is louder only after an answer", async () => {
  await show(<WelcomePage />, "/welcome");
  expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([]);
  expect(within(screen.getByRole("button", { name: WELCOME.skip })).getByText(WORDS.skip)).toBeTruthy();
  await choose("Hindi");
  expect(screen.queryByText(WORDS.skip)).toBeNull();
  await choose("Hindi"); // taken back
  await tap(WELCOME.skip);
  expect(screen.getByRole("button", { selected: true })).toHaveAccessibleName(CLIPS.askEachTime);
  await tap(WELCOME.skip);
  expect(screen.queryAllByRole("button", { selected: true })).toEqual([]);
});

it("Back leads one question back, with the answers still there, and so does the phone's own Back", async () => {
  const { app, at } = await show(<WelcomePage />, "/welcome");
  expect(screen.queryByRole("button", { name: WELCOME.before })).toBeNull(); // nothing is before the first one
  await choose("Bengali");
  await tap(WELCOME.next);
  await tap("YouTube Music");
  await tap(WELCOME.next);
  await tap(WELCOME.before);
  expect(screen.getByRole("button", { selected: true })).toHaveAccessibleName("YouTube Music");
  await pressBack();
  expect(answer).toBe(true);
  expect(title("languages")).toBeTruthy();
  expect(screen.getByRole("checkbox", { checked: true })).toHaveAccessibleName("Bengali");
  // From the first question it leaves the page, and the questions come again at the next start
  await pressBack();
  expect(answer).toBe(false);
  expect(at()).toBe("/welcome");
  expect(app.store.setting("welcome")).toBeUndefined();
});

it("a screen reader goes on at the new question", async () => {
  await show(<WelcomePage />, "/welcome");
  const heard = jest.mocked(AccessibilityInfo.sendAccessibilityEvent);
  expect(heard).not.toHaveBeenCalled();
  await tap(WELCOME.skip);
  expect(heard).toHaveBeenCalledTimes(1);
  expect(heard.mock.calls[0]?.[1]).toBe("focus");
});

it("asks nothing that makes no sense: without a site nothing could be sent, and without one tap there is no usual app", async () => {
  const { app, at } = await show(<WelcomePage />, "/welcome", await pretendApp({ site: "" }));
  expect(screen.getByLabelText("Question 1 of 2")).toBeTruthy();
  await tap(WELCOME.skip);
  expect(title("app")).toBeTruthy();
  await tap("Spotify");
  await tap(WORDS.done);
  expect(at()).toBe("/");
  expect(Object.fromEntries(app.store.settings)).toEqual({ usual_app: "Spotify", welcome: "done" });
});

it("with one question left, no steps are shown", async () => {
  mockTap.one = false;
  const { at } = await show(<WelcomePage />, "/welcome", await pretendApp({ site: "" }));
  expect(screen.queryByLabelText(/^Question \d/)).toBeNull();
  await choose("Marathi");
  await tap(WORDS.done);
  expect(at()).toBe("/");
});

it("nobody gets stuck on a phone that can store nothing", async () => {
  const app = await pretendApp({ site: "" });
  app.store.set = async () => { throw new Error("the phone is full"); };
  const { at } = await show(<WelcomePage />, "/welcome", app);
  await choose("Hindi");
  await tap(WELCOME.next);
  await tap("YouTube");
  await tap(WORDS.done);
  expect(at()).toBe("/");
});

it("needs no songs, and asks Apple for nothing", async () => {
  const app = await pretendApp();
  app.songs.lib = null;
  app.switches.clips = true;
  await show(<WelcomePage />, "/welcome", app);
  expect(screen.getAllByRole("checkbox")).toHaveLength(LANGUAGES.length);
  await tap(WELCOME.skip);
  await tap(WELCOME.skip);
  expect(app.clips.wanted).toEqual([]);
});
