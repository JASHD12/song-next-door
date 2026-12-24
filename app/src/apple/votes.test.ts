// Test 32 of HANDOVER-APP.md. What is sent has to be what our own server accepts, so the server's own code reads it here.
import { beforeEach, expect, it, jest } from "@jest/globals";
import type { Vote } from "../contracts.ts";
import { type PretendApp, pretendApp } from "../test/pretend.tsx";
import { PhoneVotes } from "./votes.ts";

const { readEvent } = require("../../../worker/src/event.ts") as { readEvent(body: ArrayBuffer): Record<string, unknown> | null };
const SID = "1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed";
const vote: Vote = { kind: "like", from: 0, to: 3, card: 2, src: "engine", real: true };

const post = jest.fn<(address: string, init: RequestInit) => Promise<Response>>();
let app: PretendApp;
let votes: PhoneVotes;
beforeEach(async () => {
  jest.useFakeTimers();
  post.mockReset().mockImplementation(async () => new Response(null, { status: 204 }));
  app = await pretendApp();
  app.visit.sid = SID;
  votes = make("https://site.example");
});
const make = (site: string) => new PhoneVotes({ store: app.store, songs: app.songs, visit: app.visit, site, fetch: post as unknown as typeof fetch });
const say = (word: string) => app.store.settings.set("send", word);

it("32: without an answer, or with a no, nothing is ever sent", () => {
  votes.send(vote);
  for (const word of ["no", "", "Yes", "true"]) {
    say(word);
    for (const kind of ["like", "skip", "clip", "open"] as const) votes.send({ ...vote, kind });
  }
  expect(post).not.toHaveBeenCalled();
});

it("32: with a yes, the body is the website's, and the server takes every kind of it", () => {
  say("yes");
  for (const kind of ["like", "skip", "clip", "open"] as const) {
    for (const src of ["engine", "new", "popular"] as const) {
      post.mockClear();
      votes.send({ ...vote, kind, src });
      const [[address, { method, headers, credentials, body }]] = post.mock.calls as [[string, RequestInit]];
      expect([address, method, credentials]).toEqual(["https://site.example/api/event", "POST", "omit"]);
      expect(headers).toMatchObject({ "content-type": "application/json" });
      const right = { sid: SID, kind, from: 1001, to: 1004, card: 2, src, version: "0123456789" };
      expect(JSON.parse(String(body))).toEqual(right);
      expect(readEvent(new TextEncoder().encode(String(body)).buffer as ArrayBuffer)).toEqual(right);
    }
  }
});

it("32: a no that comes later counts at once", () => {
  say("yes");
  votes.send(vote);
  say("no");
  votes.send(vote);
  expect(post).toHaveBeenCalledTimes(1);
});

it("32: nothing for cards with a stand-in list, for songs that are not there, without songs and without a site", () => {
  say("yes");
  votes.send({ ...vote, real: false });
  votes.send({ ...vote, to: 99 });
  votes.send({ ...vote, from: -1 });
  make("").send(vote);
  app.songs.lib = null;
  votes.send(vote);
  expect(post).not.toHaveBeenCalled();
});

it("32: the number of the visit is read again for each vote", () => {
  say("yes");
  votes.send(vote);
  app.visit.sid = SID.replace("1b9d", "2c0e");
  votes.send(vote);
  expect(post.mock.calls.map(([, { body }]) => (JSON.parse(String(body)) as { sid: string }).sid)).toEqual([SID, app.visit.sid]);
});

it("whatever the server says, or if it cannot be reached, the app goes on", async () => {
  say("yes");
  post.mockImplementationOnce(async () => new Response("nonsense", { status: 503 })).mockImplementationOnce(() => Promise.reject(new Error("no connection")));
  votes.send(vote);
  votes.send(vote);
  await jest.advanceTimersByTimeAsync(60_000);
  expect(post).toHaveBeenCalledTimes(2); // and nothing is tried again
});
