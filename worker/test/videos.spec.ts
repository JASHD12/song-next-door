// YouTube lets us keep what it told us for 30 days, so an older list of videos is given to nobody.
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { call, env } from "./tools.ts";

const NOW = Date.parse("2026-12-24T12:00:00Z");
beforeEach(() => { vi.useFakeTimers({ now: NOW, toFake: ["Date"] }); });
afterEach(() => { vi.useRealTimers(); });

const from = async (made: string, status = 200, init?: RequestInit) => {
  const text = JSON.stringify({ version: "3895d7bb42", made, videos: ["Umqb9KENgmk", ""] });
  const file = async () => new Response(status === 200 ? text : null, { status, headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", etag: '"x"' } });
  const reply = await call("/data/videos.json", init, { ...env, ASSETS: { fetch: file } as unknown as Fetcher });
  return { status: reply.status, body: await reply.text(), text, headers: reply.headers };
};

it("gives out a list of 29 days as it is", async () => {
  const { status, body, text, headers } = await from("2026-11-25");
  expect([status, body]).toEqual([200, text]);
  expect([headers.get("cache-control"), headers.get("etag"), headers.get("content-type")]).toEqual(["public, max-age=3600", '"x"', "application/json"]);
});

it.each(["2026-11-24", "2025-12-24", "", "soon"])("a list of the day %j is gone", async (made) => {
  const { status, body, headers } = await from(made);
  expect([status, body, headers.get("cache-control")]).toEqual([410, '{"error":"old"}', "no-store"]);
});

it("no list, and a browser that has it already, get the answer of the plain file", async () => {
  expect((await from("2026-12-24", 404)).status).toBe(404);
  expect((await from("2026-12-24", 304)).status).toBe(304);
});
