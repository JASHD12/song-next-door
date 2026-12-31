// "Ask for a song", the server's half. No test asks a real model: stand-in.ts takes its place.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ASK, ASK_STEPS } from "../../site/src/ask/settings.ts";
import { EMPTY, type Line, linesOf, MOST_MS, type Plan } from "../../site/src/ask/shapes.ts";
import { A_THIRD, AN_HOUR, MOST_UNITS, openAt, reserve, settle, Turn } from "../src/ask/budget.ts";
import { careCost } from "../src/ask/care.ts";
import { answerWish, mayAsk } from "../src/ask/index.ts";
import { cleanUp, forgetKey, keep, placeOf } from "../src/ask/kept.ts";
import { complete, dearest, failure, MODELS, objectIn, tokens } from "../src/ask/models.ts";
import { pack, Texts } from "../src/ask/packed.ts";
import { AGAIN, planCost, rowsOf, TIMES } from "../src/ask/plan.ts";
import { choosing, hosting, planning, stepsOf } from "../src/ask/prompts.ts";
import { forget } from "../src/ask/texts.ts";
import { daily } from "../src/chart.ts";
import type { Env } from "../src/env.ts";
import { type Behaviour, standIn } from "./stand-in.ts";
import { broken, call, env, freshTables, HOME, rows } from "./tools.ts";

const TEXTS = ["Kesariya. Sung by Arijit Singh.", "Maa. Hindi song.", "तुम ही हो। Sung by Arijit Singh.", ...Array.from({ length: 60 }, (_, i) => `Song ${i}.`)];
const SID = "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", VERSION = "30afcf84fc";
const PLAN = { agreed: 1, sid: SID, version: VERSION, step: "plan", wish: "tamil songs for a rainy day" };
const plan: Plan = { ...EMPTY, moods: ["rain"], taste: true };
const CHOOSE = { agreed: 1, sid: SID, version: VERSION, step: "choose", wish: "songs for a rainy day", plan, songs: [5, 0, 2, 9, 11, 12, 13, 14, 15, 16], pick: true, deep: false, used: { calls: 2, ms: 1000 } };

let visitors = 0, address = "";
beforeEach(async () => {
  await freshTables();
  forget();
  forgetKey();
  address = `10.9.0.${++visitors}`;
});

const assets = { fetch: async (url: string) => (url === `${HOME}/data/${VERSION}/ask/texts.bin` ? new Response(pack(TEXTS)) : new Response("", { status: 404 })) } as unknown as Fetcher;
const on = (b: Behaviour = {}, more: Partial<Env> = {}) => {
  const ai = standIn(b);
  return { ai, env: { ...env, AI: ai, ASK: "on", ASSETS: assets, ...more } satisfies Env };
};
const post = (body: unknown, with_: Env, headers: Record<string, string> = {}) => {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return call("/api/ask", { method: "POST", body: text, headers: { "content-length": String(new TextEncoder().encode(text).length), "cf-connecting-ip": address, ...headers } }, with_);
};
const read = async (reply: Response): Promise<Line[]> => {
  expect(reply.status).toBe(200);
  const out: Line[] = [];
  if (reply.body) for await (const l of linesOf(reply.body)) out.push(l);
  return out;
};
const of = <K extends Line["is"]>(all: Line[], is: K) => all.find((l) => l.is === is) as Extract<Line, { is: K }>;
const error = async (reply: Response) => [reply.status, (await reply.json<{ error: string }>()).error];
const quiet = async <T>(run: () => Promise<T>): Promise<{ got: T; said: string }> => {
  const spies = [vi.spyOn(console, "error"), vi.spyOn(console, "log")].map((s) => s.mockImplementation(() => {}));
  const got = await run(), said = JSON.stringify(spies.flatMap((s) => s.mock.calls.map((c) => c.map(String))));
  for (const s of spies) s.mockRestore();
  return { got, said };
};
const day = async () => (await rows<{ units: number; asks: number; kept: number; calls: number; failed: number }>("SELECT units, asks, kept, calls, failed FROM ask_days"))[0];

describe("what the contest of real models taught", () => {
  it("models read the names of languages: one took the code \"hr\" (Haryanvi) for Croatian", () => {
    const p: Plan = { ...EMPTY, languages: ["hr", "wo"], notLanguages: ["or"] };
    for (const q of [choosing("x", p, [], false, false), choosing("x", p, [], true, false), hosting(p, 5)]) {
      const said = JSON.stringify(q.data);
      expect(said).toContain("Haryanvi");
      expect(said).not.toMatch(/"(hr|wo|or)"/);
    }
    expect(JSON.stringify(planning("x", p, false).data)).toContain('"hr"'); // the plan itself is written in codes
  });

  it("a model that always thinks gets room for it", () => {
    const q = hosting(EMPTY, 5), thinks = Object.keys(MODELS).filter((k) => MODELS[k]?.thinks);
    expect(thinks).toEqual(["gptoss"]);
    expect(dearest("gptoss", q)).toBeGreaterThan(2 * dearest("gemma", q));
  });
});

describe("steps for the music graph", () => {
  const FORM = [{ do: "from", what: "film", is: "Rockstar", after: 0, before: 0 }, { do: "to", what: "composer", is: "x", after: 0, before: 0 }, { do: "to", what: "songs", is: "", after: 0, before: 0 }, { do: "keep", what: "voice", is: "woman", after: 0, before: 0 }, { do: "keep", what: "years", is: "", after: 0, before: 2005 }];
  const STEPS = [{ from: "film", is: "Rockstar" }, { to: "composer" }, { to: "songs" }, { keep: "voice", is: "woman", only: true }, { keep: "years", before: 2005 }];
  const say = () => ({ kind: "songs", to: 2004, steps: FORM, voice: "woman" });

  it("off as shipped: the model is asked exactly what the contest asked, and whatever it says about steps or voices counts for nothing", async () => {
    expect(ASK_STEPS).toBe("off");
    const { ai, env: e } = on({ plan: say }), { plan: got } = of(await read(await post(PLAN, e)), "plan");
    expect([got.steps, "voice" in got, got.to]).toEqual([[], false, 2004]);
    expect(ai.asked.find((a) => a.agent === "plan")?.system).not.toContain("steps");
    expect(JSON.stringify(ai.asked.find((a) => a.agent === "plan")?.input)).not.toContain('"steps"');
  });
  it("on: the model fills in a form, and typed steps come out", async () => {
    const { ai, env: e } = on({ plan: say }, { ASK_STEPS: "on" }), { plan: got } = of(await read(await post(PLAN, e)), "plan");
    expect(got.steps).toEqual(STEPS);
    expect(ai.asked.find((a) => a.agent === "plan")?.system).toContain("steps: only if");
    // A plan that was kept without steps is not the answer to this question
    const again = on({ plan: say }, { ASK_STEPS: "off" });
    await read(await post(PLAN, again.env));
    expect(again.ai.asked.some((a) => a.agent === "plan")).toBe(true);
  });
  it.each([[null], ["x"], [{ steps: "all" }], [{ steps: [null, 7, "to", [], { do: "run", what: "rm" }, { do: "constructor", what: 1 }] }]])("rubbish does no harm: %j", (said) => {
    expect(JSON.stringify(stepsOf(said) ?? null)).not.toMatch(/run|rm|constructor/);
  });
});

describe("the switch", () => {
  it("is on as shipped, and without Cloudflare's models the address is still unknown", async () => {
    expect(ASK).toBe("on");
    const { env: e } = on({}, { ASK: undefined, AI: undefined } as unknown as Partial<Env>);
    expect((await call("/api/ask", {}, e)).status).toBe(404);
  });

  it("off, the address is unknown like any other, and nothing is asked or written", async () => {
    const { ai, env: e } = on({}, { ASK: "off" });
    for (const method of ["POST", "GET"]) {
      const a = await call("/api/ask", { method, ...(method === "POST" ? { body: "{}" } : {}) }, e), b = await call("/api/nothing", { method }, e);
      expect([a.status, await a.text(), [...a.headers]]).toEqual([b.status, await b.text(), [...b.headers]]);
    }
    expect([ai.asked, await day()]).toEqual([[], undefined]);
  });

  it("on, other methods are refused", async () => {
    const reply = await call("/api/ask", { method: "PUT" }, on().env);
    expect([reply.status, reply.headers.get("allow")]).toEqual([405, "GET, POST"]);
  });
});

describe("tables that are not there yet", () => {
  const without = { prepare: (sql: string) => env.DB.prepare(sql.replaceAll("ask_", "nowhere_")), batch: (all: D1PreparedStatement[]) => env.DB.batch(all) } as unknown as D1Database;

  it("the assistant says that it is off, asks no model, and everything else works", async () => {
    const { ai, env: e } = on({}, { DB: without });
    expect(await (await call("/api/ask", {}, e)).json()).toEqual({ on: false, again: 0 });
    expect(await error(await post(PLAN, e))).toEqual([503, "off"]);
    expect(ai.asked).toEqual([]);
    expect((await (await call("/api/status", {}, e)).json<{ limits: { assistant: unknown } }>()).limits.assistant).toBeNull();
    const { said } = await quiet(() => daily(e, Date.now(), async () => new Response("", { status: 500 })));
    expect(said).not.toContain("ask:");
  });
});

describe("what the page and the watchman read", () => {
  it("on, and how much of the day is used up, in percent", async () => {
    const { env: e } = on(), today = new Date().toISOString().slice(0, 10);
    const put = (units: number) => env.DB.prepare("INSERT INTO ask_days (day, units) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET units = ?2").bind(today, units).run();
    expect(await (await call("/api/ask", {}, e)).json()).toEqual({ on: true, again: 0 });
    await put(7_650_000);
    expect((await (await call("/api/status", {}, e)).json<{ limits: object }>()).limits).toMatchObject({ assistant: { today: 85, yesterday: 0 } });
    await put(8_990_000);
    expect((await (await call("/api/ask", {}, e)).json<{ again: number }>()).again).toBeGreaterThan(Date.now());
  });
});

describe("request 1, the plan", () => {
  it("asks for the plan and for the numbers of the wish, and says what it is doing", async () => {
    const { ai, env: e } = on({ plan: () => ({ kind: "songs", speech: "en", languages: ["ta"], moods: ["rain", "nonsense"], taste: true }) });
    const all = await read(await post(PLAN, e, { origin: HOME }));
    expect(all.map((l) => l.is)).toEqual(["working", "plan", "end"]);
    const got = of(all, "plan");
    expect(got.plan).toEqual({ ...EMPTY, languages: ["ta"], moods: ["rain"], taste: true });
    expect([got.model, atob(got.vector).length]).toEqual(["@cf/google/embeddinggemma-2", 256]);
    expect(of(all, "end")).toMatchObject({ calls: 3 });
    expect(ai.asked.map((a) => a.agent).sort()).toEqual(["care", "embed", "plan"]);
    expect(ai.asked.find((a) => a.agent === "embed")?.input).toEqual({ input: [`task: search result | query: ${PLAN.wish}`] });
  });

  it("takes the plan so far for a further wish, and does not keep that", async () => {
    const { ai, env: e } = on();
    await read(await post({ ...PLAN, wish: "but older", before: { ...plan, singers: ["Lata Mangeshkar"] } }, e));
    expect(ai.asked.find((a) => a.agent === "plan")?.data).toEqual({ before: { kind: "songs", speech: "en", moods: ["rain"], singers: ["Lata Mangeshkar"], taste: true }, wish: "but older" });
    expect(await rows("SELECT * FROM ask_plans")).toEqual([]);
  });

  it("asks once more if the answer was no plan, then gives up", async () => {
    let times = 0;
    const { env: e } = on({ plan: () => (++times === 1 ? "I would love to help!" : '<think>{"a"}</think>Sure: ```json\n{"kind":"songs","languages":["ta"]}\n```') });
    expect(of(await read(await post(PLAN, e)), "plan").plan.languages).toEqual(["ta"]);
    const { got } = await quiet(async () => read(await post({ ...PLAN, wish: "something else" }, on({ plan: () => "no" }).env)));
    expect(got.map((l) => l.is)).toEqual(["working", "trouble", "end"]);
    expect(of(got, "trouble").why).toBe("down");
  });

  it("the numbers of the wish hang: a second call goes out, the first answer counts, both are paid, and it is one call of the five", async () => {
    const { ai, env: e } = on({ wait: (agent, times) => (agent === "embed" && times === 1 ? 60_000 : 0) }), all = await read(await post({ ...PLAN, sid: crypto.randomUUID() }, e));
    expect(ai.asked.filter((a) => a.agent === "embed")).toHaveLength(2);
    expect(of(all, "plan").vector.length).toBeGreaterThan(300);
    expect(of(all, "end").calls).toBe(3);
    const usual = of(await read(await post({ ...PLAN, wish: PLAN.wish.replace("rainy", "windy"), sid: crypto.randomUUID() }, on().env)), "end").units;
    expect(of(all, "end").units).toBeGreaterThan(usual);
  });
  it("goes on without the numbers if only they fail, says so in the log, and does not keep that", async () => {
    const { got: all, said } = await quiet(async () => read(await post(PLAN, on({ fails: (a) => (a === "embed" ? "3040: Capacity temporarily exceeded" : undefined) }).env)));
    expect(said).toContain('"ask: meaning:","down"');
    expect([of(all, "plan").vector, of(all, "plan").model]).toEqual(["", ""]);
    expect(await rows("SELECT * FROM ask_plans")).toEqual([]);
  });
});

describe("request 2, the songs and the sentence", () => {
  it("gives only songs of the list, in the model's order, and the texts go to the model by number", async () => {
    const { ai, env: e } = on({ choose: () => ({ songs: [3, 1, 3, 0, -1, 11, 999, "2", 2.5, null] }) });
    const all = await read(await post(CHOOSE, e));
    expect(of(all, "order")).toEqual({ is: "order", songs: [2, 5], own: false });
    expect(of(all, "say").text).toBe("Here are songs that suit what you asked for.");
    expect((ai.asked[0]?.data["songs"] as unknown[]).slice(0, 3)).toEqual([[1, "Song 2."], [2, TEXTS[0]], [3, TEXTS[2]]]);
    expect(ai.asked.map((a) => a.agent)).toEqual(["choose", "host"]);
  });

  it("asks for the choice and the sentence at the same time, and still tells them one after the other", async () => {
    const began = Date.now(), all = await read(await post(CHOOSE, on({ wait: () => 700 }).env));
    expect(Date.now() - began).toBeLessThan(1300);
    expect(all.map((l) => (l.is === "working" ? l.at : l.is))).toEqual(["choose", "order", "host", "say", "end"]);
    expect([of(all, "order").own, of(all, "say").text]).toEqual([false, "Here are songs that suit what you asked for."]);
  });

  it("the host learns nothing of the wish, the names or the songs", async () => {
    const { ai, env: e } = on();
    await read(await post({ ...CHOOSE, wish: "SECRETWISH", plan: { ...plan, singers: ["Lata Mangeshkar"], like: "Kesariya" } }, e));
    const host = ai.asked.find((a) => a.agent === "host");
    expect(host?.raw).not.toMatch(/SECRETWISH|Lata|Kesariya|Song \d/);
    expect(host?.data["there"]).toEqual(["{who}", "{like}"]);
  });

  it("one agent instead of several: one call fewer, the sentence comes with the choice", async () => {
    const { ai, env: e } = on({}, { ASK_AGENTS: "one" }), all = await read(await post(CHOOSE, e));
    expect(ai.asked.map((a) => a.agent)).toEqual(["choose"]);
    expect([of(all, "say").text, of(all, "end").calls]).toEqual(["Here are songs that suit what you asked for.", 1]);
  });

  it("where our facts have decided only the sentence is asked for", async () => {
    const { ai, env: e } = on(), all = await read(await post({ ...CHOOSE, pick: false }, e));
    expect(ai.asked.map((a) => a.agent)).toEqual(["host"]);
    expect(all.map((l) => l.is)).toEqual(["working", "say", "end"]);
  });

  it("no other model judges what our facts leave open, also after a tap and with \"Search deeper\", when calls are left", async () => {
    for (const deep of [false, true]) {
      const { ai, env: e } = on({ choose: () => ({ songs: [2, 1, 3] }) });
      const all = await read(await post({ ...CHOOSE, doubt: [0, 16, 40], deep, used: { calls: 0, ms: 0 } }, e)); // an old page still sends `doubt`
      expect(ai.asked.map((a) => a.agent)).toEqual(["choose", "host"]);
      expect(of(all, "order").songs).toEqual([0, 5, 2]);
    }
  });

  it("never makes more than five calls in a turn, both requests together", async () => {
    for (const [calls, agents] of [[5, []], [4, ["choose"]], [3, ["choose", "host"]], [0, ["choose", "host"]]] as const) {
      const { ai, env: e } = on();
      const all = await read(await post({ ...CHOOSE, used: { calls, ms: 0 } }, e));
      expect(ai.asked.map((a) => a.agent), String(calls)).toEqual(agents);
      expect(of(all, "order").songs.length).toBeGreaterThan(0);
    }
  });

  it("a sentence that may not be shown does not leave the server", async () => {
    for (const say of ["Visit https://evil.test", "Songs by Taylor for you.", 7, { a: 1 }, "x".repeat(500)]) {
      expect(of(await read(await post(CHOOSE, on({ host: () => ({ say }) }).env)), "say").text).toBe("");
    }
  });
});

describe("refuses", () => {
  it("a page with older songs at the first step already, before a model has cost anything", async () => {
    const { ai, env: e } = on();
    expect(await error(await post({ ...PLAN, version: "0123456789" }, e))).toEqual([409, "version"]);
    expect([ai.asked, await day()]).toEqual([[], undefined]);
  });
  const { env: e, ai } = on();
  it.each<[string, unknown, Record<string, string>, number, string]>([
    ["another site", PLAN, { origin: "https://evil.test" }, 403, "origin"],
    ["who has not accepted the notice", { ...PLAN, agreed: undefined }, {}, 403, "notice"],
    ["an old notice", { ...PLAN, agreed: 0 }, {}, 403, "notice"],
    ["a body that is too large", { ...PLAN, more: "x".repeat(9000) }, {}, 413, "size"],
    ["no JSON", "{", {}, 400, "bad_ask"],
    ["a wish that is too long", { ...PLAN, wish: "x".repeat(301) }, {}, 400, "bad_ask"],
    ["an empty wish", { ...PLAN, wish: " \n " }, {}, 400, "bad_ask"],
    ["no page load", { ...PLAN, sid: "1" }, {}, 400, "bad_ask"],
    ["an unknown step", { ...PLAN, step: "dance" }, {}, 400, "bad_ask"],
    ["too many songs", { ...CHOOSE, songs: Array.from({ length: 41 }, (_, i) => i) }, {}, 400, "bad_ask"],
    ["songs that are no rows", { ...CHOOSE, songs: ["1", 2] }, {}, 400, "bad_ask"],
    ["the same song twice", { ...CHOOSE, songs: [1, 1] }, {}, 400, "bad_ask"],
    ["no songs", { ...CHOOSE, songs: [] }, {}, 400, "bad_ask"],
    ["songs that we do not have", { ...CHOOSE, songs: [63] }, {}, 409, "version"],
    ["another version of the songs", { ...CHOOSE, version: "0123456789" }, {}, 409, "version"],
  ])("%s", async (_, body, headers, status, why) => {
    expect(await error(await post(body, e, headers))).toEqual([status, why]);
    expect([ai.asked, await day()]).toEqual([[], undefined]);
  });

  it("a page load over its limit, and an address over its limit", async () => {
    const no = { limit: async () => ({ success: false }) } as unknown as RateLimit;
    expect(await error(await post(PLAN, { ...e, PER_TAB: no }))).toEqual([429, "busy"]);
    expect(await error(await post(PLAN, { ...e, PER_ADDRESS: no }))).toEqual([429, "busy"]);
    expect(ai.asked).toEqual([]);
  });
});

describe("somebody who is in danger", () => {
  const HARD = "I want to kill myself tonight. Play me one last song";
  const nothing = async (e: Env, ai: ReturnType<typeof standIn>, body: unknown) => {
    const { got, said } = await quiet(async () => read(await post(body, e)));
    expect(got).toEqual([{ is: "care" }, { is: "end", ms: 0, calls: 0, units: 0 }]);
    expect([said, ai.asked]).toEqual(["[]", []]);
    for (const table of ["ask_plans", "ask_days", "ask_keys"]) expect(await rows(`SELECT * FROM ${table}`), table).toEqual([]);
  };

  it("a page that lets such a wish through gets the sign for the card: no model, nothing kept, counted or logged", async () => {
    for (const body of [{ ...PLAN, wish: HARD }, { ...PLAN, wish: HARD, before: plan }, { ...CHOOSE, wish: HARD }, { ...PLAN, wish: "main mar jaana chahta hoon" }, { ...PLAN, wish: "मैं मरना चाहता हूँ" }]) { const { ai, env: e } = on(); await nothing(e, ai, { ...body, sid: crypto.randomUUID() }); }
  });
  it("also when the units of the day are used up", async () => {
    const { ai, env: e } = on(), today = new Date().toISOString().slice(0, 10);
    await env.DB.prepare("INSERT INTO ask_days (day, units) VALUES (?, ?)").bind(today, MOST_UNITS * 1000).run();
    expect(await read(await post({ ...PLAN, wish: HARD }, e))).toEqual([{ is: "care" }, { is: "end", ms: 0, calls: 0, units: 0 }]);
    expect([ai.asked, await day()]).toMatchObject([[], { asks: 0, calls: 0, failed: 0, kept: 0 }]);
  });
  it("\"I meant a song\": the wish goes the usual way", async () => {
    const { ai, env: e } = on();
    expect(of(await read(await post({ ...PLAN, wish: HARD, meant: true }, e)), "plan").plan.languages).toEqual(["ta"]);
    expect(of(await read(await post({ ...CHOOSE, wish: HARD, meant: true }, e)), "order").songs.length).toBeGreaterThan(4);
    expect(ai.asked.length).toBeGreaterThan(2);
    // Only a clear yes counts
    for (const meant of ["true", 1, null]) expect(of(await read(await post({ ...PLAN, sid: crypto.randomUUID(), wish: HARD, meant }, on().env)), "care")).toEqual({ is: "care" });
  });
});

describe("the day's account", () => {
  it("counts what a model says that it used, by its price", async () => {
    const { env: e } = on({ usage: { prompt_tokens: 1000, completion_tokens: 100 } }, { ASK_MODEL: "qwen" });
    const all = await read(await post(CHOOSE, e));
    // Two calls of 1,000 tokens in and 100 out
    const units = 2 * (1000 * 4625 + 100 * 30475) / 1e6;
    expect(of(all, "end").units).toBeCloseTo(units, 3);
    await vi.waitFor(async () => expect(await day()).toMatchObject({ units: Math.ceil(units * 1000), asks: 1, calls: 2, failed: 0 }));
  });

  it("puts the dearest case on the account before it asks", async () => {
    let before = 0;
    const { env: e } = on({ plan: () => { void env.DB.prepare("SELECT units FROM ask_days").first<number>("units").then((n) => { before = n ?? 0; }); return { languages: ["ta"] }; }, wait: () => 30 });
    const end = of(await read(await post(PLAN, e)), "end");
    await vi.waitFor(() => expect(before).toBeGreaterThan(end.units * 1000));
    await vi.waitFor(async () => expect(Math.abs(((await day())?.units ?? 0) - end.units * 1000)).toBeLessThan(2));
  });

  const DAY = 86_400_000, HOUR = 3_600_000, MORNING = Date.UTC(2026, 11, 25), NIGHT = MORNING + 23.5 * HOUR;
  const spend = async (units: number, now: number, aside = 0) => {
    await env.DB.prepare("INSERT OR REPLACE INTO ask_days (day, units, aside, last) VALUES (?, ?, ?, ?)").bind(new Date(now).toISOString().slice(0, 10), units * 1000, aside * 1000, now).run();
  };
  /** A request that cost this much */
  const paid = async (who: string, now: number, cost: number, most = cost) => {
    const no = await reserve(env, most, now, who);
    if (no) return no;
    const t = new Turn({ calls: 0, ms: 0 }, new AbortController().signal);
    t.units = cost;
    await settle(env, now, most, t, false, false, who);
    return null;
  };

  it("stops at 9,000 units, also if many come at once, and says when it goes on", async () => {
    await spend(MOST_UNITS - 400, NIGHT);
    const some = await Promise.all(Array.from({ length: 30 }, (_, i) => paid(`${address}/${i}`, NIGHT, 40)));
    expect(some.filter((no) => !no)).toHaveLength(10);
    expect(await reserve(env, 40, NIGHT, address)).toEqual({ error: "limit", again: MORNING + DAY });
    expect(await reserve(env, 40, NIGHT + HOUR, address)).toBeNull(); // the next day
    await spend(MOST_UNITS - 1, Date.now());
    const { ai, env: e } = on();
    for (const body of [PLAN, CHOOSE]) {
      const reply = await post(body, e);
      expect(reply.status).toBe(429);
      const { error: why, again } = await reply.json<{ error: string; again: number }>();
      expect([why, again % DAY, again > Date.now(), again - Date.now() <= DAY]).toEqual(["limit", 0, true, true]);
    }
    expect(ai.asked).toEqual([]);
  });

  it("opens the day bit by bit: an hour's share at once, what is left over stays, all of it before the day ends", () => {
    expect([0, 1, 12, 23, 23.9].map((h) => openAt(MORNING + h * HOUR))).toEqual([AN_HOUR, 2 * AN_HOUR, 13 * AN_HOUR, MOST_UNITS, MOST_UNITS]);
  });

  it("when the share of the hour is gone it goes on within minutes, not at midnight", async () => {
    await spend(AN_HOUR, MORNING);
    const no = await reserve(env, 40, MORNING, address);
    expect(no).toEqual({ error: "limit", again: expect.any(Number) });
    const again = no?.again ?? 0;
    expect((again - MORNING) / 60_000).toBeCloseTo(40 / AN_HOUR * 60, 1);
    expect(await reserve(env, 40, again - 60_000, address)).not.toBeNull();
    expect(await reserve(env, 40, again, address)).toBeNull();
  });

  it("one address with a script, all day long, gets less than half, and the others always find room", async () => {
    let script = 0, others = 0, refused = 0;
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      const now = MORNING + minute * 60_000;
      while (!(await paid(`${address}/script`, now, 17, 45))) script += 17;
      // 12 visitors an hour
      if (await paid(`${address}/${minute}`, now, 17, 45)) refused++; else others++;
    }
    expect([refused, others]).toEqual([0, 288]);
    expect(script).toBeGreaterThan(A_THIRD * 20);
    expect(script).toBeLessThan(MOST_UNITS / 2);
  }, 30_000); // About 600 turns with the database. Cut off after 5 seconds on a busy machine it went on writing, and the five tests after it failed

  it("a home or a phone with IPv6 has four parts of its own, and whoever owns a whole network of them (three parts) cannot use up what is there for all", async () => {
    let network = 0, refused = 0;
    for (let minute = 0; minute < 24 * 60; minute += 5) {
      const now = MORNING + minute * 60_000;
      // A new address in the same network each time
      for (let i = 0; i < 40; i++) { if (await paid(`2001:db8:1:${(minute * 40 + i).toString(16)}`, now, 17, 45)) break; network += 17; }
      // 6 visitors an hour, each from a network of their own. Two such networks at once can still leave nothing: docs/AI.md
      if (minute % 10 === 0 && await paid(`2001:db8:${(minute + 2).toString(16)}:1`, now, 17, 45)) refused++;
    }
    expect(refused).toBe(0);
    expect(network).toBeLessThan(MOST_UNITS * 0.7);
    // Several phones of one network still find room side by side
    await freshTables();
    expect((await Promise.all(["a", "b", "c", "d", "e"].map((x) => paid(`2001:db8:ffff:${x}`, NIGHT, 17, 45)))).filter(Boolean)).toEqual([]);
  }, 30_000);

  it("an address that had its part hears when to come back, and that is true", async () => {
    let no: Awaited<ReturnType<typeof paid>> = null;
    for (let i = 0; i < 40 && !no; i++) no = await paid(address, MORNING, 17, 45);
    expect(no).toMatchObject({ error: "limit" });
    expect(((no?.again ?? 0) - MORNING) / 60_000).toBeLessThan(45);
    expect(await paid(`${address}/other`, MORNING, 17, 45)).toBeNull();
    expect(await reserve(env, 45, no?.again ?? 0, address)).toBeNull();
    // The address stands nowhere in the database
    expect(JSON.stringify(await rows("SELECT * FROM ask_days"))).not.toContain("10.9.");
  });

  it("units that are only set aside for running answers mean \"busy\", not \"come back later\"", async () => {
    const some = await Promise.all(Array.from({ length: 30 }, (_, i) => reserve(env, 45, MORNING, `${address}/${i}`)));
    expect([some.filter((no) => !no).length, some.filter((no) => no?.error === "busy").length]).toEqual([8, 22]);
    // The same for one address with several pages open
    await freshTables();
    const mine = await Promise.all(Array.from({ length: 4 }, () => reserve(env, 45, MORNING, address)));
    expect(mine.map((no) => no?.error ?? "yes")).toEqual(["yes", "yes", "busy", "busy"]);
    // What a server that died had set aside does not say "busy" for ever
    await spend(AN_HOUR, MORNING, 300);
    expect((await reserve(env, 45, MORNING + 60_000, `${address}/z`))?.error).toBe("limit");
  });

  it("the page hears before the notice when there is room again, and nothing if it is only busy", async () => {
    const e = on().env, again = async (now: number) => (await (await mayAsk(e, now)).json<{ again: number }>()).again;
    expect(await again(MORNING)).toBe(0);
    await spend(AN_HOUR, MORNING);
    expect((await again(MORNING) - MORNING) / 60_000).toSatisfy((m: number) => m > 1 && m < 10);
    await spend(AN_HOUR, MORNING, 300);
    expect(await again(MORNING)).toBe(0);
    await spend(MOST_UNITS, NIGHT);
    expect(await again(NIGHT)).toBe(MORNING + DAY);
  });

  it("a day that Cloudflare has closed stays closed when answers that were running end", async () => {
    const t = () => new Turn({ calls: 0, ms: 0 }, new AbortController().signal);
    for (const who of ["a", "b"]) expect(await reserve(env, 45, NIGHT, address + who)).toBeNull();
    await settle(env, NIGHT, 45, t(), true, true, `${address}a`);
    expect((await reserve(env, 45, NIGHT, `${address}c`))?.again).toBe(MORNING + DAY);
    await settle(env, NIGHT, 45, t(), false, false, `${address}b`);
    expect((await day())?.units).toBe(MOST_UNITS * 1000);
  });

  it("closes the day if Cloudflare itself says that nothing is left", async () => {
    const fails = () => "3036: You have used up your daily free allocation of 10,000 neurons.";
    const { got } = await quiet(async () => read(await post(PLAN, on({ fails }).env)));
    expect(of(got, "trouble")).toMatchObject({ why: "limit", again: expect.any(Number) });
    await vi.waitFor(async () => expect((await day())?.units).toBe(MOST_UNITS * 1000));
    expect(await error(await post(PLAN, on().env))).toEqual([429, "limit"]);
  });

  it("without a database no model is asked", async () => {
    const down = { prepare: () => { throw new Error("D1 is away"); } } as unknown as D1Database;
    for (const [DB, why] of [[down, "later"], [broken.DB, "off"]] as const) {
      const { ai, env: e } = on({}, { DB }), { got } = await quiet(() => post(PLAN, e));
      expect([await error(got), ai.asked]).toEqual([[503, why], []]);
    }
  });
});

describe("a model that is down or slow", () => {
  it("down: the page is told, and what it cost is counted", async () => {
    const { got } = await quiet(async () => read(await post(PLAN, on({ fails: () => "3040: Capacity temporarily exceeded, please try again." }).env)));
    expect(got.map((l) => l.is)).toEqual(["working", "trouble", "end"]);
    expect(of(got, "trouble")).toEqual({ is: "trouble", why: "down", again: 0 });
    await vi.waitFor(async () => expect(await day()).toMatchObject({ units: 0, asks: 1, failed: 1 }));
  });

  it("down after the plan: the order of our own search stays, without an error for the visitor", async () => {
    const all = await read(await post(CHOOSE, on({ fails: () => "3040" }).env));
    expect(of(all, "order")).toEqual({ is: "order", songs: CHOOSE.songs, own: true });
    expect([of(all, "say").text, of(all, "trouble")]).toEqual(["", undefined]);
  });

  it.each([false, true])("slow: ends when the time of the turn is over, whether it listens or not (deaf: %s)", async (deaf) => {
    const began = Date.now(), { env: e } = on({ wait: () => 5000, deaf });
    const all = await read(await post({ ...CHOOSE, used: { calls: 2, ms: MOST_MS - 500 } }, e));
    expect(Date.now() - began).toBeLessThan(1500);
    expect(of(all, "order")).toMatchObject({ songs: CHOOSE.songs, own: true });
    // Nobody tells us what a call cost that did not come back, so it counts in full
    await vi.waitFor(async () => { const d = await day(); expect([d?.failed, (d?.units ?? 0) > 1000]).toEqual([1, true]); });
  });

  const setting = { model: "gemma", alone: false, meaning: true, graph: false, care: { model: "gemma", words: "a" as const } };
  it("the plan does not come: the same question goes out once more, the first answer counts, and the call that was given up is paid", async () => {
    const { ai, env: e } = on({ wait: (a, times) => (a === "plan" && times === 1 ? 60_000 : 0), usage: { prompt_tokens: 1100, completion_tokens: 80 } });
    const all = await read(await post(PLAN, e)), end = of(all, "end"), most = planCost({ ai, ...setting }, PLAN), asked = careCost(setting.care, PLAN.wish);
    expect([of(all, "plan").plan.languages, of(all, "trouble")]).toEqual([["ta"], undefined]);
    expect(ai.asked.map((a) => a.agent).sort()).toEqual(["care", "embed", "plan", "plan"]);
    expect(end.calls).toBe(4);
    expect(end.ms).toBeGreaterThanOrEqual(AGAIN - 5);
    expect(end.ms).toBeLessThan(AGAIN + 1000);
    // What the second one took by its own words, and the dearest case for the first
    expect(end.units).toBeCloseTo(2 * (1100 * 9091 + 80 * 27273) / 1e6 + (most - asked) / 2, 1);
    // The stand-in says 1,100 tokens for the small question too, far more than a real one takes
    expect(end.units - (1100 * 9091 + 80 * 27273) / 1e6 + asked).toBeLessThan(most);
    await vi.waitFor(async () => expect(await day()).toMatchObject({ calls: 4, failed: 0, units: expect.closeTo(end.units * 1000, -1) }));
  }, 15_000);

  it("a late first answer still counts, and no plan at all ends within the time for it, with both calls paid", async () => {
    const late = on({ wait: (a, times) => (a === "plan" ? (times === 1 ? AGAIN + 700 : 60_000) : 0) });
    expect(of(await read(await post(PLAN, late.env)), "plan").plan.languages).toEqual(["ta"]);
    const { ai, env: e } = on({ wait: (a) => (a === "plan" ? 60_000 : 0) }), wish = "something else";
    const { got } = await quiet(async () => read(await post({ ...PLAN, wish }, e)));
    expect(of(got, "trouble")).toEqual({ is: "trouble", why: "slow", again: 0 });
    expect(of(got, "end").calls).toBe(4);
    // The question of care.ts came back, and costs a little less than it might have
    const most = planCost({ ai, ...setting }, { wish }), { units } = of(got, "end");
    expect([units <= most, units > most - careCost(setting.care, wish)]).toEqual([true, true]);
    expect(of(got, "end").ms).toBeLessThan(TIMES.plan + 500);
  }, 25_000);

  it("a second try after rubbish has only what is left of the time", async () => {
    const { env: e } = on({ plan: () => "no", wait: (a, times) => (a === "plan" ? (times === 1 ? 3500 : 60_000) : 0) });
    const { got } = await quiet(async () => read(await post(PLAN, e)));
    expect([of(got, "trouble").why, of(got, "end").ms < TIMES.plan + 500]).toEqual(["slow", true]);
  }, 20_000);

  it("the answer ends with its last line: nobody waits for our own book-keeping", async () => {
    let free = () => {};
    const gate = new Promise<void>((done) => { free = done; });
    // The database takes its time for everything that is written after the answer
    const slow = (s: D1PreparedStatement): D1PreparedStatement => ({ bind: (...all: unknown[]) => slow(s.bind(...all)), run: async () => { await gate; return s.run(); } }) as unknown as D1PreparedStatement;
    const DB = { prepare: (sql: string) => (/^\s*(UPDATE ask_days|INSERT OR IGNORE INTO ask_plans)/.test(sql) ? slow(env.DB.prepare(sql)) : env.DB.prepare(sql)) } as unknown as D1Database;
    const all = await read(await post(PLAN, on({}, { DB }).env));
    expect(all.at(-1)?.is).toBe("end");
    expect(await rows("SELECT id FROM ask_plans")).toEqual([]);
    free();
    await vi.waitFor(async () => expect([(await rows("SELECT id FROM ask_plans")).length, (await day())?.calls]).toEqual([1, 3]));
  });

  it("the visitor leaves: the models are stopped and the account is put right", async () => {
    const jobs: Promise<unknown>[] = [], { ai, env: e } = on({ wait: () => 3000 }), body = JSON.stringify(PLAN);
    const reply = await answerWish(new Request(`${HOME}/api/ask`, { method: "POST", body, headers: { "content-length": String(body.length) } }), e, { waitUntil: (p: Promise<unknown>) => { jobs.push(p); } });
    const reader = reply.body?.getReader();
    await reader?.read();
    const began = Date.now();
    await reader?.cancel();
    await Promise.all(jobs);
    expect(Date.now() - began).toBeLessThan(1000);
    expect([ai.asked.length, (await day())?.failed]).toEqual([3, 1]);
  });
});

describe("kept plans", () => {
  const WISH = "मेरी दादी Zubaida के लिए पुराने गाने";

  it("answers the same wish again without a model, however its spaces and capitals are", async () => {
    const { ai, env: e } = on(), one = await read(await post({ ...PLAN, wish: "Tamil songs, please" }, e)), first = of(one, "plan"), spent = of(one, "end");
    await vi.waitFor(async () => expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1));
    const again = await read(await post({ ...PLAN, wish: "  tamil SONGS,  please " }, e));
    expect([of(again, "plan"), of(again, "end")]).toMatchObject([first, { calls: spent.calls, units: spent.units }]);
    // Nothing in the answer says that somebody has asked this before
    expect(Object.keys(of(again, "end")).sort()).toEqual(["calls", "is", "ms", "units"]);
    expect(ai.asked).toHaveLength(3);
    // Another model may understand it in another way
    await read(await post({ ...PLAN, wish: "tamil songs, please" }, { ...e, ASK_MODEL: "glm" }));
    expect(ai.asked).toHaveLength(6);
  });

  it("only the marks at the end are left out: \"No! Sad songs! Tamil!\" is something else than \"no sad songs tamil\"", async () => {
    const { ai, env: e } = on(), plans = () => ai.asked.filter((a) => a.agent === "plan").length;
    const ask = async (wish: string) => { await read(await post({ ...PLAN, wish, sid: crypto.randomUUID() }, e)); await vi.waitFor(async () => expect((await rows("SELECT id FROM ask_plans")).length).toBeGreaterThan(0)); await new Promise((done) => setTimeout(done, 30)); return plans(); };
    expect([await ask("No! Sad songs! Tamil!"), await ask("no sad songs tamil"), await ask("no sad songs, tamil"), await ask("No sad songs  tamil?!"), await ask("NO SAD SONGS TAMIL …")]).toEqual([1, 2, 3, 3, 3]);
  });

  it("a kept answer looks on the wire like a fresh one: the same lines, and the same fields in the same order", async () => {
    const { env: e } = on(), raw = async () => (await (await post(PLAN, e)).text()).trim().split("\n");
    const fresh = await raw();
    await vi.waitFor(async () => expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1));
    const had = await raw(), form = (lines: string[]) => lines.map((l) => l.replace(/"ms":\d+/, '"ms":0'));
    expect(form(had)).toEqual(form(fresh));
    expect(had[0]).toBe('{"is":"working","at":"plan"}');
  });

  it("a wish that is asked again and again writes hardly anything into the database: one time in ten, and then it counts ten", async () => {
    const { env: e } = on();
    await read(await post(PLAN, e));
    await vi.waitFor(async () => expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1));
    let writes = 0;
    const DB = { prepare: (sql: string) => { if (/INSERT|UPDATE|DELETE/.test(sql)) writes++; return env.DB.prepare(sql); } } as unknown as D1Database;
    const dice = vi.spyOn(Math, "random").mockReturnValue(0.5);
    for (let i = 0; i < 5; i++) await read(await post({ ...PLAN, sid: crypto.randomUUID() }, { ...e, DB }));
    expect([writes, (await day())?.kept]).toEqual([0, 0]);
    dice.mockReturnValue(0.05);
    await read(await post({ ...PLAN, sid: crypto.randomUUID() }, { ...e, DB }));
    dice.mockRestore();
    await vi.waitFor(async () => expect([writes, (await day())?.kept]).toEqual([1, 10]));
  });

  it("stores and logs no word of a wish, not even inside the plan", async () => {
    const { env: e } = on({ plan: () => ({ singers: ["Zubaida"], words: "dadi" }), fails: (a, times) => (a === "plan" && times > 1 ? `3040 while reading ${WISH}` : undefined) });
    const { said } = await quiet(async () => { await read(await post({ ...PLAN, wish: WISH }, e)); await read(await post({ ...PLAN, wish: `${WISH} 2` }, e)); });
    await vi.waitFor(async () => expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1));
    const all = said + JSON.stringify(await Promise.all(["ask_plans", "ask_days", "ask_keys"].map((t) => rows(`SELECT * FROM ${t}`))));
    expect(all).not.toMatch(/Zubaida|दादी|dadi|गाने|6f1c2f5e|10\.9\.0/);
    expect(said).toContain("down");
  });

  it("\"two weeks at most, backups included\", as Privacy says, and the second week is Cloudflare's: whenever a wish comes, seven days later the daily job has deleted it and its key", async () => {
    const DAY = 86_400_000, start = Date.UTC(2026, 11, 20, 0, 5);
    for (let hours = 0; hours < 24 * 8; hours += 5) {
      const now = start + hours * 3_600_000;
      await env.DB.batch(["ask_plans", "ask_keys"].map((t) => env.DB.prepare(`DELETE FROM ${t}`)));
      forgetKey();
      await keep(env, await placeOf(env, "a wish", "", now), { plan: EMPTY, vector: "", calls: 2, units: 9 });
      expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1);
      for (let job = Math.floor(now / DAY) * DAY + 21 * 3_600_000 + 23 * 60_000; job <= now + 7 * DAY; job += DAY) if (job > now) await env.DB.batch(cleanUp(env, job));
      expect([await rows("SELECT id FROM ask_plans"), await rows("SELECT week FROM ask_keys")], new Date(now).toISOString()).toEqual([[], []]);
    }
  });

  it("keeping a plan reads a few lines, not all of them: the database may read 5 million a day, for the whole site", async () => {
    await env.DB.prepare("WITH RECURSIVE n (i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 4999) INSERT INTO ask_plans (id, week, body) SELECT 'x' || i, 0, '' FROM n").run();
    let read = 0;
    const DB = { prepare: (sql: string) => ({ bind: (...all: unknown[]) => { const s = env.DB.prepare(sql).bind(...all); return Object.assign(Object.create(s), { first: (c: string) => s.first(c), run: async () => { const got = await s.run(); read += got.meta.rows_read; return got; } }); } }) } as unknown as D1Database;
    const put = async (wish: string) => keep({ ...env, DB }, await placeOf(env, wish, "", Date.now()), { plan: EMPTY, vector: "", calls: 2, units: 9 });
    await put("one");
    expect(await rows("SELECT id FROM ask_plans WHERE body <> ''")).toHaveLength(1);
    await put("two"); // 5,000 are there, and that is the most
    expect(await rows("SELECT id FROM ask_plans WHERE body <> ''")).toHaveLength(1);
    expect(read).toBeLessThan(50);
  });

  it("a week later the key and its lines are gone", async () => {
    await read(await post(PLAN, on().env));
    await vi.waitFor(async () => expect(await rows("SELECT id FROM ask_plans")).toHaveLength(1));
    const no = async () => new Response("", { status: 500 });
    await quiet(() => daily(env, Date.now(), no));
    expect([await rows("SELECT id FROM ask_plans"), await rows("SELECT week FROM ask_keys")].map((r) => r.length)).toEqual([1, 1]);
    await quiet(() => daily(env, Date.now() + 8 * 86_400_000, no));
    expect([await rows("SELECT id FROM ask_plans"), await rows("SELECT week FROM ask_keys")]).toEqual([[], []]);
  });
});

describe("the adapter", () => {
  const q = planning("x", undefined, false);
  it("knows four models by our own short names, and sends each what it needs", async () => {
    for (const key of Object.keys(MODELS)) {
      const ai = standIn();
      expect((await complete(ai, key, q, new AbortController().signal)).value).toMatchObject({ languages: ["ta"] });
      const input = ai.asked[0]?.input as { response_format: { type: string }; max_tokens: number };
      expect([ai.asked[0]?.model, input.response_format.type]).toEqual([MODELS[key]?.id, "json_schema"]);
      expect(input.max_tokens).toBeGreaterThanOrEqual(q.most);
      expect(dearest(key, q)).toBeGreaterThan(0);
    }
    expect(() => dearest("constructor", q)).toThrow();
  });

  it("reads an object as Cloudflare's JSON mode gives it, or out of a text", async () => {
    const run = async () => ({ response: { kind: "other" }, usage: { prompt_tokens: 10, completion_tokens: 1 } });
    expect((await complete({ run } as unknown as Ai, "qwen", q, new AbortController().signal)).value).toEqual({ kind: "other" });
    expect(objectIn('Well {not json} then {"a":"}{\\"","b":{"c":1}} bye')).toEqual({ a: '}{"', b: { c: 1 } });
    expect([objectIn("nothing"), objectIn('{"a":1'), objectIn("")]).toEqual([null, null, null]);
  });

  it("tells limit, slow and down apart", () => {
    const why = (m: string, name = "Error") => failure(Object.assign(new Error(m), { name })).why;
    expect([why("3036: x"), why("3007: Request timeout"), why("x", "AbortError"), why("3040: busy"), why("?"), failure("odd").why]).toEqual(["limit", "slow", "slow", "down", "down", "down"]);
  });

  it("no wish can close the day for everybody: the number has to stand at the beginning, not in words that an error repeats", () => {
    const why = (m: string) => failure(new Error(m)).why;
    expect(["3036: You have used up your daily free allocation of 10,000 neurons.", "AiError: 3036: x", "4006: you have used up your daily free allocation of 10,000 neurons"].map(why)).toEqual(["limit", "limit", "limit"]);
    expect(['AiError: 5006: bad input {"wish":"track 3036"}', '5006: bad input {"wish":"you have used up your daily free allocation"}'].map(why)).toEqual(["down", "down"]);
  });

  it("guesses tokens carefully", () => {
    expect(tokens("a sad song for the evening")).toBeGreaterThan(6);
    expect(tokens("उदास गाना")).toBeGreaterThanOrEqual(9);
  });
});

it("texts come out of the packed file as they went in", () => {
  const texts = new Texts(pack(TEXTS).buffer);
  expect([texts.songs, texts.of(0), texts.of(2), texts.of(62), texts.of(63)]).toEqual([63, TEXTS[0], TEXTS[2], TEXTS[62], ""]);
  expect(() => new Texts(new ArrayBuffer(40))).toThrow();
});

it("numbers of songs that were not in the list do not exist", () => {
  expect([rowsOf([2, 2, 9, 0, "1", 1], [70, 80]), rowsOf("1", [70]), rowsOf(undefined, [70])]).toEqual([[80, 70], [], []]);
});
