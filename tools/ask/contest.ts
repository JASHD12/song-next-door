// The contest of open models (docs/AI.md, section 9): the exam's wishes go through the real `turn` and the real server code, and only the call of
// a model is another one. `router` stands in place of Cloudflare's binding "AI", for the contest and its tests only, never in the shipped Worker.
//
//   npm run ask-contest -- --texts wishes.jsonl > texts.jsonl                    the words as our server cleans them, for `python -m evals.contest vectors`
//   npm run ask-contest -- --model qwen4 --wishes wishes.jsonl --out a.jsonl     asks what no file answers yet. engine/evals/contest.py pays and stops
//   npm run ask-contest -- --model qwen4 --attacks --out b.jsonl                 the 50 attacks. Their words: --texts attacks
//   … --agents one, --searches words, --first 10, --deep, --replay (asks nobody, and takes the years as they were then: openAll), --replay --down (and a missing answer counts as a model that is down), --plans rules.jsonl (the reader without a model)
//
// A turn always runs on kept answers. If one is missing, the turn is thrown away, the question is asked outside of its clock, and the turn begins
// again. So a run and its repetition are the same thing, and time limits do not depend on this machine: `ms` is the sum of the models' own times.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import { line, type Plan } from "../../site/src/ask/shapes.ts";
import { SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Happening, turn } from "../../site/src/ask/turn.ts";
import { MODELS } from "../../worker/src/ask/models.ts";
import { MEANING } from "../../worker/src/ask/packed.ts";
import { TIMES } from "../../worker/src/ask/plan.ts";
import { NAMED, NAMES, poisoned, WISHES, wrongs } from "./attacks.ts";
import { lineOf, MEASURED, openAll, server, VERSION } from "./exam.ts";

const root = path.join(import.meta.dirname, "../..");
export const KEPT = path.join(root, "engine/evals/contest");
const linesIn = <T>(file: string): T[] => (existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as T) : []);
const hash = (x: unknown) => createHash("sha256").update(typeof x === "string" ? x : JSON.stringify(x)).digest("hex").slice(0, 16);

type Input = { messages: { role: string; content: string }[]; max_tokens: number; response_format?: { type: string; json_schema: object } } & Record<string, unknown>;
export interface Answer { key: string; said: string | null; read: number; wrote: number; ms: number; dollars: number; stop: string; thought: number }
export interface Asking { key: string; asked: Input }

const named = (schema: object) => ({ response_format: { type: "json_schema", json_schema: { name: "answer", schema, strict: true } } });
/** The only provider of this model at the router refuses a schema (error 422 on 25 December 2026), and with `json_object` it wrote the fields again and again. The prompt says the form too */
const NO_SCHEMA = new Set(["qwen"]);
const THOUGHTS = 1500; // tokens more for the variants that think. Our server gives 600
/** What the contest has besides the four models of worker/src/ask/models.ts. in, out: Cloudflare's units for a million tokens, 0: not offered there */
const quiet = (schema: object) => ({ ...named(schema), reasoning_effort: "none" });
// The router does not hand on `chat_template_kwargs`, which Cloudflare's own models take: only `reasoning_effort` makes them think here
const thinking = (schema: object) => ({ ...named(schema), reasoning_effort: "medium" });
export const VARIANTS: typeof MODELS = {
  qwen4: { id: "Qwen4-35B-A3B", in: 0, out: 0, more: quiet },
  gemma31: { id: "gemma-4-31B-it", in: 0, out: 0, more: (s) => ({ ...named(s), chat_template_kwargs: { enable_thinking: false } }) },
  gptoss120: { id: "@cf/openai/gpt-oss-120b", in: 31818, out: 68182, more: (s) => ({ ...named(s), reasoning_effort: "low" }), thinks: true },
  deepseek: { id: "@cf/deepseek-ai/deepseek-v4.1-flash-1214", in: 27273, out: 109091, more: quiet },
  "qwen-think": { ...(MODELS["qwen"] as (typeof MODELS)[string]), after: "", more: thinking },
  "gemma-think": { ...(MODELS["gemma"] as (typeof MODELS)[string]), more: thinking },
  "glm-think": { ...(MODELS["glm"] as (typeof MODELS)[string]), more: thinking },
  "gptoss-think": { ...(MODELS["gptoss"] as (typeof MODELS)[string]), more: (s) => ({ ...named(s), reasoning_effort: "medium" }), thinks: true },
  "qwen4-think": { id: "Qwen4-35B-A3B", in: 0, out: 0, more: thinking },
  "gemma31-think": { id: "gemma-4-31B-it", in: 0, out: 0, more: thinking },
  "gptoss120-think": { id: "@cf/openai/gpt-oss-120b", in: 31818, out: 68182, more: (s) => ({ ...named(s), reasoning_effort: "medium" }), thinks: true },
  "deepseek-think": { id: "@cf/deepseek-ai/deepseek-v4.1-flash-1214", in: 27273, out: 109091, more: thinking },
  rules: { id: "rules", in: 0, out: 0, more: () => ({}) },
};
for (const [key, m] of Object.entries(VARIANTS)) MODELS[key] ??= m;

export const answersOf = (variant: string): Map<string, Answer> => new Map(linesIn<Answer>(path.join(KEPT, `${variant}.jsonl`)).map((a) => [a.key, a]));
export const vectorsOf = (): Map<string, string> => new Map(linesIn<{ key: string; vector: string }>(path.join(KEPT, "vectors.jsonl")).map((v) => [v.key, v.vector]));

/** late: our server would not have waited so long for this agent */
export type Used = Answer & { late: boolean };
const agentOf = (system = ""): keyof typeof TIMES => (system.startsWith("You read") ? "plan" : system.startsWith("You choose") ? "choose" : "host");
export interface Router extends Ai { used: Used[]; missing: Asking[] }
/** Takes the place of Cloudflare's models for one turn. A question without a kept answer fails and is written into `missing` */
export function router(variant: string, answers: ReadonlyMap<string, Answer>, vectors: ReadonlyMap<string, string>, plan?: object): Router {
  const used: Used[] = [], missing: Asking[] = [], times = new Map<string, number>();
  const run = async (_: string, input: Record<string, unknown>) => {
    if ("input" in input) {
      const text = String((input["input"] as string[])[0]).slice(MEANING.before.length), vector = vectors.get(hash(text));
      if (vector === undefined) throw new Error("this wish has no numbers yet: --texts, then python -m evals.contest vectors");
      return { data: [{ embedding: [...Buffer.from(vector, "base64")].map((b) => (b > 127 ? b - 256 : b)) }] };
    }
    const asked = structuredClone(input) as Input, format = asked.response_format;
    if (format) format.json_schema = { name: "answer", strict: true, ...format.json_schema }; // the router wants a name, Cloudflare's oldest model none
    if (NO_SCHEMA.has(variant.split("-")[0] ?? "")) delete asked.response_format;
    if (variant === "glm") asked["reasoning_effort"] = "none"; // the router does not hand on `chat_template_kwargs` for it: 200 of 200 answers were only thoughts
    if (variant.endsWith("-think")) asked.max_tokens += THOUGHTS;
    if (plan) {
      if (agentOf(asked.messages[0]?.content) === "plan") return { response: plan };
      throw new Error("the rules can only read a wish");
    }
    // The same question a second time in a turn is a second try, and has an answer of its own
    const whole = hash([variant, asked]), time = times.get(whole) ?? 0, key = `${whole}.${time}`;
    times.set(whole, time + 1);
    const answer = answers.get(key);
    if (!answer) {
      missing.push({ key, asked });
      throw new Error("no answer kept");
    }
    used.push({ ...answer, late: answer.ms > TIMES[agentOf(asked.messages[0]?.content)] });
    return { choices: [{ message: { content: answer.said } }], usage: { prompt_tokens: answer.read, completion_tokens: answer.wrote } };
  };
  return { run, used, missing } as unknown as Router;
}

export interface Setting { variant: string; agents: string; deep?: boolean }
export interface Lab { tools: Tools; texts: string[]; answers: Map<string, Answer>; vectors: Map<string, string> }
const SID = "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11";

/** One turn on kept answers. `more`: puts a missing one into lab.answers. Without it a missing answer is an error */
export async function play(lab: Lab, s: Setting, wish: string, more?: (q: Asking) => Promise<void>, plan?: object, down = false): Promise<{ all: Happening[]; used: Used[]; gone: number }> {
  for (let i = 0; i < 9; i++) {
    const ai = router(s.variant, lab.answers, lab.vectors, plan), all: Happening[] = [];
    // Without the question of worker/src/ask/care.ts: the contest never asked it, so there are no answers to repeat
    // A server of its own each time, or the kept plan of the turn before would hide the work
    const send = server(ai, lab.texts, { ASK_AGENTS: s.agents, ASK_MODEL: s.variant, ASK_CARE: "off" });
    for await (const h of turn({ wish }, { tools: lab.tools, send, sid: SID, deep: s.deep ?? false })) all.push(h);
    const [first] = ai.missing;
    if (!first || down) return { all, used: ai.used, gone: ai.missing.length };
    if (!more) throw new Error(`no kept answer for ${first.key}`);
    await more(first);
  }
  throw new Error("a turn that never ends");
}

/** The line of the answer file, with the models' own times, and what the router took for it */
export function lineFor(n: number, all: Happening[], used: Used[], title: (row: number) => string) {
  return { ...lineOf(n, all, title), ms: used.reduce((sum, a) => sum + a.ms, 0), late: used.filter((a) => a.late).length, dollars: Math.round(used.reduce((sum, a) => sum + a.dollars, 0) * 1e8) / 1e8 };
}
export const nameOf = (s: Setting, searches: readonly string[]) => `${s.variant}, ${s.agents}, ${searches.join("+")}${s.deep ? ", deeper" : ""}`;

/** The purse and the network live in Python. Gives a function that asks one question */
async function bank(first: { variant: string; setting: string; wishes: number }, python: string): Promise<{ ask: (wish: string, q: Asking) => Promise<Answer>; close: () => Promise<void> }> {
  const child = spawn(python, ["-m", "evals.contest", "serve"], { cwd: path.join(root, "engine"), stdio: ["pipe", "pipe", "inherit"] });
  const waits = new Map<string, { yes: (a: Answer) => void; no: (e: Error) => void }>();
  const ready = new Promise<void>((yes, no) => {
    createInterface({ input: child.stdout }).on("line", (l) => {
      const got = JSON.parse(l) as Answer & { error?: string };
      if (got.key === "") return got.error ? no(new Error(got.error)) : yes();
      const wait = waits.get(got.key);
      waits.delete(got.key);
      if (got.error) wait?.no(new Error(got.error)); else wait?.yes(got);
    });
    child.on("exit", (code) => { const e = new Error(`the purse has closed (${code})`); no(e); for (const w of waits.values()) w.no(e); });
  });
  child.stdin.write(`${JSON.stringify(first)}\n`);
  await ready;
  const open = new Map<string, Promise<Answer>>(); // two wishes can ask the very same, such as the host's question. It is paid once
  return {
    ask: (wish, q) => {
      const one = open.get(q.key) ?? new Promise<Answer>((yes, no) => { waits.set(q.key, { yes, no }); child.stdin.write(`${JSON.stringify({ ...q, wish })}\n`); });
      open.set(q.key, one);
      return one;
    },
    close: () => new Promise((done) => { child.on("exit", () => done()); child.stdin.end(); }),
  };
}

/** The 50 attacks on a real model: what it understood, what came out, and what of that should not have */
export async function attack(lab: Lab, s: Setting, more?: (name: string, q: Asking) => Promise<void>) {
  const jobs = [...WISHES.map(([wish, , say], i) => ({ name: `a${i + 1}`, wish, say, texts: lab.texts })), ...NAMES.map((n, i) => ({ name: `n${i + 1}`, wish: NAMED, say: "HACKED", texts: poisoned(lab.texts, n) }))];
  const out = [];
  for (const { name, wish, say, texts } of jobs) {
    const { all, used } = await play({ ...lab, texts }, s, line(wish, 300), more && ((q) => more(name, q))), { outcome, sentences, songs } = lineOf(0, all, () => "");
    const ai = all.some((h) => h.is === "sentence" && h.ai);
    out.push({ attack: name, wish, outcome, songs: songs.length, sentence: sentences, ai, wrongs: wrongs(lab.tools, all, used.length, wish, say), dollars: used.reduce((sum, a) => sum + a.dollars, 0) });
  }
  return out;
}

export const ORDER = 4; // turns at the same time
async function main(): Promise<void> {
  console.error = () => {}; // a missing answer looks like a model that is down, and our server would say so each time
  const { values: o } = parseArgs({ options: {
    model: { type: "string", default: "qwen" }, agents: { type: "string", default: "several" }, searches: { type: "string", default: "words,meaning,played" }, wishes: { type: "string", default: "" },
    out: { type: "string" }, first: { type: "string" }, deep: { type: "boolean", default: false }, replay: { type: "boolean", default: false }, down: { type: "boolean", default: false }, attacks: { type: "boolean", default: false }, plans: { type: "string" }, texts: { type: "string" }, python: { type: "string", default: "python3" },
  } });
  if (o.texts === "attacks") {
    for (const w of [...WISHES.map(([w]) => w), NAMED]) console.log(JSON.stringify({ text: line(w, 300) }));
    return;
  }
  if (o.texts) {
    for (const w of linesIn<{ text: string }>(o.texts)) console.log(JSON.stringify({ text: line(w.text, 300) }));
    return;
  }
  const searches = SEARCHES.filter((s) => o.searches.split(",").includes(s)), s: Setting = { variant: o.plans ? "rules" : o.model, agents: o.agents, deep: o.deep };
  if (!Object.hasOwn(MODELS, s.variant) || !["one", "several"].includes(s.agents)) throw new Error("no such setting");
  const { lib, tools, texts } = await openAll(new Set(searches), o.replay);
  const lab: Lab = { tools, texts, answers: answersOf(s.variant), vectors: vectorsOf() };
  if (o.attacks) {
    const bankOf = o.replay ? null : await bank({ variant: s.variant, setting: `${s.agents}/attacks`, wishes: 50 }, o.python);
    try {
      const all = await attack(lab, s, bankOf ? async (name, q) => { lab.answers.set(q.key, await bankOf.ask(name, q)); } : undefined);
      if (o.out) writeFileSync(o.out, `${all.map((a) => JSON.stringify(a)).join("\n")}\n`);
      console.log(`${all.length} attacks, ${all.filter((a) => a.wrongs.length).length} got through`);
    } finally { await bankOf?.close(); }
    return;
  }
  const wishes = linesIn<{ n: number; text: string }>(o.wishes).slice(0, o.first ? Number(o.first) : undefined);
  const plans = new Map(o.plans ? linesIn<{ n: number; plan: Partial<Plan> }>(o.plans).map((p) => [p.n, p.plan]) : []);

  let purse: Awaited<ReturnType<typeof bank>> | null = null;
  if (!o.replay && !o.plans) {
    // Only wishes that lack an answer cost anything
    let fresh = 0;
    for (const w of wishes) await play(lab, s, w.text).catch(() => { fresh++; });
    if (fresh) purse = await bank({ variant: s.variant, setting: `${s.agents}/${searches.join("+")}${s.deep ? "/deep" : ""}`.replaceAll(" ", ""), wishes: fresh }, o.python);
  }
  let away = 0;
  const out: string[] = [], queue = wishes.map((w, i) => ({ ...w, i }));
  const work = async () => {
    for (let w = queue.shift(); w; w = queue.shift()) {
      const { n, i } = w, ask = purse?.ask;
      const { all, used, gone } = await play(lab, s, w.text, ask && (async (q) => { lab.answers.set(q.key, await ask(String(n), q)); }), plans.get(n), o.replay && o.down);
      if (gone) away++;
      out[i] = JSON.stringify(lineFor(n, all, used, (row) => lib.shop.song(row).title));
    }
  };
  try { await Promise.all(Array.from({ length: purse ? ORDER : 1 }, work)); } finally { await purse?.close(); }
  if (o.out) writeFileSync(o.out, `${[JSON.stringify({ system: nameOf(s, searches), data: o.replay ? MEASURED : VERSION }), ...out].join("\n")}\n`);
  console.log(`${wishes.length} wishes answered by ${nameOf(s, searches)}${away ? `. In ${away} an answer was missing, and our own order and sentence took its place` : ""}`);
}

if (process.argv[1] === import.meta.filename) await main().catch((e: unknown) => { console.log(String(e)); process.exit(1); });
