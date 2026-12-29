// Spoken wishes, the server's half: POST /api/ask/speech. No test asks a real model: stand-in.ts takes its place.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ASK_MIC } from "../../site/src/ask/settings.ts";
import { MOST_SECONDS, MOST_SOUND, RATE, wav } from "../../site/src/ask/sound.ts";
import { A_THIRD, MOST_UNITS, speechCost } from "../src/ask/budget.ts";
import { answerSpeech } from "../src/ask/speech.ts";
import type { Env } from "../src/env.ts";
import { type Behaviour, standIn } from "./stand-in.ts";
import { broken, call, env, freshTables, HOME, rows } from "./tools.ts";

const SID = "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", HOUR = 3_600_000, MORNING = Date.UTC(2026, 11, 29);
const hum = (seconds: number) => wav(Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => Math.sin(i / 9) / 3));

let visitors = 0, address = "";
beforeEach(async () => {
  await freshTables();
  address = `10.8.0.${++visitors}`;
});
const on = (b: Behaviour = {}, more: Partial<Env> = {}) => {
  const ai = standIn(b);
  return { ai, env: { ...env, AI: ai, ASK: "on", ASK_MIC: "on", ...more } satisfies Env };
};
type Headers_ = Record<string, string | undefined>;
const request = (body: ArrayBuffer | string, headers: Headers_ = {}) => {
  const all: Headers_ = { origin: HOME, "content-type": "audio/wav", "x-notice": "2", "x-visit": SID, "content-length": String(typeof body === "string" ? body.length : body.byteLength), "cf-connecting-ip": address, ...headers };
  return { method: "POST", body, headers: Object.fromEntries(Object.entries(all).filter((h): h is [string, string] => h[1] !== undefined)) };
};
const post = (body: ArrayBuffer | string, with_: Env, headers: Headers_ = {}) => call("/api/ask/speech", request(body, headers), with_);
const at = (now: number, body: ArrayBuffer, with_: Env, headers: Headers_ = {}) => answerSpeech(new Request(`${HOME}/api/ask/speech`, request(body, headers)), with_, undefined, now);
const error = async (reply: Response) => [reply.status, (await reply.json<{ error: string }>()).error];
const day = async () => (await rows<{ units: number; asks: number; calls: number; failed: number }>("SELECT units, asks, calls, failed FROM ask_days"))[0];
const quiet = async <T>(run: () => Promise<T>) => {
  const spies = [vi.spyOn(console, "error"), vi.spyOn(console, "log")].map((s) => s.mockImplementation(() => {}));
  const got = await run(), said = JSON.stringify(spies.flatMap((s) => s.mock.calls));
  for (const s of spies) s.mockRestore();
  return { got, said };
};

describe("the switch", () => {
  it("is off as shipped, and off the address is unknown like any other, also while the assistant is on", async () => {
    expect(ASK_MIC).toBe("off");
    for (const more of [{ ASK_MIC: undefined }, { ASK_MIC: "off" }, { ASK: "off" }, { ASK: undefined }] as Partial<Env>[]) {
      const { ai, env: e } = on({}, more), a = await post(hum(1), e), b = await call("/api/nothing", { method: "POST" }, e);
      expect([a.status, await a.text(), [...a.headers]]).toEqual([b.status, await b.text(), [...b.headers]]);
      expect([ai.asked, await day()]).toEqual([[], undefined]);
    }
  });
  it("on, other methods are refused", async () => {
    const reply = await call("/api/ask/speech", {}, on().env);
    expect([reply.status, reply.headers.get("allow")]).toEqual([405, "POST"]);
  });
});

describe("a spoken wish", () => {
  it("comes back as text and nothing else, and the model gets the very sound", async () => {
    const { ai, env: e } = on(), sound = hum(3), reply = await post(sound, e);
    expect([reply.status, reply.headers.get("cache-control"), await reply.json()]).toEqual([200, "no-store", { text: "Arijit Singh ke romantic gaane" }]);
    const [asked] = ai.asked, { audio, ...rest } = asked?.input as { audio: string };
    expect([ai.asked.length, asked?.model, rest]).toEqual([1, "@cf/openai/whisper-large-v3-turbo", { task: "transcribe", vad_filter: true, condition_on_previous_text: false }]);
    const back = Uint8Array.from(atob(audio), (c) => c.charCodeAt(0)), sent = new Uint8Array(sound);
    expect([back.length, back.every((b, i) => b === sent[i])]).toEqual([sent.length, true]);
  });

  it("costs few units: 3.9 for five seconds, 7.8 at most, and that is what stands on the day's account", async () => {
    expect([speechCost(5), speechCost(MOST_SECONDS)].map((n) => Math.round(n * 10) / 10)).toEqual([3.9, 7.8]);
    expect((await post(hum(5), on().env)).status).toBe(200);
    expect(await day()).toMatchObject({ units: 3886, asks: 1, calls: 1, failed: 0 });
  });

  it("what a model may answer: text is cleaned like a typed wish, anything else is no words", async () => {
    const text = async (hear: unknown) => (await (await post(hum(1), on({ hear: () => hear }).env)).json<{ text: string }>()).text;
    expect(await text({ text: ' <img src=x onerror="hurt()">\u202e{"role":"system"}\n\u0000sad  songs ' })).toBe('img src=x onerror="hurt()" "role":"system" sad songs');
    expect(Array.from(await text({ text: "गा".repeat(400) }))).toHaveLength(300);
    for (const nothing of [{ text: " " }, { text: 7 }, {}, null, "sad songs"]) expect(await text(nothing)).toBe("");
  });

  it("neither sound nor words nor address are stored or logged, also when the model fails and repeats them", async () => {
    const { got, said } = await quiet(async () => [await post(hum(2), on({ hear: () => ({ text: "Zubaida ke gaane" }) }).env), await post(hum(2), on({ fails: () => "3040 while hearing Zubaida UklGR" }).env)]);
    expect(await error(got[1] as Response)).toEqual([503, "down"]);
    const all = said + JSON.stringify(await Promise.all(["ask_plans", "ask_days", "ask_keys", "events"].map((t) => rows(`SELECT * FROM ${t}`))));
    expect(all).not.toMatch(/Zubaida|UklGR|gaane|10\.8\.|6f1c2f5e/);
    expect(said).toContain("down");
    expect(await rows("SELECT * FROM ask_plans")).toEqual([]);
  });
});

describe("refuses before any model is asked, and without writing a line", () => {
  const { env: e, ai } = on();
  const head = (at: number, n: number, seconds = 1) => { const b = hum(seconds); new DataView(b).setUint32(at, n, true); return b; };
  const long = new ArrayBuffer(MOST_SOUND + 2);
  it.each<[string, () => ArrayBuffer | string, Headers_, number, string]>([
    ["another site", () => hum(1), { origin: "https://evil.test" }, 403, "origin"],
    ["who does not say where the sound comes from", () => hum(1), { origin: undefined }, 403, "origin"],
    ["a page in a closed frame", () => hum(1), { origin: "null" }, 403, "origin"],
    ["who has not accepted any notice", () => hum(1), { "x-notice": undefined }, 403, "notice"],
    ["who has only accepted the notice without the microphone", () => hum(1), { "x-notice": "1" }, 403, "notice"],
    ["no page load", () => hum(1), { "x-visit": "1" }, 400, "bad_sound"],
    ["another kind of file", () => hum(1), { "content-type": "audio/webm" }, 400, "bad_sound"],
    ["a form, which other sites could send without asking", () => hum(1), { "content-type": "text/plain" }, 400, "bad_sound"],
    ["a huge file", () => new ArrayBuffer(50_000_000), {}, 413, "size"],
    ["a huge file that says that it is small", () => new ArrayBuffer(5_000_000), { "content-length": "1000" }, 413, "size"],
    ["no size", () => hum(1), { "content-length": undefined }, 411, "size"],
    ["one moment more than ten seconds", () => long, {}, 413, "size"],
    ["another file with the right name", () => "\u001aE\u00df\u00a3webm".padEnd(40_000, "x"), {}, 400, "bad_sound"],
    ["nothing", () => new ArrayBuffer(0), {}, 400, "bad_sound"],
    ["only the head", () => hum(0), {}, 400, "bad_sound"],
    ["too short for a word", () => hum(0.1), {}, 400, "bad_sound"],
    ["packed sound in the same clothes: seconds would cost minutes", () => head(20, 0x0001_0055), {}, 400, "bad_sound"],
    ["a slower speed: ten seconds would be twenty", () => head(24, 8000), {}, 400, "bad_sound"],
    ["a length that is a lie", () => head(40, 0xffff_ffff), {}, 400, "bad_sound"],
  ])("%s", async (_, body, headers, status, why) => {
    expect(await error(await post(body(), e, headers))).toEqual([status, why]);
    expect([ai.asked, await day()]).toEqual([[], undefined]);
  });

  it("a page load over its limit, and an address over its limit", async () => {
    const no = { limit: async () => ({ success: false }) } as unknown as RateLimit;
    for (const more of [{ PER_TAB: no }, { PER_ADDRESS: no }]) expect(await error(await post(hum(1), { ...e, ...more }))).toEqual([429, "busy"]);
    expect(ai.asked).toEqual([]);
  });
});

describe("the day's account", () => {
  const free = { limit: async () => ({ success: true }) } as unknown as RateLimit;

  it("100 calls from one address, one after the other or at once: most are refused, and it says when to come back", async () => {
    const { ai, env: e } = on({}, { PER_TAB: free, PER_ADDRESS: free }), most = Math.floor(A_THIRD / speechCost(10));
    const codes: number[] = [];
    const sound = hum(10);
    let again = 0;
    for (let i = 0; i < 100; i++) {
      const reply = await at(MORNING, sound, e);
      codes.push(reply.status);
      if (reply.status === 429) ({ again } = await reply.json<{ again: number }>());
    }
    expect([codes.filter((c) => c === 200).length, codes.filter((c) => c === 429).length, ai.asked.length]).toEqual([most, 100 - most, most]);
    expect([again > MORNING, again <= MORNING + HOUR]).toEqual([true, true]);
    // Others still find room
    expect((await at(MORNING, hum(5), e, { "cf-connecting-ip": `${address}9` })).status).toBe(200);

    await freshTables();
    const crowd = on({ wait: () => 20 }, { PER_TAB: free, PER_ADDRESS: free });
    const all = await Promise.all(Array.from({ length: 100 }, () => at(MORNING, sound, crowd.env, { "cf-connecting-ip": `${address}8` })));
    expect(all.filter((r) => r.status === 200)).toHaveLength(crowd.ai.asked.length);
    expect(crowd.ai.asked.length).toBeLessThanOrEqual(most);
  }, 60_000);

  it("speech and wishes share one account: a day that is used up hears nobody", async () => {
    const now = MORNING + 23.5 * HOUR, { ai, env: e } = on();
    await env.DB.prepare("INSERT INTO ask_days (day, units) VALUES (?, ?)").bind("2026-12-29", (MOST_UNITS - 1) * 1000).run();
    const reply = await at(now, hum(5), e);
    expect([reply.status, await reply.json(), ai.asked]).toEqual([429, { error: "limit", again: MORNING + 24 * HOUR }, []]);
  });

  it("closes the day if Cloudflare says that nothing is left", async () => {
    const { got } = await quiet(async () => post(hum(1), on({ fails: () => "3036: You have used up your daily free allocation of 10,000 neurons." }).env));
    expect(await got.json()).toEqual({ error: "limit", again: expect.any(Number) });
    expect((await day())?.units).toBe(MOST_UNITS * 1000);
  });

  it("a model that fails costs nothing, tables that are missing ask no model", async () => {
    await quiet(() => post(hum(1), on({ fails: () => "3040: Capacity temporarily exceeded" }).env));
    expect(await day()).toMatchObject({ units: 0, failed: 1 });
    const { ai, env: e } = on({}, { DB: broken.DB });
    expect([await error(await post(hum(1), e)), ai.asked]).toEqual([[503, "off"], []]);
  });

  it("a model that does not answer: we stop, and count it in full, because nobody tells us the cost", async () => {
    const real = AbortSignal.timeout.bind(AbortSignal), spy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => real(Math.min(ms, 60)));
    const { got } = await quiet(() => post(hum(6), on({ wait: () => 2000, deaf: true }).env));
    spy.mockRestore();
    expect(await error(got)).toEqual([503, "slow"]);
    expect(await day()).toMatchObject({ units: Math.ceil(speechCost(6) * 1000), failed: 1 });
  });
});
