// What the browser does with a sound before it goes to our server, and how it reads the answer.
import { describe, expect, it } from "vitest";
import { read } from "../src/ask/listen.ts";
import { heard, LEAST_SECONDS, MOST_SECONDS, MOST_SOUND, RATE, secondsOf, wav } from "../src/ask/sound.ts";

const silence = (seconds: number, noise = 0) => Float32Array.from({ length: seconds * RATE }, (_, i) => noise * Math.sin(i * 1.7));
const voice = (seconds: number, loud = 0.3) => Float32Array.from({ length: seconds * RATE }, (_, i) => loud * Math.sin(i / 9));
const join = (...parts: Float32Array[]) => Float32Array.from(parts.flatMap((p) => [...p]));

describe("our one form", () => {
  it("tells its length by its size, and nothing longer, shorter or other gets through", () => {
    for (const s of [LEAST_SECONDS, 1, 5, MOST_SECONDS]) expect(secondsOf(wav(voice(s)))).toBeCloseTo(s, 3);
    expect(wav(voice(MOST_SECONDS)).byteLength).toBe(MOST_SOUND);
    for (const s of [0, 0.1, MOST_SECONDS + 0.001]) expect(secondsOf(wav(new Float32Array(Math.round(s * RATE))))).toBe(0);
    expect(secondsOf(new ArrayBuffer(40_000))).toBe(0);
    expect(secondsOf(wav(voice(1)).slice(0, -1))).toBe(0);
  });
  it("cuts what is too loud instead of turning it around", () => {
    const view = new DataView(wav(Float32Array.of(2, -2, 0.5)));
    expect([44, 46, 48].map((at) => view.getInt16(at, true))).toEqual([32767, -32767, 16384]);
  });
});

describe("what is heard", () => {
  it("silence, a quiet room and a click are no words", () => {
    for (const s of [new Float32Array(0), silence(5), silence(5, 0.003), join(silence(2), voice(0.05), silence(2))]) expect(heard(s)).toBeNull();
  });
  it("the silence around the words goes, a little of it stays, and pauses between words stay", () => {
    const seconds = (heard(join(silence(3), voice(1), silence(0.8), voice(1), silence(4)))?.length ?? 0) / RATE;
    expect(seconds).toBeGreaterThan(3.3);
    expect(seconds).toBeLessThan(3.5);
  });
  it("a soft voice counts, and never more than ten seconds stay", () => {
    expect(heard(join(silence(1), voice(2, 0.02), silence(1)))).not.toBeNull();
    expect(heard(voice(12))).toHaveLength(MOST_SECONDS * RATE);
  });
});

describe("the answer of our server", () => {
  const say = (body: unknown, status = 200) => read(new ArrayBuffer(8), new AbortController().signal, (async () => (typeof body === "string" ? new Response(body, { status }) : Response.json(body, { status }))) as typeof fetch);
  it.each<[unknown, number, object]>([
    [{ text: "sad songs" }, 200, { text: "sad songs" }], [{ text: "" }, 200, { text: "" }], [{ text: 7 }, 200, { why: "down", again: 0 }], ["<html>", 200, { why: "down", again: 0 }],
    [{ error: "limit", again: 5 }, 429, { why: "limit", again: 5 }], [{ error: "busy" }, 429, { why: "busy", again: 0 }], [{ error: "slow" }, 503, { why: "slow", again: 0 }],
    [{ error: "off" }, 503, { why: "down", again: 0 }], [{ error: "notice" }, 403, { why: "refused", again: 0 }], ["", 404, { why: "refused", again: 0 }],
  ])("%j with %i", async (body, status, is) => { expect(await say(body, status)).toEqual(is); });
  it("no connection", async () => { expect(await read(new ArrayBuffer(8), new AbortController().signal, async () => { throw new TypeError("gone"); })).toEqual({ why: "offline", again: 0 }); });
});
