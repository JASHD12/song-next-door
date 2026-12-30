import { beforeEach, describe, expect, it, vi } from "vitest";
import { hourly, JOBS } from "../src/chart.ts";
import { forget, status } from "../src/status.ts";
import { broken, call, env, freshTables, rows } from "./tools.ts";

const HOUR = 3_600_000, DAY = 24 * HOUR;
const MIDNIGHT = Math.floor(Date.now() / DAY) * DAY;
const at = (hour: number) => MIDNIGHT + hour * HOUR + 23 * 60_000;
beforeEach(freshTables);

interface Status {
  since: number | null; counted: number | null; charts: Record<string, { good: number; tried: number; error: string } | null>;
  limits: { database: { today: number; yesterday: number }; assistant: { today: number; yesterday: number } | null }; votes: { from: number; step: number; hours: number[] };
}
const ids = Array.from({ length: 60 }, (_, i) => 1000 + i);
const list = { feed: { results: ids.map((id) => ({ id: String(id) })) } };
const facts = { results: ids.map((id) => ({ kind: "song", trackId: id, trackName: "Song", artistName: "A" })) };
type Answer = unknown;
const give = (answer: Answer) => {
  if (answer instanceof Error) throw answer;
  return typeof answer === "number" ? new Response("no", { status: answer }) : typeof answer === "string" ? new Response(answer) : Response.json(answer);
};
async function run(now: number, chart: Answer = list, details: Answer = facts, with_ = env) {
  const said = ["error", "log"].map((name) => vi.spyOn(console, name as "error" | "log").mockImplementation(() => {}));
  try { await hourly(with_, now, async (address) => give(address.includes("/lookup?") ? details : chart)); } finally { for (const one of said) one.mockRestore(); }
}
const seen = async (now: number) => (await status(env, JOBS, now)).json<Status>();
const votes = (n: number, time: number, name = "a") => env.DB.prepare(`
  INSERT INTO events (sid, kind, from_id, to_id, card, src, version, at)
  WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < ?1) SELECT ?3, 'like', 1, x, 2, 'engine', 'v', ?2 FROM c`).bind(n, time, name + time).run();

describe("GET /api/status", () => {
  it("is there before the first job, and names every chart that should come", async () => {
    const reply = await call("/api/status");
    expect([reply.status, reply.headers.get("cache-control")]).toEqual([200, "public, max-age=300"]);
    expect(await reply.json()).toEqual({
      since: null, counted: null, charts: { top: null },
      limits: { database: { today: 0, yesterday: 0 }, assistant: { today: 0, yesterday: 0 } }, votes: { from: 0, step: 10, hours: [] },
    });
  });

  it("tells the last success of a chart, and keeps it when the next day fails", async () => {
    await run(at(-3));
    await run(at(21), 403);
    const { charts, since, counted } = await seen(at(22));
    expect(charts["top"]).toEqual({ good: at(-3), tried: at(21), error: "chart_403" });
    expect([since, counted]).toEqual([at(-3), at(21)]);
    await run(at(45));
    expect((await seen(at(46))).charts["top"]).toEqual({ good: at(45), tried: at(45), error: "" });
  });

  it("does not name the charts of languages any more, also when the database still remembers that Apple refused them", async () => {
    await env.DB.prepare("INSERT INTO jobs (name, first, tried, good, error, wrote) VALUES ('pa', ?1, ?1, 0, 'chart_403', 0)").bind(at(-12)).run();
    await run(at(1));
    expect(Object.keys((await seen(at(2))).charts)).toEqual(["top"]);
  });

  const slow = Object.assign(new Error("too long"), { name: "TimeoutError" });
  it.each<[string, Answer, Answer]>([
    ["chart_403", 403, facts], ["chart_429", 429, facts], ["chart_timeout", slow, facts], ["chart_failed", new Error("no way"), facts],
    ["chart_form", "<html>", facts], ["chart_form", {}, facts], ["chart_short", { feed: { results: [] } }, facts],
    ["details_403", list, 403], ["details_timeout", list, slow], ["details_form", list, "oops"], ["details_form", list, {}], ["details_short", list, { results: [] }],
  ])("says %s and never Apple's own words", async (code, chart, details) => {
    await run(at(21), chart, details);
    expect((await seen(at(22))).charts["top"]).toEqual({ good: 0, tried: at(21), error: code });
  });

  it("says save when Apple answered and our database did not", async () => {
    const half = { ...env, DB: { batch: env.DB.batch.bind(env.DB), prepare: (sql: string) => { if (/INTO new_songs/.test(sql)) throw new Error("full"); return env.DB.prepare(sql); } } as unknown as D1Database };
    await run(at(21), list, facts, half);
    expect((await seen(at(22))).charts["top"]?.error).toBe("save");
  });

  it("counts every full hour once, also those without votes and those that a job missed, and shows tens only", async () => {
    await run(at(1));
    await votes(47, at(1));
    await votes(9, at(3));
    await votes(500, at(5)); // this hour is not over
    await run(at(2));
    await run(at(2));
    await run(at(5));
    expect(await rows("SELECT hour - (SELECT min(hour) FROM hours) AS h, votes FROM hours ORDER BY hour")).toEqual([0, 47, 0, 9, 0].map((votes, h) => ({ h, votes })));
    expect((await seen(at(5))).votes).toEqual({ from: MIDNIGHT, step: 10, hours: [0, 40, 0, 0, 0] });
  });

  it("keeps 14 days, also after a long rest", async () => {
    await run(at(0));
    await run(at(40 * 24));
    const { votes: { hours, from } } = await seen(at(40 * 24));
    expect([hours.length, from]).toEqual([336, MIDNIGHT + 26 * DAY]);
    expect((await rows<{ n: number }>("SELECT count(*) AS n FROM hours"))[0]?.n).toBe(336);
  });

  it("says how much of the day's limit is used, today and yesterday", async () => {
    await run(at(-2));
    await votes(4000, at(-1));
    await votes(9000, at(2));
    await env.DB.prepare("INSERT INTO wrong_videos (sid, song_id, video, at) VALUES ('a', 1, 'v', ?)").bind(at(2)).run();
    await run(at(15)); // no chart in this hour
    const { limits } = await seen(at(15));
    expect(limits).toEqual({ database: { today: 27, yesterday: 12 }, assistant: { today: 0, yesterday: 0 } });
    // Switched off there is nothing to watch
    forget();
    expect((await (await status({ ...env, ASK: "off" }, [], at(15))).json<Status>()).limits.assistant).toBeNull();
  });

  it("three rows is what a vote really writes, and a report of a wrong video too", async () => {
    const one = await env.DB.prepare("INSERT INTO events (sid, kind, from_id, to_id, card, src, version, at) VALUES ('a', 'like', 1, 2, 2, 'engine', 'v', 5)").run();
    const two = await env.DB.prepare("INSERT INTO wrong_videos (sid, song_id, video, at) VALUES ('a', 1, 'v', 5)").run();
    expect([one.meta.rows_written, two.meta.rows_written]).toEqual([3, 3]);
  });

  it("holds nothing that came from a visitor", async () => {
    await env.DB.prepare("INSERT INTO events (sid, kind, from_id, to_id, card, src, version, at) VALUES ('secret-sid', 'like', 777000111, 777000222, 2, 'engine', 'v', ?)").bind(at(1)).run();
    await run(at(2));
    expect(JSON.stringify(await seen(at(2)))).not.toMatch(/secret|777000|"like"/);
  });

  it("reads the database once in five minutes", async () => {
    await run(at(1));
    await seen(at(2));
    const read = vi.spyOn(env.DB, "batch");
    for (let i = 0; i < 20; i++) await seen(at(2) + i);
    expect(read).not.toHaveBeenCalled();
    await seen(at(2) + 5 * 60_000);
    expect(read).toHaveBeenCalledTimes(1);
    read.mockRestore();
  });

  it("without its tables it says so, and the charts come all the same", async () => {
    const without = { ...env, DB: {
      prepare: (sql: string) => { if (/\b(jobs|hours)\b/.test(sql)) throw new Error("D1_ERROR: no such table: jobs"); return env.DB.prepare(sql); },
      batch: env.DB.batch.bind(env.DB),
    } as unknown as D1Database };
    await run(at(21), list, facts, without);
    expect((await rows("SELECT id FROM new_songs")).length).toBe(60);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const replies = [await status(without, JOBS), await status({ ...broken, DB: { prepare: () => { throw new Error("away"); } } as unknown as D1Database }, JOBS)];
    error.mockRestore();
    expect(await Promise.all(replies.map(async (r) => [r.status, r.headers.get("cache-control"), await r.json()]))).toEqual([
      [503, "no-store", { error: "tables" }], [503, "no-store", { error: "later" }],
    ]);
  });

  it("takes no other method", async () => {
    expect((await call("/api/status", { method: "POST", body: "x" })).status).toBe(405);
  });
});
