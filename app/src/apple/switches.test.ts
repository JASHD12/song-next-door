// Test 29 of HANDOVER-APP.md, the switch itself. What follows from it for Apple's things is in clips.test.ts.
import { beforeEach, expect, it, jest } from "@jest/globals";
import { CLIPS } from "../settings.ts";
import { PretendScreen } from "../test/screen.ts";
import { PhoneSwitches } from "./switches.ts";

const HOUR = 3_600_000;
const YES = { clips: { android: true, ios: false }, oldest: { android: 1, ios: 1 } };
const site = jest.fn<(address: string, init: RequestInit) => Promise<Response>>();
const told = jest.fn();
let screen: PretendScreen;

const answers = (file: unknown) => site.mockImplementation(async () => Response.json(file));
function make(more: { site?: string; clips?: boolean; os?: string; build?: number } = {}) {
  const switches = new PhoneSwitches({ site: "https://site.example", fetch: site as unknown as typeof fetch, now: Date.now, clips: true, os: "android", build: 3, screen, ...more });
  switches.watch(told);
  return switches;
}
beforeEach(() => {
  jest.useFakeTimers({ now: Date.UTC(2026, 11, 24) });
  site.mockReset();
  told.mockReset();
  screen = new PretendScreen();
  answers(YES);
});

it("29: built in is off, and a yes switches on", async () => {
  const switches = make();
  expect([switches.clips, switches.old]).toEqual([false, false]);
  await switches.ask();
  expect(switches.clips).toBe(true);
  expect(told).toHaveBeenCalledTimes(1);
  expect(site.mock.calls.map(([address, { credentials, headers }]) => [address, credentials, headers])).toEqual([["https://site.example/app.json", "omit", { "cache-control": "no-store" }]]);
});

it("29: a build that was made without clips never shows them, whatever the website says, but it still hears that it is too old", async () => {
  answers({ clips: { android: true, ios: true }, oldest: { android: 4 } });
  const switches = make({ clips: false });
  await switches.ask();
  expect([switches.clips, switches.old, told.mock.calls.length]).toEqual([false, true, 1]);
  // Without a word about it, the build decides. This one is made like the builds for the stores: see config.test.ts
  const phone = new PhoneSwitches({ site: "https://site.example", fetch: site as unknown as typeof fetch, now: Date.now, os: "android", screen });
  await phone.ask();
  expect([CLIPS, phone.clips]).toEqual([false, false]);
});

it("29: a yes for the other kind of phone is a no", async () => {
  const switches = make({ os: "ios" });
  await switches.ask();
  expect(switches.clips).toBe(false);
  expect(told).not.toHaveBeenCalled();
});

it("29: a no, a broken file, a missing file, no connection and no address: off, and the app goes on", async () => {
  const no = [
    () => answers({ ...YES, clips: { android: false, ios: true } }),
    ...["true", 1, null, {}, []].map((android) => () => answers({ clips: { android }, oldest: {} })),
    ...[null, [], "yes", 7, {}, { clips: null }, { clips: true }].map((file) => () => answers(file)),
    () => site.mockImplementation(async () => new Response("<!doctype html>", { status: 200 })),
    () => site.mockImplementation(async () => Response.json(YES, { status: 404 })),
    () => site.mockImplementation(() => Promise.reject(new Error("no connection"))),
  ];
  for (const set of no) {
    set();
    const switches = make();
    await switches.ask();
    expect([switches.clips, switches.old]).toEqual([false, false]);
  }
  expect(told).not.toHaveBeenCalled();
  site.mockClear();
  await make({ site: "" }).ask();
  expect(site).not.toHaveBeenCalled();
});

it("29: when the hour is over while a page is open, clips go off by themselves", async () => {
  const switches = make();
  await switches.ask();
  await jest.advanceTimersByTimeAsync(HOUR - 1);
  expect([switches.clips, told.mock.calls.length]).toEqual([true, 1]);
  await jest.advanceTimersByTimeAsync(1);
  expect([switches.clips, told.mock.calls.length]).toEqual([false, 2]);
  expect(site).toHaveBeenCalledTimes(1); // it does not ask by itself
});

it("29: the hour begins when we ask, not when a slow answer comes", async () => {
  const switches = make();
  site.mockImplementation(() => new Promise((done) => setTimeout(() => done(Response.json(YES)), 8_000)));
  const asked = switches.ask();
  await jest.advanceTimersByTimeAsync(8_000);
  await asked;
  expect(switches.clips).toBe(true);
  await jest.advanceTimersByTimeAsync(HOUR - 8_000);
  expect(switches.clips).toBe(false);
});

it("29: timers stand still while the phone sleeps. Afterwards the clock counts, also one that was set back", async () => {
  const switches = make();
  await switches.ask();
  jest.setSystemTime(Date.now() + HOUR);
  expect(switches.clips).toBe(false);
  screen.become("active");
  expect(told).toHaveBeenCalledTimes(2);
  await switches.ask();
  expect(switches.clips).toBe(true);
  jest.setSystemTime(Date.now() - 1);
  expect(switches.clips).toBe(false);
});

it("asks again only when the last answer is more than an hour old, once for all who ask at the same time", async () => {
  const switches = make();
  await Promise.all([switches.ask(), switches.ask()]);
  await switches.ask();
  expect(site).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(HOUR);
  answers({ clips: { android: false } }); // the owner has switched clips off
  await switches.ask();
  await switches.ask();
  expect([site.mock.calls.length, switches.clips]).toEqual([2, false]);
});

it("no answer is not an answer: the next song page tries again", async () => {
  const switches = make();
  site.mockImplementationOnce(() => Promise.reject(new Error("no connection")));
  await switches.ask();
  expect(switches.clips).toBe(false);
  await switches.ask();
  expect(switches.clips).toBe(true);
});

it("a server that never answers is given up after ten seconds", async () => {
  site.mockImplementation((_, { signal }) => new Promise((_done, fail) => { signal?.addEventListener("abort", () => fail(new Error("given up"))); }));
  const switches = make();
  const asked = switches.ask();
  await jest.advanceTimersByTimeAsync(10_000);
  await asked;
  answers(YES);
  await switches.ask();
  expect(switches.clips).toBe(true);
});

it("old: only a build with a lower number than the oldest one of its own kind of phone", async () => {
  const is = async (file: unknown, more = {}) => {
    answers(file);
    const switches = make(more);
    await switches.ask();
    return switches.old;
  };
  const clips = { android: false, ios: false };
  expect(await is({ clips, oldest: { android: 4, ios: 1 } })).toBe(true);
  expect(told).toHaveBeenCalledTimes(1); // Home says it at once, with clips off too
  expect(await is({ clips, oldest: { android: 3, ios: 9 } })).toBe(false);
  expect(await is({ clips, oldest: { android: 3, ios: 9 } }, { os: "ios" })).toBe(true);
  for (const oldest of [undefined, null, {}, { android: "soon" }]) expect(await is({ clips, oldest })).toBe(false);
  expect(await is({ clips, oldest: { android: 4 } }, { build: NaN })).toBe(false);
});
