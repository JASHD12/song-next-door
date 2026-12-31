// The first try of "Ask for a song" with the real model at Cloudflare: asks about 40 wishes on the test copy, as the page does, and writes what came.
//
//   npm run ask-try -- --at https://ask-try-listen.<name>.workers.dev      docs/OWNER.md, section 4, says how the copy is made
//   … --count 20      fewer wishes            --out FILE    where the answers go (never over an old file: they have cost units)
//   … --python FILE   a Python with the packages of engine/requirements.txt, which marks the answers
//
// Behind a proxy: NODE_USE_ENV_PROXY=1. It never asks the live site, takes only wishes of the tuning half, and stops before 800 units.
// It runs the page's own `turn`, search included, and the page's own yes to the notice. So only server, model and network are the real ones here.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { ASK_AGENTS, ASK_CARE, ASK_MODEL, ASK_SEARCH } from "../../site/src/ask/settings.ts";
import type { Call, Line } from "../../site/src/ask/shapes.ts";
import { type Search, SEARCHES, type Tools } from "../../site/src/ask/tools.ts";
import { type Happening, turn } from "../../site/src/ask/turn.ts";
import { openAt } from "../../worker/src/ask/budget.ts";
import { pack, Texts } from "../../worker/src/ask/packed.ts";
import { lookOf } from "../../worker/src/ask/care.ts";
import { AGAIN, chooseCost, planCost, type Setup } from "../../worker/src/ask/plan.ts";
import { setting } from "../ready.ts";
import { MARK } from "../try-copy.ts";
import { lineOf, openAll, VERSION } from "./exam.ts";

const root = path.join(import.meta.dirname, "../.."), read = (file: string) => readFileSync(path.join(root, file), "utf8");
/** Units that one run may use, the dearest case of each request counted before it is sent */
export const MOST = 800;
/** A wish took 15 to 17 in the contest, and about 3 more for the question of care.ts */
const A_WISH = 20;
const PAUSE = 2000; // ms between two wishes: far below the 60 requests a minute of a page and the 600 of an address
const HOUR = 3_600_000;

/** Only the copy or this computer. Everything else is refused, the live site and addresses that nobody has thought of. null: may be asked */
export function refused(at: string, live: string): string | null {
  let url: URL;
  try { url = new URL(at); } catch { return `${at} is no address`; }
  const host = url.hostname.replace(/\.$/, ""), site = new URL(live).hostname;
  if (host === "localhost" || host === "127.0.0.1") return null;
  if (host === site) return "this is the live site. The try runs only on the test copy";
  if (url.protocol !== "https:" || !host.endsWith(`-${site}`) || url.username || url.pathname !== "/") return `the test copy has an address like https://ask-try-${site}`;
  return null;
}

export interface Wish { n: number; text: string; kind: string }
/** Every kind and language in its share, always the same ones, in a mixed order: a run that stops early has seen a bit of everything */
export function pick(all: readonly (Wish & { half: string; lang: string })[], count: number): Wish[] {
  const kinds = [...new Set(all.map((w) => w.kind))], place = (w: { kind: string }) => kinds.indexOf(w.kind);
  const tuning = all.filter((w) => w.half === "tuning").sort((a, b) => place(a) - place(b) || a.lang.localeCompare(b.lang) || a.n - b.n);
  const many = Math.min(count, tuning.length), some = Array.from({ length: many }, (_, i) => tuning[Math.floor((i * tuning.length) / many)] as Wish);
  const mixed = (w: Wish) => (w.n * 7919) % 1009;
  return some.map(({ n, text, kind }) => ({ n, text, kind })).sort((a, b) => mixed(a) - mixed(b));
}

/** One address may use a quarter of what is left of the open units (budget.ts), so a run needs an hour of the day at which enough are open. null: now */
export const notBefore = (now: number, count: number): number | null => roomAt(now, Math.min(MOST, count * A_WISH));
export function roomAt(now: number, units: number): number | null {
  const need = units * 5;
  if (openAt(now) >= need) return null;
  for (let at = now; ; at += HOUR / 60) if (openAt(at) >= need) return at;
}

/** One request, with every line of its answer */
export interface Request { step: Call["step"]; status: number; ms: number; lines: Line[]; units: number; /** what went wrong, "" if nothing did */ wrong: string; /** computing time, if Cloudflare says it in a header */ cpu?: string }

/** What went wrong, in words that can be counted. status 0: no answer at all */
export function wrongOf(status: number, body: string, lines: readonly Line[], cut: boolean): string {
  if (status === 0) return "no connection, or too slow";
  if (status !== 200) {
    const code = /"error":\s*"(\w+)"/.exec(body)?.[1] ?? /\berror code: (\d+)/i.exec(body)?.[1] ?? "";
    return `${status}${code && ` ${code}`}${code === "1102" ? ", computing time used up" : ""}`;
  }
  const trouble = lines.find((l) => l.is === "trouble");
  if (trouble?.is === "trouble") return `model: ${trouble.why}`;
  return cut || !lines.some((l) => l.is === "end") ? "cut off" : "";
}

/**
 * Answers of the model that our code could not use. For songs and sentence the server does not tell an unusable answer from a model that was too slow
 * or down: that is `failed` in the table ask_days, and "ask: model: …" in the log
 */
export function invalid(requests: readonly Request[]): string[] {
  const out: string[] = [];
  for (const { step, lines, wrong } of requests) {
    const plan = lines.find((l) => l.is === "plan"), end = lines.find((l) => l.is === "end"), order = lines.find((l) => l.is === "order"), say = lines.find((l) => l.is === "say");
    // The plan, the wish as numbers and the question of care.ts are three calls. One more means that the first plan was none, or did not come in time
    if (step === "plan" && end?.is === "end" && end.calls > (lookOf(ASK_CARE) ? 3 : 2)) out.push(end.ms < AGAIN ? "no plan at first" : "asked twice: the first plan was slow, or none");
    if (wrong) continue;
    if (plan?.is === "plan" && !plan.vector && plan.plan.kind !== "other") out.push("no numbers for the meaning");
    if (order?.is === "order" && order.own) out.push("no choice of songs: unusable, slow or down");
    if (say?.is === "say" && !say.text) out.push("no sentence: unusable, not allowed, slow or down");
  }
  return out;
}

export interface Answer { wish: Wish; happened: Happening[]; requests: Request[] }
export interface Run { answers: Answer[]; units: number; /** why it ended before the last wish, "" if it did not */ stopped: string }
export interface Asking { at: string; wishes: readonly Wish[]; tools: Tools; texts: string[]; pause?: number; most?: number; told?: (a: Answer, units: number) => void }

export async function run({ at, wishes, tools, texts, pause = PAUSE, most = MOST, told }: Asking): Promise<Run> {
  const setup: Setup = { ai: null as unknown as Ai, model: ASK_MODEL, alone: ASK_AGENTS === "one", meaning: ASK_SEARCH.includes("meaning"), graph: false, care: lookOf(ASK_CARE) };
  const packed = new Texts(pack(texts).buffer), base = at.replace(/\/$/, ""), answers: Answer[] = [];
  const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  let units = 0, stopped = "", bad = 0;

  for (let i = 0, tries = 0; i < wishes.length && !stopped; ) {
    const wish = wishes[i] as Wish, open: Promise<Request>[] = [], happened: Happening[] = [];
    const settled = async () => { const all = await Promise.all(open); return { all, now: units + all.reduce((sum, r) => sum + r.units, 0) }; };
    const send = async (call: Call, signal: AbortSignal): Promise<Response> => {
      const dearest = call.step === "plan" ? planCost(setup, call) : chooseCost(setup, call, packed);
      if ((await settled()).now + dearest > most) { stopped = `the next request might have gone over ${most} units`; throw new Error("enough"); }
      const began = Date.now(), body = JSON.stringify(call);
      const reply = fetch(`${base}/api/ask`, { method: "POST", body, signal, redirect: "error", headers: { "content-type": "application/json", origin: new URL(at).origin } });
      const copy = reply.then((r) => r.clone());
      open.push((async () => {
        let status = 0, text = "", cut = false, cpu: string | undefined;
        try {
          const r = await copy, decoder = new TextDecoder();
          status = r.status;
          cpu = [...r.headers].filter(([name, value]) => /cpu/i.test(name + value)).map((x) => x.join(": ")).join("; ") || undefined;
          for await (const part of (r.body ?? []) as AsyncIterable<Uint8Array>) text += decoder.decode(part, { stream: true });
        } catch { cut = true; }
        const lines = status === 200 ? text.split("\n").flatMap((l) => { try { return l.trim() ? [JSON.parse(l) as Line] : []; } catch { return []; } }) : [];
        const end = lines.find((l) => l.is === "end");
        // Without a last line nobody knows the cost, so the dearest counts. A refusal (4xx) costs nothing
        const cost = end?.is === "end" ? end.units : status >= 400 && status < 500 ? 0 : dearest;
        return { step: call.step, status, ms: Date.now() - began, lines, units: cost, wrong: wrongOf(status, text, lines, cut), ...(cpu ? { cpu } : {}) };
      })());
      return reply;
    };
    // Each wish is a page load of its own
    for await (const h of turn({ wish: wish.text }, { tools, send, sid: crypto.randomUUID() })) happened.push(h);
    const { all: requests, now } = await settled();
    units = now;
    if (stopped) break; // half of an answer
    const why = happened.find((h) => h.is === "sorry")?.why;
    if (why === "limit") { stopped = "the server says that there is no room for more wishes now"; break; }
    if (why === "busy" && tries++ < 3) { await sleep(pause * 3); continue; }
    const answer = { wish, happened, requests };
    answers.push(answer);
    told?.(answer, units);
    bad = why && ["down", "slow", "offline", "refused", "busy"].includes(why) ? bad + 1 : 0;
    if (bad === 5) stopped = "five wishes in a row got no answer";
    i++;
    tries = 0;
    if (i < wishes.length) await sleep(pause);
  }
  return { answers, units, stopped };
}

/** The value below which this share of them lies, as numpy counts it */
export function quantile(values: readonly number[], share: number): number {
  const all = [...values].sort((a, b) => a - b), at = (all.length - 1) * share, low = Math.floor(at), one = all[low] ?? 0;
  return one + ((all[low + 1] ?? one) - one) * (at - low);
}
const counted = (names: readonly string[]) => Object.fromEntries([...new Set(names)].sort().map((name) => [name, names.filter((x) => x === name).length]));
const seconds = (ms: readonly number[]) => ({ middle: Math.round(quantile(ms, 0.5) / 100) / 10, slowest_5_percent: Math.round(quantile(ms, 0.95) / 100) / 10 });

export function numbers({ answers, units, stopped }: Run, asked: number) {
  const requests = answers.flatMap((a) => a.requests), waited = answers.flatMap((a) => a.happened.flatMap((h) => (h.is === "end" ? [h.ms] : [])));
  return {
    wishes: asked, answered: answers.length, stopped, requests: requests.length,
    seconds_for_the_visitor: seconds(waited), seconds_of_the_server: seconds(answers.map((a) => a.requests.reduce((sum, r) => sum + r.ms, 0))),
    units: Math.round(units * 10) / 10, units_a_wish: answers.length ? Math.round((units / answers.length) * 10) / 10 : 0,
    invalid_answers: counted(answers.flatMap((a) => invalid(a.requests))), errors: counted(requests.map((r) => r.wrong).filter(Boolean)),
    computing_time: requests.flatMap((r) => r.cpu ?? []).slice(0, 5),
  };
}

async function main(): Promise<void> {
  const { values: o } = parseArgs({ options: { at: { type: "string" }, count: { type: "string", default: "40" }, out: { type: "string" }, python: { type: "string", default: "python3" } } });
  const count = Number(o.count), no = o.at ? refused(o.at, setting(read("site/src/settings.ts"), "ADDRESS")) : "name the test copy with --at";
  if (no) throw new Error(no);
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new Error("--count is a number from 1 to 100");
  const at = o.at as string, near = /^http:\/\/(localhost|127\.0\.0\.1)\b/.test(at), out = path.resolve(o.out ?? `ask-try-${new Date().toISOString().slice(0, 16).replace(":", "")}.jsonl`);
  if (existsSync(out)) throw new Error(`${out} is there already. Its answers have cost units, so take another name`);
  if (!near) {
    if (!(await (await fetch(at, { redirect: "error" })).text()).includes(MARK)) throw new Error("this page does not say that it is the test copy");
    const later = notBefore(Date.now(), count);
    const hour = (zone: string) => new Date(later ?? 0).toLocaleTimeString("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit" });
    if (later) throw new Error(`too early in the day: the server gives out its units hour by hour. Start after ${hour("UTC")} UTC (${hour("Asia/Kolkata")} in India), or take fewer wishes with --count`);
  }
  const may = await fetch(`${at.replace(/\/$/, "")}/api/ask`, { redirect: "error" }), { on, again } = (may.ok ? await may.json() : {}) as { on?: boolean; again?: number };
  if (!on) throw new Error(`the assistant is not on there (${may.status}). Are the tables made, and is this the branch ask-try?`);
  if (again) throw new Error(`no room for a wish before ${new Date(again).toISOString().slice(0, 16)} UTC`);

  const wishes = pick(read("engine/evals/wishes.jsonl").split("\n").filter(Boolean).map((l) => JSON.parse(l) as Wish & { half: string; lang: string }), count);
  const { lib, tools, texts } = await openAll(new Set<Search>(SEARCHES.filter((s) => ASK_SEARCH.split(",").includes(s))));
  const lines = [JSON.stringify({ system: `Cloudflare, ${ASK_AGENTS}, ${ASK_MODEL}`, data: VERSION, at: new URL(at).host, day: new Date().toISOString().slice(0, 16) })];
  const save = () => writeFileSync(out, `${lines.join("\n")}\n`);
  save();
  // Written after every wish: what is paid for is kept, whatever comes next
  const told = ({ wish, happened, requests }: Answer, units: number) => {
    const line = lineOf(wish.n, happened, (row) => lib.shop.song(row).title);
    lines.push(JSON.stringify({ ...line, wish: wish.text, requests }));
    save();
    console.log(`${String(lines.length - 1).padStart(3)} wish ${wish.n}: ${line.outcome}, ${(line.ms / 1000).toFixed(1)} s, ${units.toFixed(0)} units so far${requests.flatMap((r) => (r.wrong ? `, ${r.wrong}` : [])).join("")}`);
  };
  const done = await run({ at, wishes, tools, texts, told }), all = numbers(done, wishes.length), marks = `${out}.marks.json`;
  let right: unknown = null;
  // The same wishes in the contest, beside them: the same model through another door
  const words = ["-m", "evals", "score", out, "evals/contest/answers/tuning-gemma.jsonl", "--asked", "--out", marks];
  if (done.answers.length) {
    try {
      execFileSync(o.python, words, { cwd: path.join(root, "engine"), stdio: ["ignore", "inherit", "pipe"] });
      const { systems } = JSON.parse(readFileSync(marks, "utf8")) as { systems: { system: string; parts: { all: { right: unknown; invented: number; untrue: number; forbidden: number } } }[] };
      right = systems.map(({ system, parts: { all: { right, invented, untrue, forbidden } } }) => ({ system, right, invented, untrue, forbidden }));
    } catch {
      console.log(`Not marked: ${o.python} lacks the packages of engine/requirements.txt. Later, in engine/: python ${words.join(" ")}`);
    }
  }
  writeFileSync(`${out}.numbers.json`, `${JSON.stringify({ ...all, right_by_code: right }, null, 1)}\n`);
  console.log(JSON.stringify({ ...all, right_by_code: right }, null, 1));
  if (!all.computing_time.length) console.log("Computing time (CPU time) stands in no header. The owner reads it at Cloudflare: Workers & Pages, listen, Previews, ask-try, Metrics.");
  console.log(`Answers: ${out}`);
}

if (process.argv[1] === import.meta.filename) await main().catch((e: unknown) => { console.error(`Not run: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); });
