// npm run ask-exam: lets the assistant answer the wishes of the exam and writes them in the form of engine/evals. It runs the same `turn` as
// the page and the same code as our server.
//
//   npm run ask-exam -- --out one.jsonl                            the stand-in: plans written by hand (tools/ask/recorded.jsonl). No model is asked
//   npm run ask-exam -- --at http://localhost:8787 --out qwen.jsonl  a running server with real models: VITE_ASK=on npm run build, then npx wrangler dev --var ASK:on
//   … --agents one, --searches words,played, --wishes FILE         what is compared. With --at, the server's own settings count for agents and model
//
// Then, in engine/: python -m evals score ../one.jsonl --each
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import { openGraph } from "../../site/src/ask/people.ts";
import { Meaning } from "../../site/src/ask/meaning.ts";
import { type MoodFile, openWords, type Search, SEARCHES, Tools } from "../../site/src/ask/tools.ts";
import { type Happening, turn } from "../../site/src/ask/turn.ts";
import type { Call } from "../../site/src/ask/shapes.ts";
import type { Shown } from "../../site/src/ask/check.ts";
import { type Library, openLibrary } from "../../site/src/library.ts";
import type { NextFile, SongFile } from "../../site/src/types.ts";
import { midnight } from "../../worker/src/ask/budget.ts";
import { answerWish } from "../../worker/src/ask/index.ts";
import { answerSpeech } from "../../worker/src/ask/speech.ts";
import { pack } from "../../worker/src/ask/packed.ts";
import type { Env } from "../../worker/src/env.ts";
import { type GraphFile, smallGraph } from "../../site/src/ask/graph-file.ts";
import { graphOf, moodsAndVoices, textsOf } from "../ask-files.ts";
import { standIn } from "../../worker/test/stand-in.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const data = path.join(root, "site/public/data");
export const VERSION = (json(path.join(data, "version.json")) as { version: string }).version;
/** The songs that the contest was asked about: SONGS in engine/evals/contest.py. Its answers fit these and no newer ones */
export const MEASURED = "30afcf84fc";

/** measured: with the songs and the years of the time when the kept answers were made, for repeating a comparison. Else as the site has it, without the years of newer films */
export async function openAll(searches: ReadonlySet<Search>, measured = false): Promise<{ lib: Library; tools: Tools; texts: string[] }> {
  const version = measured ? MEASURED : VERSION;
  const lib = await openLibrary(json(path.join(data, version, "songs.json")) as SongFile), ask = path.join(root, "ask", version);
  const next = async (rows: number[]) => {
    for (const row of rows) {
      const id = lib.shop.song(row).id, file = path.join(data, version, "next", `${id % 256}.json`);
      const list = existsSync(file) ? (json(file) as NextFile)[String(id)] : undefined;
      if (list) lib.shop.next.set(row, list);
    }
  };
  const bits = readFileSync(path.join(ask, "vectors-256-1.bin"));
  const meaning = searches.has("meaning") ? new Meaning(bits.buffer.slice(bits.byteOffset, bits.byteOffset + bits.length) as ArrayBuffer) : null;
  const graph = searches.has("graph") ? openGraph(async () => smallGraph(measured ? json(path.join(ask, "graph.json")) as GraphFile : graphOf(ask)), () => lib.file.songs.map(([, title]) => title), (title) => tools.names.song(title)) : null;
  const moods = moodsAndVoices(ask) as MoodFile; // without the graph there is no search by voice
  const tools: Tools = new Tools(lib, { ...moods, voices: (graph && moods.voices) || "", undated: (!measured && moods.undated) || [] }, await openWords(lib), meaning, next, graph?.walk ?? null, searches, graph?.load ?? null);
  return { lib, tools, texts: measured ? (json(path.join(ask, "texts.json")) as { texts: string[] }).texts : textsOf(ask) };
}

/** Our server's database in memory, with the real tables */
export function memory(): D1Database {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(path.join(root, "worker/migrations/0005_ask.sql"), "utf8"));
  const statement = (sql: string, values: (string | number)[] = []) => ({
    bind: (...v: (string | number)[]) => statement(sql, v),
    first: async (column?: string) => {
      const row = db.prepare(sql).get(...values) as Record<string, unknown> | undefined;
      return row ? (column ? row[column] : row) : null;
    },
    run: async () => { db.prepare(sql).run(...values); },
  });
  return { prepare: (sql: string) => statement(sql) } as unknown as D1Database;
}

const asRequest = (call: Call, signal: AbortSignal) => {
  const body = JSON.stringify(call);
  return { method: "POST", body, signal, headers: { "content-type": "application/json", "content-length": String(Buffer.byteLength(body)) } };
};
/** Our own server's code without a network, with these models behind it */
export function server(ai: Ai, texts: string[], more: Partial<Env> = {}): (call: Call, signal: AbortSignal) => Promise<Response> {
  const yes = { limit: async () => ({ success: true }) }, packed = pack(texts);
  const env = { AI: ai, DB: memory(), PER_TAB: yes, PER_ADDRESS: yes, ASK: "on", ASSETS: { fetch: async () => new Response(packed) }, ...more } as unknown as Env;
  return (call, signal) => {
    // Late in the day all of its units are open, and each request has an address of its own: this measures answers, not how the units are shared out
    const { headers, ...rest } = asRequest(call, signal), request = new Request("https://x.test/api/ask", { ...rest, headers: { ...headers, "cf-connecting-ip": crypto.randomUUID() } });
    return answerWish(request as unknown as Parameters<typeof answerWish>[0], env, undefined, midnight(Date.now()) - 1) as unknown as Promise<Response>;
  };
}

/** Our server's own code for spoken wishes, with this model. headers: as the browser sent them */
export function hearing(ai: Ai): (sound: Uint8Array<ArrayBuffer>, headers: Record<string, string>, home: string) => Promise<Response> {
  const yes = { limit: async () => ({ success: true }) }, env = { AI: ai, DB: memory(), PER_TAB: yes, PER_ADDRESS: yes, ASK: "on", ASK_MIC: "on" } as unknown as Env;
  return (body, headers, home) => {
    const request = new Request(`${home}/api/ask/speech`, { method: "POST", body, headers: { ...headers, "content-length": String(body.length), "cf-connecting-ip": crypto.randomUUID() } });
    return answerSpeech(request as unknown as Parameters<typeof answerSpeech>[0], env, undefined, midnight(Date.now()) - 1) as unknown as Promise<Response>;
  };
}

/** One line of the answer file: top of engine/evals/score.py */
export function lineOf(n: number, all: Happening[], label: (row: number) => string) {
  const songs = (all.findLast((h) => h.is === "songs") as { songs: Shown[] } | undefined)?.songs ?? [];
  const questions = all.flatMap((h) => (h.is === "question" ? [{ text: h.text, choices: h.question.choices.map((c) => (c.is === "song" ? label(c.of) : "of" in c ? String(c.of) : c.is)) }] : []));
  const sorry = all.find((h) => h.is === "sorry"), end = all.findLast((h) => h.is === "end");
  const outcome = songs.length ? "answer" : questions.length ? "ask" : sorry && ["other", "missing", "unknown", "none"].includes(sorry.why) ? "no" : "error";
  const text = sorry?.text ?? (all.findLast((h) => h.is === "sentence") as { text: string } | undefined)?.text ?? "";
  return { n, outcome, songs: songs.map(({ id, reasons }) => ({ id, reasons })), questions, sentences: text, ms: end?.ms ?? 0, units: end?.units ?? 0, calls: end?.calls ?? 0 };
}

async function main(): Promise<void> {
  const { values: o } = parseArgs({ options: { out: { type: "string", default: "ask.jsonl" }, at: { type: "string" }, agents: { type: "string", default: "several" }, model: { type: "string", default: "qwen" }, searches: { type: "string", default: "words,meaning,played" }, wishes: { type: "string" }, python: { type: "string", default: "python3" }, name: { type: "string" } } });
  const searches = new Set(SEARCHES.filter((s) => o.searches.split(",").includes(s)));
  const { lib, tools, texts } = await openAll(searches);
  // The exam itself gives out the wishes, number and text only. The check half needs a reason, and "python -m evals wishes" asks for it: hand its file over with --wishes
  const source = o.wishes ? readFileSync(o.wishes, "utf8") : execFileSync(o.python, ["-m", "evals", "wishes"], { cwd: path.join(root, "engine"), encoding: "utf8" });
  const wishes = source.split("\n").filter(Boolean).map((l) => JSON.parse(l) as { n: number; text: string });

  const recorded = Object.assign({}, ...readFileSync(path.join(root, "tools/ask/recorded.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))) as Record<string, object>;
  const byText = new Map(wishes.map((w) => [w.text.replace(/[<>{}]+/g, " ").replace(/\s+/g, " ").trim(), recorded[w.n]]));
  const ai = standIn({ plan: ({ data: d }) => ({ kind: "songs", speech: "en", ...(byText.get(d["wish"] as string) ?? { kind: "unclear" }) }) });
  // The stand-in's vector means nothing, so the search by meaning gets none from it
  const local = server(ai, texts, { ASK_AGENTS: o.agents, ASK_MODEL: o.model });
  const send = (call: Call, signal: AbortSignal) => (o.at ? fetch(`${o.at}/api/ask`, asRequest(call, signal)) : local(call, signal));
  const label = (row: number) => lib.shop.song(row).title;
  const out = [JSON.stringify({ system: o.name ?? (o.at ? `server, ${o.agents}, ${o.model}` : `stand-in with plans by hand, ${o.agents}, ${[...searches].join("+")}`), data: VERSION })];
  for (const w of wishes) {
    const all: Happening[] = [];
    // One page load each, and slowly enough for the limits of a real server
    for await (const h of turn({ wish: w.text }, { tools: o.at ? tools : withoutVector(tools), send, sid: crypto.randomUUID() })) all.push(h);
    out.push(JSON.stringify(lineOf(w.n, all, label)));
    if (o.at) await new Promise((done) => setTimeout(done, 200));
  }
  writeFileSync(o.out, `${out.join("\n")}\n`);
  console.log(`${wishes.length} wishes answered, written to ${o.out}`);
}

/** The made-up vector of the stand-in is refused, as one of another model would be. Songs as a start ("like …") still search by meaning */
const withoutVector = (tools: Tools): Tools => {
  if (tools.meaning) Object.defineProperty(tools.meaning, "model", { value: "none" });
  return tools;
};

if (process.argv[1] === import.meta.filename) await main();
