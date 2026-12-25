// tools/ask/try.ts against the real code of our server with the stand-in behind it, over a real connection on this computer. No model is asked.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { beforeAll, expect, it } from "vitest";
import { type Behaviour, standIn } from "../../worker/test/stand-in.ts";
import { NOTICE } from "../../site/src/ask/shapes.ts";
import { openAll, server } from "./exam.ts";
import { type Asking, notBefore, numbers, pick, quantile, refused, run, type Wish, wrongOf } from "./try.ts";

const read = (file: string) => readFileSync(path.join(import.meta.dirname, "../..", file), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const all = read("engine/evals/wishes.jsonl") as (Wish & { half: string; lang: string })[];
const plans = Object.assign({}, ...read("tools/ask/recorded.jsonl")) as Record<string, object>;
let lab: Pick<Asking, "tools" | "texts">;
beforeAll(async () => { lab = await openAll(new Set(["words", "meaning", "played"])); }, 60_000);

it("asks the copy and this computer, nothing else", () => {
  const live = "https://listen.song-nextdoor.workers.dev", no = (at: string) => refused(at, live);
  for (const at of ["https://ask-try-listen.song-nextdoor.workers.dev", "https://ask-try-listen.song-nextdoor.workers.dev/", "http://localhost:8787", "http://127.0.0.1:9/ok"]) expect(no(at), at).toBeNull();
  for (const at of [live, `${live}/`, "https://LISTEN.song-nextdoor.workers.dev", "https://listen.song-nextdoor.workers.dev.", "http://listen.song-nextdoor.workers.dev:443", "https://x@listen.song-nextdoor.workers.dev"]) expect(no(at), at).toContain("live site");
  for (const at of ["https://example.com", "http://ask-try-listen.song-nextdoor.workers.dev", "https://ask-try-listen.song-nextdoor.workers.dev.example.com", "https://localhost.example.com", "https://song-nextdoor.workers.dev", "ask-try", ""]) expect(no(at), at).not.toBeNull();
});

it("takes 40 wishes of the tuning half, always the same, of every kind", () => {
  const some = pick(all, 40), half = new Map(all.map((w) => [w.n, w.half]));
  expect(some).toHaveLength(40);
  expect(new Set(some.map((w) => w.n)).size).toBe(40);
  expect(some.filter((w) => half.get(w.n) !== "tuning")).toEqual([]);
  expect(new Set(some.map((w) => w.kind))).toEqual(new Set(all.map((w) => w.kind)));
  expect(pick(all, 40)).toEqual(some);
  expect(pick(all, 500)).toHaveLength(100);
});

it("waits for the hour at which one address has room for a whole run", () => {
  const at = (time: string) => Date.parse(`2026-12-26T${time}:00Z`);
  expect(notBefore(at("09:40"), 40)).toBeNull();
  expect(notBefore(at("03:00"), 40)).toBe(at("09:40"));
  expect(notBefore(at("03:00"), 10)).toBeNull();
});

/** Our server on this computer. before: answers in its place, for some requests */
async function site<T>(more: Behaviour, use: (at: string, bodies: { step: string; agreed: number; sid: string }[]) => Promise<T>, before: (n: number) => [number, string] | null = () => null): Promise<T> {
  const bodies: { step: string; agreed: number; sid: string; wish: string }[] = [], byText = new Map(all.map((w) => [w.text.replace(/[<>{}]+/g, " ").replace(/\s+/g, " ").trim(), plans[w.n]]));
  const answer = server(standIn({ plan: ({ data }) => ({ kind: "songs", speech: "en", ...(byText.get(data["wish"] as string) ?? { kind: "unclear" }) }), ...more }), lab.texts);
  const http = createServer(async (request, reply) => {
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    bodies.push(JSON.parse(Buffer.concat(parts).toString()));
    const instead = before(bodies.length);
    if (instead) return void reply.writeHead(instead[0]).end(instead[1]);
    const said = await answer(JSON.parse(Buffer.concat(parts).toString()), new AbortController().signal);
    reply.writeHead(said.status, { "content-type": "application/x-ndjson" });
    for await (const part of (said.body ?? []) as AsyncIterable<Uint8Array>) reply.write(part);
    reply.end();
  });
  await new Promise<void>((done) => http.listen(0, "127.0.0.1", done));
  try { return await use(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, bodies); } finally { http.closeAllConnections(); http.close(); }
}

it("asks as the page does, and counts what came", async () => {
  await site({}, async (at, bodies) => {
    const wishes = pick(all, 40), done = await run({ at, wishes, ...lab, pause: 0 }), n = numbers(done, 40);
    expect([done.answers.length, done.stopped, n.errors]).toEqual([40, "", {}]);
    expect(new Set(bodies.map((b) => b.agreed))).toEqual(new Set([NOTICE]));
    expect(new Set(bodies.map((b) => b.sid)).size).toBe(40);
    expect(n.requests).toBe(bodies.length);
    expect(n.units).toBeCloseTo(done.answers.flatMap((a) => a.requests.flatMap((r) => r.lines.flatMap((l) => (l.is === "end" ? [l.units] : [])))).reduce((a, b) => a + b, 0), 0);
    expect(n.units).toBeGreaterThan(40);
    expect(n.seconds_for_the_visitor.slowest_5_percent).toBeGreaterThanOrEqual(n.seconds_for_the_visitor.middle);
  });
}, 60_000);

it("never uses more units than it may, and leaves out the wish that it could not finish", async () => {
  await site({}, async (at) => {
    const done = await run({ at, wishes: pick(all, 40), ...lab, pause: 0, most: 60 });
    expect(done.stopped).toContain("60 units");
    expect(done.units).toBeLessThanOrEqual(60);
    expect(done.answers.length).toBeGreaterThan(0);
    expect(done.answers.length).toBeLessThan(40);
    expect(done.answers.every((a) => a.requests.length)).toBe(true);
  });
}, 60_000);

it("names errors by kind, asks again after busy, and stops when there is no room", async () => {
  const wishes = pick(all, 8);
  const at = async (before: (n: number) => [number, string] | null) => site({}, (address) => run({ at: address, wishes, ...lab, pause: 0 }), before);
  const once = await at((n) => (n === 1 ? [429, '{"error":"busy","again":0}'] : n === 2 ? [503, "error code: 1102"] : null)), n = numbers(once, 8);
  expect(once.answers).toHaveLength(8);
  expect(n.errors).toEqual({ "503 1102, computing time used up": 1 });
  const limit = await at((k) => (k > 3 ? [429, '{"error":"limit","again":5}'] : null));
  expect(limit.stopped).toContain("no room");
  expect(limit.answers.length).toBeLessThan(4);
  const dead = await at(() => [500, "secret words"]);
  expect([dead.answers.length, dead.stopped]).toEqual([5, "five wishes in a row got no answer"]);
  expect(numbers(dead, 8).errors).toEqual({ 500: 5 });
  // Nobody knows what they have cost, so the dearest case counts
  expect(dead.units).toBeGreaterThan(5);
}, 60_000);

it("counts answers of the model that could not be used", async () => {
  await site({ fails: (agent: string) => (agent === "embed" ? "3040: no capacity" : undefined) } as Behaviour, async (at) => {
    const done = await run({ at, wishes: pick(all, 4), ...lab, pause: 0 });
    expect(numbers(done, 4).invalid_answers["no numbers for the meaning"]).toBeGreaterThan(0);
  });
}, 60_000);

it("reads answers that were cut off, and counts as numpy does", () => {
  expect(wrongOf(200, "", [], false)).toBe("cut off");
  expect(wrongOf(200, "", [{ is: "end", calls: 1, ms: 1, units: 1 }], false)).toBe("");
  expect(wrongOf(200, "", [{ is: "trouble", why: "slow", again: 0 }], false)).toBe("model: slow");
  expect(wrongOf(0, "", [], true)).toContain("no connection");
  expect([quantile([], 0.5), quantile([3, 1, 2], 0.5), quantile([1, 2, 3, 4], 0.95)]).toEqual([0, 2, 3.8499999999999996]);
});
