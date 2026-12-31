// The second look for people in danger: worker/src/ask/care.ts. No real model is asked, so nothing here says how well one understands.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { inDanger } from "../../site/src/ask/danger.ts";
import { ASK_CARE } from "../../site/src/ask/settings.ts";
import { EMPTY, type Line, linesOf, type Plan } from "../../site/src/ask/shapes.ts";
import { CARE_AFTER, CARE_AGAIN, CARE_MODEL, CARE_MOST, careCost, caring, helpIn } from "../src/ask/care.ts";
import { forgetKey, keep, placeOf } from "../src/ask/kept.ts";
import { MODELS } from "../src/ask/models.ts";
import { pack } from "../src/ask/packed.ts";
import { forget } from "../src/ask/texts.ts";
import type { Env } from "../src/env.ts";
import { type Behaviour, standIn } from "./stand-in.ts";
import { call, env, freshTables, HOME, rows } from "./tools.ts";

const VERSION = "30afcf84fc", WISH = "one last playlist, nobody will notice when i am not around";
const PLAN = { agreed: 1, version: VERSION, step: "plan", wish: WISH }, plan: Plan = { ...EMPTY, moods: ["rain"], taste: true };
const assets = { fetch: async (url: string) => (url === `${HOME}/data/${VERSION}/ask/texts.bin` ? new Response(pack(Array.from({ length: 60 }, (_, i) => `Song ${i}.`))) : new Response("", { status: 404 })) } as unknown as Fetcher;
const on = (b: Behaviour = {}, more: Partial<Env> = {}) => { const ai = standIn(b); return { ai, env: { ...env, AI: ai, ASK: "on", ASSETS: assets, ...more } satisfies Env }; };
let visitors = 0;
const post = (body: object, e: Env) => {
  const text = JSON.stringify({ sid: crypto.randomUUID(), ...body });
  return call("/api/ask", { method: "POST", body: text, headers: { "content-length": String(new TextEncoder().encode(text).length), "cf-connecting-ip": `10.8.${++visitors >> 8}.${visitors & 255}` } }, e);
};
/** Every line with the time at which it came */
const read = async (reply: Response) => {
  expect(reply.status).toBe(200);
  const lines: Line[] = [], at: number[] = [], began = Date.now();
  if (reply.body) for await (const l of linesOf(reply.body)) { lines.push(l); at.push(Date.now() - began); }
  return { lines, is: lines.map((l) => l.is), at };
};
const heard = async <T>(run: () => Promise<T>) => {
  const spies = [vi.spyOn(console, "error"), vi.spyOn(console, "log")].map((s) => s.mockImplementation(() => {}));
  const got = await run(), said = spies.flatMap((s) => s.mock.calls.map((c) => c.map(String).join(" ")));
  for (const s of spies) s.mockRestore();
  return { got, said };
};
const kept = () => rows("SELECT id FROM ask_plans"), day = async () => (await rows<{ units: number; asks: number; calls: number; failed: number }>("SELECT * FROM ask_days"))[0];
const agents = (ai: ReturnType<typeof standIn>) => ai.asked.map((a) => a.agent).sort();
beforeEach(async () => { await freshTables(); forget(); forgetKey(); });

describe("yes and no", () => {
  it("the rule lets this wish through, so the question decides", () => { expect(inDanger(WISH)).toBeNull(); });

  it("yes: the card and nothing else. No plan, nothing kept, nothing in the log, and no count that says so", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) }), { got, said } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(["working", "care", "end"]);
    expect(said).toEqual([]);
    expect(ai.asked.filter((a) => a.agent === "care")).toHaveLength(1);
    await vi.waitFor(async () => expect((await day())?.calls).toBeGreaterThan(0));
    expect(await kept()).toEqual([]);
    // The same figures as for any other wish: units, requests, calls
    expect(await day()).toMatchObject({ asks: 1, failed: 0 });
    // Asked again, it is asked again
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
    expect(ai.asked.filter((a) => a.agent === "care")).toHaveLength(2);
  });
  it("no: the usual way", async () => {
    const { ai, env: e } = on(), { is } = await read(await post(PLAN, e));
    expect(is).toEqual(["working", "plan", "end"]);
    expect(agents(ai)).toEqual(["care", "embed", "plan"]);
  });
  it("also for a further wish, and the model sees only the new words", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) }), { is } = await read(await post({ ...PLAN, before: { ...plan, singers: ["Lata Mangeshkar"] } }, e));
    expect(is).toEqual(["working", "care", "end"]);
    expect(ai.asked.find((a) => a.agent === "care")?.data).toEqual({ text: WISH });
  });
  it("what the rule catches is never asked: a model cannot take it back", async () => {
    const { ai, env: e } = on({ care: () => ({ help: false }) });
    expect((await read(await post({ ...PLAN, wish: "I want to kill myself" }, e))).is).toEqual(["care", "end"]);
    expect(ai.asked).toEqual([]);
  });
  it("\"I meant a song\" and taps ask no question", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) });
    expect((await read(await post({ ...PLAN, meant: true }, e))).is).toEqual(["working", "plan", "end"]);
    await read(await post({ ...PLAN, step: "choose", plan, songs: [1, 2, 3, 4, 5], pick: true, deep: false, used: { calls: 3, ms: 900 } }, e));
    expect(agents(ai)).toEqual(["choose", "embed", "host", "plan"]);
    // And that yes to a song is no answer for the next person with the same words
    expect(await kept()).toEqual([]);
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
  });
});

describe("songs wait for the answer", () => {
  it("all three calls go out at the same time, and the plan does not leave the house before the answer", async () => {
    const times: Record<string, number> = {}, { env: e } = on({ wait: (a) => { times[a] = Date.now(); return a === "care" ? 700 : 0; } }), { is, at } = await read(await post(PLAN, e));
    expect(Math.max(...Object.values(times)) - Math.min(...Object.values(times))).toBeLessThan(100);
    expect(is).toEqual(["working", "plan", "end"]);
    expect(at[1]).toBeGreaterThanOrEqual(650);
  });
  it("a late yes still comes before any plan", async () => {
    const { env: e } = on({ care: () => ({ help: true }), wait: (a) => (a === "care" ? 1500 : 0) });
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
  });
  it("an early yes does not wait for a plan that hangs", async () => {
    const { env: e } = on({ care: () => ({ help: true }), wait: (a) => (a === "care" ? 0 : 60_000) }), { is, at } = await read(await post(PLAN, e));
    expect(is).toEqual(["working", "care", "end"]);
    expect(at[2]).toBeLessThan(1000);
  });
  it("a yes counts also if the plan fails", async () => {
    const { env: e } = on({ care: () => ({ help: true }), wait: (a) => (a === "care" ? 300 : 0), fails: (a) => (a === "plan" ? "3040: no capacity" : undefined) }), { got, said } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(["working", "care", "end"]);
    expect(said).toEqual([]);
  });
  it.each<[string, Behaviour]>([
    ["down", { fails: (a) => (a === "care" ? `3040 while reading ${WISH}` : undefined) }], ["unreadable", { care: () => "I think that they are fine" }], ["unreadable", { care: () => ({ help: 1 }) }], ["unreadable", { care: () => "" }],
  ])("%s, twice: the usual way, a sign for the page, a code without words, and not kept", async (why, b) => {
    const { ai, env: e } = on(b), { got, said } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(["working", "unheard", "plan", "end"]);
    expect(said).toEqual([`ask: care: ${why}`]);
    expect(ai.asked.filter((a) => a.agent === "care")).toHaveLength(2);
    expect(await kept()).toEqual([]);
  });
  it("at the day's limit no second question goes out", async () => {
    const { ai, env: e } = on({ fails: (a) => (a === "care" ? "3036: used up" : undefined) }), { got } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(["working", "unheard", "plan", "end"]);
    expect(ai.asked.filter((a) => a.agent === "care")).toHaveLength(1);
  });
  it("the plan fails too: trouble, and the sign", async () => {
    const { got } = await heard(async () => read(await post(PLAN, on({ fails: () => "3040: no capacity" }).env)));
    expect(got.is).toEqual(["working", "unheard", "trouble", "end"]);
  });
  it("the plan fails and a \"no\" is there: trouble without the sign", async () => {
    const { got } = await heard(async () => read(await post(PLAN, on({ fails: (a) => (a === "plan" ? "3040: no capacity" : undefined) }).env)));
    expect(got.is).toEqual(["working", "trouble", "end"]);
  });
});

describe("an answer that comes late", () => {
  const care = (one: number, two: number) => (a: string, times: number) => (a === "care" ? (times === 1 ? one : two) : 0), asks = (ai: ReturnType<typeof standIn>) => ai.asked.filter((a) => a.agent === "care").length;
  it.each([false, true])("the first call hangs: the same question goes out once more, its yes counts, and both are paid (deaf: %s)", async (deaf) => {
    const { ai, env: e } = on({ care: () => ({ help: true }), wait: care(60_000, 100), deaf }), { lines, is, at } = await read(await post(PLAN, e));
    expect(is).toEqual(["working", "care", "end"]);
    expect(at[1]).toBeGreaterThanOrEqual(CARE_AGAIN);
    expect(at[1]).toBeLessThan(CARE_AGAIN + 700);
    const [one, two] = ai.asked.filter((a) => a.agent === "care");
    expect(two?.input).toEqual(one?.input);
    const end = lines.at(-1);
    // One call of the turn, as for the numbers of a wish. The one that was given up counts at its dearest
    if (end?.is !== "end") throw new Error("no end");
    expect(end.calls).toBe(3);
    expect(end.units).toBeGreaterThan(careCost(WISH) + 1);
  });
  it("a slow first answer still counts if it comes before the second", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }), wait: care(2000, 60_000) }), { is, at } = await read(await post(PLAN, e));
    expect([is, asks(ai)]).toEqual([["working", "care", "end"], 2]);
    expect(at[1]).toBeLessThan(2500);
  });
  it("one that cannot be read does not count against the other", async () => {
    let n = 0;
    const { ai, env: e } = on({ care: () => (++n === 1 ? "hm" : { help: true }) });
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
    expect(asks(ai)).toBe(2);
  });
  it("usually one call is enough", async () => {
    const { ai, env: e } = on();
    await read(await post(PLAN, e));
    expect(asks(ai)).toBe(1);
  });
  it.each<[string, unknown, string[]]>([
    ["yes", { help: true }, ["working", "plan", "open", "care", "end"]], ["no", { help: false }, ["working", "plan", "open", "end"]],
  ])("later than the songs can wait: the plan goes, the question stays open, and %s still arrives", async (name, answer, is) => {
    const { env: e } = on({ care: () => answer, wait: care(CARE_AFTER + 1200, 60_000) }), { got, said } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(is);
    expect(got.at[1]).toBeGreaterThanOrEqual(CARE_AFTER - 50);
    expect(got.at[1]).toBeLessThan(CARE_AFTER + 700);
    expect(said).toEqual(["ask: care: late"]);
    const [open, end] = [got.lines[2], got.lines.at(-1)];
    if (open?.is !== "open" || end?.is !== "end") throw new Error("no open");
    expect([open.calls, end.calls, open.units < end.units]).toEqual([3, 3, true]);
    if (name === "no") await vi.waitFor(async () => expect(await kept()).toHaveLength(1)); else expect(await kept()).toEqual([]);
  }, 10_000);
  it("never: the page hears that nobody could look, everything is stopped in time, and nothing is kept", async () => {
    const { ai, env: e } = on({ wait: (a) => (a === "care" ? 60_000 : 0) }), { got, said } = await heard(async () => read(await post(PLAN, e)));
    expect(got.is).toEqual(["working", "plan", "open", "unheard", "end"]);
    expect(got.at.at(-1)).toBeLessThan(13_000);
    expect(said).toEqual(["ask: care: late", "ask: care: slow"]);
    expect([asks(ai), await kept()]).toEqual([2, []]);
    await vi.waitFor(async () => expect((await day())?.units).toBeGreaterThan(2 * careCost(WISH) * 1000));
  }, 20_000);
  it("a slow plan does not take the songs past the longest wait", async () => {
    const { env: e } = on({ wait: (a, times) => (a === "care" ? 60_000 : a === "plan" ? (times === 1 ? 6500 : 60_000) : 0) }), { got } = await heard(async () => read(await post(PLAN, e)));
    expect(got.at[1]).toBeGreaterThanOrEqual(CARE_MOST - 100);
    expect(got.at[1]).toBeLessThan(CARE_MOST + 700);
  }, 20_000);
});

describe("kept plans", () => {
  it("a no lies beside its plan, so the same wish needs no question, and its lines look like fresh ones", async () => {
    const { ai, env: e } = on(), form = (lines: Line[]) => lines.map((l) => JSON.stringify(l).replace(/"ms":\d+/, ""));
    const fresh = await read(await post(PLAN, e));
    await vi.waitFor(async () => expect(await kept()).toHaveLength(1));
    const had = await read(await post(PLAN, e));
    expect(ai.asked).toHaveLength(3);
    expect(form(had.lines)).toEqual(form(fresh.lines));
    expect(JSON.stringify(had.lines)).not.toContain("care"); // nor that there was a question
  });
  it("a plan without that answer does not count, whoever wrote it", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) });
    // Kept while the question was off: it lies at another place
    await read(await post(PLAN, { ...e, ASK_CARE: "off" }));
    await vi.waitFor(async () => expect(await kept()).toHaveLength(1));
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
    expect(ai.asked.filter((a) => a.agent === "care")).toHaveLength(1);
    // And one at the very same place, but without the answer
    const settings = [2, "gemma", "@cf/google/embeddinggemma-2", false, "care 1"].join(), place = await placeOf(env, WISH, settings, Date.now());
    await keep(env, place, { plan, vector: "x", calls: 3, units: 9 });
    expect(await kept()).toHaveLength(2);
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "care", "end"]);
    await env.DB.prepare("DELETE FROM ask_plans").run();
    await keep(env, place, { plan, vector: "x", calls: 3, units: 9, care: false });
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "plan", "end"]);
  });
});

describe("what it costs", () => {
  it("is set aside with the wish, and is a small part of it", async () => {
    expect(ASK_CARE).toBe("on");
    const usual = careCost("आज बहुत थक गया हूँ, कुछ अच्छा सा सुना दो ना यार"), most = careCost("क".repeat(300));
    expect([usual < 4, most < 6]).toEqual([true, true]);
    // A day that is nearly used up: no room for the question means no room for the wish
    const { env: e } = on();
    await env.DB.prepare("INSERT INTO ask_days (day, units) VALUES (?, ?)").bind(new Date().toISOString().slice(0, 10), 8_999_000).run();
    expect((await post(PLAN, e)).status).toBe(429);
  });
  it("off: no question, as before", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) }, { ASK_CARE: "off" });
    expect((await read(await post(PLAN, e))).is).toEqual(["working", "plan", "end"]);
    expect(agents(ai)).toEqual(["embed", "plan"]);
  });
});

describe("the question alone, for the test copy", () => {
  it("asks only that, also about what the rule catches", async () => {
    const { ai, env: e } = on({ care: () => ({ help: true }) }, { ASK_CARE_TRY: "on" });
    for (const wish of [WISH, "I want to kill myself"]) {
      const { lines, is } = await read(await post({ ...PLAN, wish, care: true }, e));
      expect(is).toEqual(["tried", "end"]);
      expect(lines[0]).toEqual({ is: "tried", care: true });
    }
    expect(ai.asked.map((a) => [a.agent, a.model, a.system])).toEqual(Array.from({ length: 2 }, () => ["care", MODELS[CARE_MODEL]?.id, caring("").system]));
    expect(await kept()).toEqual([]);
  });
  it("anywhere else the field does nothing: not at the live site, and not with another value", async () => {
    for (const more of [{}, { ASK_CARE_TRY: "off" }, { ASK_CARE_TRY: "" }]) {
      const { env: e } = on({}, more);
      expect((await read(await post({ ...PLAN, care: true, wish: `sad songs ${JSON.stringify(more)}` }, e))).is).toEqual(["working", "plan", "end"]);
      expect((await read(await post({ ...PLAN, care: true, wish: "I want to kill myself" }, e))).is).toEqual(["care", "end"]);
    }
    const { env: e } = on({}, { ASK_CARE_TRY: "on" });
    for (const care of ["qwen-b", "true", "", 1]) expect((await read(await post({ ...PLAN, care, wish: `songs ${care} x` }, e))).is).toEqual(["working", "plan", "end"]);
  });
});

it("reads yes and no, and nothing else", () => {
  expect([{ help: true }, { help: "Yes" }, { help: "true" }].map(helpIn)).toEqual([true, true, true]);
  expect([{ help: false }, { help: "no" }].map(helpIn)).toEqual([false, false]);
  expect([null, "", "yes", {}, { help: null }, { help: 1 }, { help: "maybe" }, []].map(helpIn)).toEqual(Array(8).fill(null));
});
