// The second half of a vote, only with LEARN on. docs/ML-PLAN.md, 9.3.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../src/env.ts";
import { cleanTries, partOf } from "../src/learn.ts";
import worker from "../src/index.ts";
import { call, env, freshTables, rows } from "./tools.ts";

const on = { ...env, DB: env.DB, ASSETS: env.ASSETS, PER_TAB: env.PER_TAB, PER_ADDRESS: env.PER_ADDRESS, LEARN: "on" } as unknown as Env;
const good = { sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", kind: "like", from: 1635014240, to: 1073359419, card: 3, src: "engine", version: "37b1fa3af4" };
const drawn = { ...good, arm: "draw", chance: 167, step: 0 };
let visitors = 0;
beforeEach(async () => {
  await freshTables();
  await env.DB.prepare("DELETE FROM tries").run();
  visitors++;
});
const send = async (body: object, with_ = on) => {
  const text = JSON.stringify(body);
  return (await call("/api/event", { method: "POST", body: text, headers: { "content-length": String(text.length), "cf-connecting-ip": `10.7.0.${visitors}` } }, with_)).status;
};
const HOUR = 3_600_000;

it("switched off, a vote is saved as always, whatever comes with it, and nothing goes into the table for learning", async () => {
  for (const extra of [{}, { arm: "draw", chance: 167, step: 0 }, { arm: "nonsense" }]) {
    await env.DB.prepare("DELETE FROM events").run();
    expect(await send({ ...good, ...extra }, env)).toBe(204);
    const [row] = await rows("SELECT * FROM events");
    expect(row).toEqual({ id: expect.any(Number), sid: good.sid, kind: "like", from_id: good.from, to_id: good.to, card: 3, src: "engine", version: good.version, at: expect.any(Number) });
  }
  expect(await rows("SELECT * FROM tries")).toEqual([]);
});

it("switched on, a vote on a card that takes part is kept a second time, without the number of the page load", async () => {
  expect(await send(drawn)).toBe(204);
  expect(await send({ ...drawn, kind: "skip", to: 7, card: 5, arm: "new", chance: 500, step: 3 })).toBe(204);
  const found = await rows("SELECT * FROM tries ORDER BY id");
  const same = { hour: Math.floor(Date.now() / HOUR), part: partOf(good.sid), from_id: good.from, version: good.version };
  expect(found).toEqual([
    { ...same, id: 1, to_id: good.to, card: 3, arm: "draw", chance: 167, step: 0, liked: 1 },
    { ...same, id: 2, to_id: 7, card: 5, arm: "new", chance: 500, step: 3, liked: 0 },
  ]);
  expect(JSON.stringify(found)).not.toContain(good.sid.slice(0, 8));
  // The report on the engine must not take a drawn song for its choice
  expect(await rows("SELECT version FROM events ORDER BY id")).toEqual([{ version: "37b1fa3af4+draw" }, { version: "37b1fa3af4+new" }]);
});

it("a repeated vote counts once, and clips, opened songs, other cards and the app give no second note", async () => {
  await send(drawn);
  await send(drawn);
  expect((await rows("SELECT 1 FROM tries")).length).toBe(1);
  for (const kind of ["clip", "open"]) expect(await send({ ...drawn, kind })).toBe(204);
  expect(await send({ ...good, to: 8 })).toBe(204);
  expect(await send({ ...good, to: 9, src: "popular" })).toBe(204);
  expect((await rows("SELECT 1 FROM tries")).length).toBe(1);
  expect(await rows("SELECT version, count(*) AS n FROM events GROUP BY version ORDER BY n DESC")).toEqual([{ version: "37b1fa3af4", n: 4 }, { version: "37b1fa3af4+draw", n: 1 }]);
});

it("refuses nonsense", async () => {
  for (const bad of [{ arm: "best" }, { arm: 1 }, { arm: undefined }, { chance: 0 }, { chance: 1001 }, { chance: 1.5 }, { chance: undefined }, { step: -1 }, { step: "0" }, { step: undefined }, { card: 1 }, { src: "popular" }]) {
    expect(await send({ ...drawn, ...bad }), JSON.stringify(bad)).toBe(400);
  }
  expect(await rows("SELECT 1 FROM events")).toEqual([]);
});

describe("without the table", () => {
  /** A database that knows no `tries` */
  const without = { ...on, DB: {
    prepare: (sql: string) => env.DB.prepare(sql.replace(/\btries\b/, "tries_that_are_not_there")),
    batch: (all: D1PreparedStatement[]) => env.DB.batch(all),
  } } as unknown as Env;

  it("no vote is lost", async () => {
    expect(await send(drawn, without)).toBe(204);
    expect(await rows("SELECT kind, version FROM events")).toEqual([{ kind: "like", version: "37b1fa3af4+draw" }]);
  });

  it("the cleaning says nothing", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await cleanTries(without, Date.now());
    expect(log).not.toHaveBeenCalled();
    log.mockRestore();
  });
});

it("another fault of the database is not hidden", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const down = { ...on, DB: { prepare: env.DB.prepare.bind(env.DB), batch: async () => { throw new Error("D1 is overloaded"); } } } as unknown as Env;
  expect(await send(drawn, down)).toBe(503);
  log.mockRestore();
});

it("votes older than 180 days go once a day, also when the switch is off again", async () => {
  const now = Date.UTC(2027, 5, 1, 21, 23), hour = Math.floor(now / HOUR);
  const put = (at: number) => env.DB.prepare("INSERT INTO tries (hour, part, from_id, to_id, card, arm, chance, step, version, liked) VALUES (?, 1, 1, 2, 3, 'draw', 167, 0, 'x', 1)").bind(at).run();
  for (const days of [181, 179]) await put(hour - days * 24);
  const said = [vi.spyOn(console, "error").mockImplementation(() => {}), vi.spyOn(console, "log").mockImplementation(() => {})];
  const get = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("no network in tests"));
  await worker.scheduled({ scheduledTime: now - HOUR, cron: "", noRetry() {} } as never, env);
  expect((await rows("SELECT 1 FROM tries")).length).toBe(2);
  await worker.scheduled({ scheduledTime: now, cron: "", noRetry() {} } as never, env);
  expect(await rows("SELECT hour FROM tries")).toEqual([{ hour: hour - 179 * 24 }]);
  for (const one of [...said, get]) one.mockRestore();
});

it("a page load falls into one of 64 groups", () => {
  expect([partOf("00000000-…"), partOf("3f"), partOf("40"), partOf("ff")]).toEqual([0, 63, 0, 63]);
});
