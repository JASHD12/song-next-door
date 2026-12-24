import { beforeEach, describe, expect, it, vi } from "vitest";
import { daily } from "../src/chart.ts";
import { broken, call, env, freshTables, HOME, rows } from "./tools.ts";

const good = { sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", song: 1635014240, video: "Umqb9KENgmk" };
let visitors = 0;
let address = "";
beforeEach(async () => {
  await freshTables();
  address = `10.1.0.${++visitors}`; // the limits count on from test to test, so each test is another visitor
});

function send(body: unknown, headers: Record<string, string> = {}, with_ = env as Parameters<typeof call>[2]) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return call("/api/wrong", { method: "POST", body: text, headers: { "content-length": String(text.length), "cf-connecting-ip": address, ...headers } }, with_);
}
/** The limits begin anew with every minute of the clock, see event.spec.ts */
async function freshMinute(): Promise<void> {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 8000) await new Promise((done) => setTimeout(done, left + 50));
}
const answer = async (reply: Response) => [reply.status, reply.status === 204 ? "" : (await reply.json<{ error: string }>()).error];

it("saves the song, the video and the time once for each page load, and nothing else", async () => {
  const before = Date.now();
  for (let i = 0; i < 2; i++) expect(await answer(await send({ ...good, name: "somebody" }, { origin: HOME }))).toEqual([204, ""]);
  const saved = await rows<Record<string, unknown>>("SELECT * FROM wrong_videos");
  expect(saved).toEqual([{ id: 1, sid: good.sid, song_id: good.song, video: good.video, at: expect.any(Number) }]);
  expect(saved[0]?.["at"]).toBeGreaterThanOrEqual(before);
});

describe("refuses", () => {
  it("another site", async () => {
    expect(await answer(await send(good, { origin: "https://evil.test" }))).toEqual([403, "origin"]);
  });

  it("a body that is too large", async () => {
    expect(await answer(await send({ ...good, more: "x".repeat(1024) }))).toEqual([413, "size"]);
  });

  it.each(Object.entries({
    sid: [undefined, 1, "", `${good.sid}0`],
    song: [undefined, 0, -1, 1.5, "1635014240", 1e12, null],
    video: [undefined, 1, "", "short", "Umqb9KENgmk0", "Umqb9KENgm'", "<script>al"],
  }))("a wrong %s", async (field, values) => {
    for (const value of values) expect(await answer(await send({ ...good, [field]: value })), `${field}: ${JSON.stringify(value)}`).toEqual([400, "bad_wrong"]);
  });

  it("a page load over its limit", { timeout: 20_000 }, async () => {
    await freshMinute();
    const replies = await Promise.all(Array.from({ length: 70 }, (_, i) => send({ ...good, sid: "6f1c2f5e-3f0b-4a55-9d53-000000000001", song: i + 1 }).then((r) => r.status)));
    expect(replies.filter((s) => s === 204).length).toBe(60);
    expect(replies.filter((s) => s === 429).length).toBe(10);
  });

  it("other methods", async () => {
    const reply = await call("/api/wrong");
    expect([reply.status, reply.headers.get("allow")]).toEqual([405, "POST"]);
  });
});

it("says later when the database fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  expect(await answer(await send(good, {}, broken))).toEqual([503, "later"]);
  log.mockRestore();
});

it("the daily job deletes what is older than 180 days", async () => {
  const now = Date.now(), day = 86_400_000;
  const put = (sid: string, at: number) => env.DB.prepare("INSERT INTO wrong_videos (sid, song_id, video, at) VALUES (?, 1, 'v', ?)").bind(sid, at).run();
  await put("old", now - 181 * day);
  await put("young", now - 179 * day);
  const quiet = [vi.spyOn(console, "error"), vi.spyOn(console, "log")].map((spy) => spy.mockImplementation(() => {}));
  await daily(env, now, async () => new Response("", { status: 500 }));
  for (const spy of quiet) spy.mockRestore();
  expect(await rows("SELECT sid FROM wrong_videos")).toEqual([{ sid: "young" }]);
});
