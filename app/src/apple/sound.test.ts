// Tests 25 and 27 of HANDOVER-APP.md, the sound itself, with a pretend expo-audio that says what both phones say.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { PhoneSound } from "./sound.ts";

const mock: { log: string[]; mode: unknown; refuse: boolean; say: ((status: object) => void) | undefined; options: unknown } = { log: [], mode: null, refuse: false, say: undefined, options: null };
jest.mock("expo-audio", () => ({
  setAudioModeAsync: async (mode: unknown) => { mock.mode = mode; if (mock.refuse) throw new Error("no"); },
  createAudioPlayer: (address: string, options: unknown) => {
    const say = (what: string) => mock.log.push(`${what} ${address}`);
    say("made");
    mock.options = options;
    return {
      addListener: (_: string, tell: (status: object) => void) => { mock.say = tell; return { remove: () => say("deaf") }; },
      play: () => say("play"), pause: () => say("pause"), release: () => say("release"),
    };
  },
}));

const LOADING = { isLoaded: false, playing: true, isBuffering: true };
const PLAYS = { isLoaded: true, playing: true, isBuffering: false };
const PAUSED = { isLoaded: true, playing: false, isBuffering: false };
const heard = jest.fn();
let sound: PhoneSound;
const pass = (ms = 0) => jest.advanceTimersByTimeAsync(ms);
const GONE = ["pause A", "deaf A", "release A"];

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(mock, { log: [], mode: null, refuse: false, say: undefined });
  heard.mockReset();
  sound = new PhoneSound();
});
async function begin() {
  sound.play("A", heard);
  await pass();
  mock.log = [];
}

it("sets the mode of section 7.3, plays, and says when the sound is there", async () => {
  sound.play("A", heard);
  expect(mock.log).toEqual([]);
  await pass();
  expect(mock.mode).toEqual({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false });
  expect(mock.log).toEqual(["made A", "play A"]);
  expect(mock.options).toEqual({ allowsExternalPlayback: false });
  for (const status of [{ isLoaded: false, playing: false, isBuffering: false }, LOADING, { isLoaded: true, playing: false, isBuffering: true }]) mock.say?.(status);
  expect(heard).not.toHaveBeenCalled();
  mock.say?.(PLAYS);
  mock.say?.(PLAYS);
  mock.say?.(LOADING); // a hole in the connection
  mock.say?.(PLAYS);
  expect(heard.mock.calls).toEqual([["playing"], ["waiting"], ["playing"]]);
});

it("25: after its end the player is gone, and so it is when the phone has paused it, or on an error", async () => {
  for (const last of [{ ...PLAYS, playing: false, didJustFinish: true }, PAUSED, { ...LOADING, error: "Source error" }]) {
    await begin();
    mock.say?.(PLAYS);
    mock.say?.(last);
    expect(mock.log).toEqual(GONE);
    expect(heard).toHaveBeenLastCalledWith("over");
    const calls = heard.mock.calls.length;
    mock.say?.(PLAYS); // too late
    await pass(100_000);
    expect([heard.mock.calls.length, mock.log.length]).toEqual([calls, 3]);
  }
});

it("25: stop ends it, also before the player is there, and says nothing", async () => {
  await begin();
  sound.stop();
  expect(mock.log).toEqual(GONE);
  sound.play("B", heard);
  sound.stop();
  await pass(100_000);
  expect([mock.log.length, heard.mock.calls.length]).toEqual([3, 0]);
});

it("25: one clip at a time. The next one takes its place without a pause", async () => {
  await begin();
  const old = mock.say;
  sound.play("B", heard);
  sound.play("C", heard);
  await pass();
  expect(mock.log).toEqual(["deaf A", "release A", "made C", "play C"]);
  old?.({ ...PLAYS, didJustFinish: true });
  expect(heard).not.toHaveBeenCalled();
});

it("does not wait for ever: 30 seconds for a slow connection, 3 if the phone does not let it begin", async () => {
  await begin();
  await pass(29_999);
  expect(heard).not.toHaveBeenCalled();
  await pass(1);
  expect(heard.mock.calls).toEqual([["over"]]);

  await begin();
  mock.say?.(PAUSED);
  await pass(2_999);
  expect(mock.log).toEqual([]);
  mock.say?.(LOADING); // it does after all
  await pass(20_000);
  mock.say?.(PAUSED);
  await pass(3_000);
  expect(mock.log).toEqual(GONE);
});

it("a playing clip is not ended by the clock, and a phone without sound says so", async () => {
  await begin();
  mock.say?.(PLAYS);
  await pass(100_000);
  expect(heard.mock.calls).toEqual([["playing"]]);
  sound.stop();
  heard.mockReset();
  mock.refuse = true;
  sound.play("B", heard);
  await pass();
  expect(heard.mock.calls).toEqual([["over"]]);
});
