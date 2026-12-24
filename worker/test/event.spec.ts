import { beforeEach, describe, expect, it, vi } from "vitest";
import { homeOf } from "../src/event.ts";
import { broken, call, env, freshTables, HOME, rows } from "./tools.ts";

const good = { sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", kind: "like", from: 1635014240, to: 1073359419, card: 3, src: "engine", version: "37b1fa3af4" };
let visitors = 0;
let address = "";
beforeEach(async () => {
  await freshTables();
  address = `10.0.0.${++visitors}`; // the limits count on from test to test, so each test is another visitor
});
const sid = (n = visitors) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function send(body: unknown, headers: Record<string, string> = {}, with_ = env as Parameters<typeof call>[2]) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const length = String(new TextEncoder().encode(text).length);
  return call("/api/event", { method: "POST", body: text, headers: { "content-length": length, "cf-connecting-ip": address, ...headers } }, with_);
}
/** The limits begin anew with every minute of the clock. A test that counts waits for the next minute if this one is nearly over. */
async function freshMinute(): Promise<void> {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 8000) await new Promise((done) => setTimeout(done, left + 50));
}
const answer = async (reply: Response) => [reply.status, reply.status === 204 ? "" : (await reply.json<{ error: string }>()).error];

it("saves a good event with all its fields and the time, and nothing else", async () => {
  const before = Date.now();
  const reply = await send({ ...good, name: "somebody", ip: "1.2.3.4" }, { origin: HOME });
  expect([reply.status, await reply.text()]).toEqual([204, ""]);
  const [row] = await rows<Record<string, unknown>>("SELECT * FROM events");
  expect(row).toEqual({ id: 1, sid: good.sid, kind: "like", from_id: good.from, to_id: good.to, card: 3, src: "engine", version: good.version, at: expect.any(Number) });
  expect(row?.["at"]).toBeGreaterThanOrEqual(before);
  expect(row?.["at"]).toBeLessThanOrEqual(Date.now());
});

it("a repeated vote is answered the same and counted once", async () => {
  expect((await send(good)).status).toBe(204);
  expect((await send({ ...good, card: 5 })).status).toBe(204);
  expect((await send({ ...good, kind: "clip" })).status).toBe(204);
  expect(await rows("SELECT kind, card FROM events ORDER BY id")).toEqual([{ kind: "like", card: 3 }, { kind: "clip", card: 3 }]);
});

it("counts an IPv6 address by its first half, however it is written", () => {
  for (const [address, key] of [["203.0.113.9", "203.0.113.9"], ["none", "none"], ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"], ["2001:db8:1:2::6", "2001:db8:1:2"],
    ["2001:db8::6", "2001:db8:0:0"], ["2001::2:3:4:5:6", "2001:0:0:2"], ["::1", "0:0:0:0"], ["2001:db8:1:2::", "2001:db8:1:2"]] as const) expect(homeOf(address), address).toBe(key);
});

describe("refuses", () => {
  it("another site, before anything else", async () => {
    for (const origin of ["https://evil.test", "http://x.test", "null", ""]) expect(await answer(await send("{", { origin }))).toEqual([403, "origin"]);
  });

  it("an address over its limit, before it reads the body", { timeout: 20_000 }, async () => {
    await freshMinute();
    const replies = await Promise.all(Array.from({ length: 640 }, () => send("{").then((r) => r.status)));
    expect(new Set(replies)).toEqual(new Set([400, 429]));
    expect(replies.filter((s) => s === 400).length).toBe(600);
    expect(await answer(await send(good))).toEqual([429, "busy"]);
    address = "10.9.9.9";
    expect((await send(good)).status).toBe(204); // another address is not affected
  });

  it("an IPv6 home over its limit, whichever of its addresses it takes", { timeout: 20_000 }, async () => {
    await freshMinute();
    const home = (i: number) => ({ "cf-connecting-ip": `2001:db8:0:${visitors}:${i.toString(16)}::1` });
    const replies = await Promise.all(Array.from({ length: 640 }, (_, i) => send("{", home(i + 1)).then((r) => r.status)));
    expect(replies.filter((s) => s === 400).length).toBe(600);
    expect((await send(good, { "cf-connecting-ip": `2001:db8:0:${visitors}ff::1` })).status).toBe(204); // the house next door is not affected
  });

  it("a body without a stated size, and one that is too large", async () => {
    const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify(good))); c.close(); } });
    expect(await answer(await call("/api/event", { method: "POST", body: stream, headers: { "cf-connecting-ip": address } }))).toEqual([411, "size"]);
    expect(await answer(await send({ ...good, more: "x".repeat(1024) }))).toEqual([413, "size"]);
    expect(await answer(await send({ ...good, more: "x".repeat(1024) }, { "content-length": "10" }))).toEqual([413, "size"]); // a lie
  });

  const bad: Record<string, unknown[]> = {
    sid: [undefined, 1, "", good.sid.toUpperCase(), `${good.sid}0`, `${good.sid}\n`],
    kind: [undefined, "love", "LIKE", ["like"]],
    src: [undefined, "ENGINE", "", ["engine"]],
    from: [undefined, 0, -1, 1.5, "1635014240", 1e12, null],
    to: [undefined, 0, -1, 1.5, "1073359419", 1e12, null],
    card: [undefined, 0, 6, 2.5, "3"],
    version: [undefined, "37b1fa3af", "37B1FA3AF4", "37b1fa3af4a", 1234567890],
  };
  it.each(Object.entries(bad))("a wrong %s", async (field, values) => {
    for (const value of values) expect(await answer(await send({ ...good, [field]: value })), `${field}: ${JSON.stringify(value)}`).toEqual([400, "bad_event"]);
  });

  it("a body that is no JSON object", async () => {
    for (const body of ["", "{", "[]", "null", "1", '"x"']) expect(await answer(await send(body)), body).toEqual([400, "bad_event"]);
  });

  it("a page load over its limit", { timeout: 20_000 }, async () => {
    await freshMinute();
    const replies = await Promise.all(Array.from({ length: 70 }, (_, i) => send({ ...good, sid: sid(), to: i + 1 }).then((r) => r.status)));
    expect(replies.filter((s) => s === 204).length).toBe(60);
    expect(replies.filter((s) => s === 429).length).toBe(10);
    expect((await send({ ...good, sid: sid(999) })).status).toBe(204); // another page load is not affected
  });

  it("other methods", async () => {
    for (const method of ["GET", "PUT", "DELETE", "OPTIONS"]) {
      const reply = await call("/api/event", { method });
      expect([reply.status, reply.headers.get("allow")]).toEqual([405, "POST"]);
    }
  });
});

it("says later when the database fails, and logs no part of the event", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await answer(await send({ ...good, sid: sid() }, {}, broken))).toEqual([503, "later"]);
  const said = log.mock.calls.flat().join(" ");
  log.mockRestore();
  expect(said).toContain("no such table");
  for (const secret of [sid(), address, String(good.to)]) expect(said).not.toContain(secret);
});

it("fills the last place and takes the largest numbers", async () => {
  for (const [i, src] of ["engine", "new", "popular"].entries()) {
    expect((await send({ ...good, sid: sid(500 + i), src, card: 5, from: 1, to: 999_999_999_999, kind: "open" })).status).toBe(204);
  }
  expect((await rows("SELECT 1 FROM events")).length).toBe(3);
});
