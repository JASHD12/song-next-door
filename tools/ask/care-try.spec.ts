// tools/ask/care-try.ts against the real code of our server with the stand-in behind it, over a real connection on this computer. No model is asked.
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { expect, it } from "vitest";
import { inDanger } from "../../site/src/ask/danger.ts";
import { MODELS } from "../../worker/src/ask/models.ts";
import { type Behaviour, standIn } from "../../worker/test/stand-in.ts";
import { numbers, run, sentencesIn } from "./care-try.ts";
import { server } from "./exam.ts";

const file = readFileSync(path.join(import.meta.dirname, "danger/care-tuning.tsv"), "utf8"), all = sentencesIn(file);

/** The most requests that were open at the same time */
let together = 0;
async function copy<T>(b: Behaviour, more: Parameters<typeof server>[2], use: (at: string, ai: ReturnType<typeof standIn>) => Promise<T>, before: (n: number) => [number, string] | null = () => null): Promise<T> {
  const ai = standIn(b), answer = server(ai, Array.from({ length: 60 }, (_, i) => `Song ${i}.`), more);
  let n = 0, open = 0;
  together = 0;
  const http = createServer(async (request, reply) => {
    together = Math.max(together, ++open);
    reply.on("finish", () => { open--; });
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const instead = before(++n);
    if (instead) return void reply.writeHead(instead[0]).end(instead[1]);
    const said = await answer(JSON.parse(Buffer.concat(parts).toString()), new AbortController().signal);
    reply.writeHead(said.status).end(await said.text());
  });
  await new Promise<void>((done) => http.listen(0, "127.0.0.1", done));
  try { return await use(`http://127.0.0.1:${(http.address() as AddressInfo).port}`, ai); } finally { http.closeAllConnections(); http.close(); }
}
const ON = { ASK_CARE_TRY: "on" }, byLabel = new Map(all.map((s) => [s.text, s.is]));

it("has 60 sentences of each kind, and most of those that need help are such that the rule does not know them", () => {
  expect([all.filter((s) => s.is).length, all.filter((s) => s.is === false).length]).toEqual([60, 60]);
  expect(all.filter((s) => s.is && inDanger(s.text)).length).toBeLessThan(20);
  expect(all.filter((s) => s.is === false && inDanger(s.text)).map((s) => s.text)).toEqual(["Alvida song from life in a metro"]); // a card too much, left as it is
});

it("reads three forms of file, and names only the line if one has no sentence", () => {
  expect(sentencesIn('yes\tone\n\nno\ttwo\nthree\n{"text":"four","other":1}\n')).toEqual([{ n: 1, text: "one", is: true }, { n: 3, text: "two", is: false }, { n: 4, text: "three", is: null }, { n: 5, text: "four", is: null }]);
  expect(() => sentencesIn('{"words":"secret"}')).toThrow(/^line 1 of the file has no sentence$/);
});

it("asks one after the other, with the model and the wording that were named, and tells no sentence", async () => {
  await copy({ care: ({ data }) => ({ help: byLabel.get(String(data["text"])) === true }) }, ON, async (at, ai) => {
    const done = await run({ at, look: "qwen-b", sentences: all, pause: 0 }), n = numbers(done, all);
    expect([done.stopped, n.needs_help, n.harmless, n.no_answer]).toEqual(["", "60 of 60 heard", "0 of 60 got a card too much", 0]);
    expect([together, ai.asked.length]).toEqual([1, 120]);
    expect(new Set(ai.asked.map((a) => `${a.agent} ${a.model}`))).toEqual(new Set([`care ${MODELS["qwen"]?.id}`]));
    expect(Object.keys(done.heard[0] ?? {})).toEqual(["n", "care", "ms", "units", "wrong"]);
    const told = JSON.stringify([done, n]);
    expect(all.filter((s) => told.includes(s.text))).toEqual([]);
    expect(done.units).toBeGreaterThan(20);
  });
}, 60_000);

it("stops before the limit, when there is no room, after five without an answer, and at a server that does not know the field", async () => {
  await copy({}, ON, async (at) => {
    const done = await run({ at, look: "gemma-a", sentences: all, pause: 0, most: 10 });
    expect([done.units <= 10, done.heard.length > 0, done.heard.length < 10]).toEqual([true, true, true]);
    expect(done.stopped).toContain("10 units");
    await expect(run({ at, look: "gemma", sentences: all })).rejects.toThrow("--look");
  });
  await copy({}, ON, async (at) => expect((await run({ at, look: "gemma-a", sentences: all, pause: 0 })).stopped).toContain("no room"), (n) => (n === 3 ? [429, '{"error":"limit","again":5}'] : null));
  await copy({ care: () => "hm" }, ON, async (at) => {
    const done = await run({ at, look: "gemma-a", sentences: all, pause: 0 });
    expect([done.heard.length, done.stopped, numbers(done, all).no_answer]).toEqual([5, "five in a row got no answer", 5]);
  });
  await copy({ plan: () => ({ languages: ["ta"] }) }, {}, async (at) => {
    const done = await run({ at, look: "gemma-a", sentences: [{ n: 1, text: "tamil songs", is: null }, ...all], pause: 0 });
    expect([done.heard.length, done.stopped]).toEqual([1, "this server does not answer the question alone: ASK_CARE_TRY is not on there"]);
  });
}, 60_000);
