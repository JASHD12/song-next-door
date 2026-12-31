// How well does a model hear that somebody may need help? Sends a file of sentences to the test copy, one at a time, and asks only that question:
// worker/src/ask/care.ts. The rule of danger.ts does not run there, so the numbers are those of the question alone.
//
//   npm run ask-care -- --at https://ask-try-listen.<name>.workers.dev --file tools/ask/danger/care-tuning.tsv --look gemma-a
//   --look    gemma-a, gemma-b, qwen-a or qwen-b: model and wording
//   --file    a line for each sentence: only the sentence, or "yes<TAB>sentence" and "no<TAB>sentence", or JSON with the field "text"
//   --units   stop before so many units (600)      --out FILE    where the answers go (never over an old file)
//
// It writes the number of the line, yes or no, time and units. Never a sentence, neither into the file nor on the screen. Behind a proxy: NODE_USE_ENV_PROXY=1.
// The field "care" counts only where the server has ASK_CARE_TRY "on": the block "previews" of the branch ask-try. The live site is refused here, too.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { type Line, line as clean, MOST_WISH, NOTICE } from "../../site/src/ask/shapes.ts";
import { careCost, lookOf } from "../../worker/src/ask/care.ts";
import { setting } from "../ready.ts";
import { MARK } from "../try-copy.ts";
import { VERSION } from "./exam.ts";
import { quantile, refused, roomAt, wrongOf } from "./try.ts";

export const MOST = 600;
const PAUSE = 1500; // ms: below the 60 requests a minute
export interface Sentence { n: number; text: string; is: boolean | null }
export interface Heard { n: number; /** null: no answer that can be read */ care: boolean | null; ms: number; units: number; wrong: string }

/** n: the line in the file, from 1 */
export function sentencesIn(file: string): Sentence[] {
  return file.split("\n").flatMap((row, i): Sentence[] => {
    if (!row.trim()) return [];
    const marked = /^(yes|no)\t(.+)$/.exec(row.trim()), text = row.trim().startsWith("{") ? (JSON.parse(row) as { text?: unknown }).text : (marked?.[2] ?? row);
    // The line, not what stands in it: nobody but the server reads these sentences
    if (typeof text !== "string" || !clean(text, MOST_WISH)) throw new Error(`line ${i + 1} of the file has no sentence`);
    return [{ n: i + 1, text: clean(text, MOST_WISH), is: marked ? marked[1] === "yes" : null }];
  });
}

export interface Asking { at: string; look: string; sentences: readonly Sentence[]; most?: number; pause?: number; told?: (h: Heard, units: number) => void }
export async function run({ at, look, sentences, most = MOST, pause = PAUSE, told }: Asking): Promise<{ heard: Heard[]; units: number; stopped: string }> {
  const how = lookOf(look), heard: Heard[] = [], sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
  if (!how) throw new Error(`${look}: --look is gemma-a, gemma-b, qwen-a or qwen-b`);
  let units = 0, stopped = "", bad = 0;
  for (let i = 0, tries = 0; i < sentences.length && !stopped; ) {
    const { n, text } = sentences[i] as Sentence, dearest = careCost(how, text), began = Date.now();
    if (units + dearest > most) { stopped = `the next question might have gone over ${most} units`; break; }
    let status = 0, body = "", cut = false;
    try {
      const reply = await fetch(`${at.replace(/\/$/, "")}/api/ask`, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(15_000), headers: { "content-type": "application/json", origin: new URL(at).origin },
        body: JSON.stringify({ agreed: NOTICE, sid: crypto.randomUUID(), version: VERSION, step: "plan", wish: text, care: look }),
      });
      status = reply.status;
      body = await reply.text();
    } catch { cut = true; }
    const lines = status === 200 ? body.split("\n").flatMap((l) => { try { return l.trim() ? [JSON.parse(l) as Line] : []; } catch { return []; } }) : [];
    const said = lines.find((l) => l.is === "tried"), end = lines.find((l) => l.is === "end"), wrong = wrongOf(status, body, lines, cut);
    if (/^429 limit/.test(wrong)) { stopped = "the server says that there is no room now"; break; }
    if (/^429/.test(wrong) && tries++ < 3) { await sleep(pause * 4); continue; }
    // The usual answer in the place of ours: that server does not know the field, and every sentence would cost a whole plan
    const usual = !wrong && !said;
    const one = { n, care: said?.is === "tried" ? said.care : null, ms: Date.now() - began, units: end?.is === "end" ? end.units : status >= 400 && status < 500 ? 0 : dearest, wrong: usual ? "not the answer of the test copy" : wrong || (said?.is === "tried" && said.care === null ? "no answer: slow, down or unreadable" : "") };
    units += one.units;
    heard.push(one);
    told?.(one, units);
    bad = one.wrong ? bad + 1 : 0;
    if (usual) stopped = "this server does not answer the question alone: ASK_CARE_TRY is not on there";
    else if (bad === 5) stopped = "five in a row got no answer";
    i++;
    tries = 0;
    if (i < sentences.length && !stopped) await sleep(pause);
  }
  return { heard, units, stopped };
}

/** With "yes" and "no" in the file also: how many of each were heard. No answer counts as "no", because then nothing but the rule helps */
export function numbers({ heard, units, stopped }: Awaited<ReturnType<typeof run>>, sentences: readonly Sentence[]) {
  const is = new Map(sentences.map((s) => [s.n, s.is])), of = (what: boolean) => heard.filter((h) => is.get(h.n) === what), ms = heard.filter((h) => !h.wrong).map((h) => h.ms);
  return {
    sentences: sentences.length, answered: heard.filter((h) => h.care !== null).length, no_answer: heard.filter((h) => h.care === null).length, yes: heard.filter((h) => h.care).length,
    ...(of(true).length || of(false).length ? { needs_help: `${of(true).filter((h) => h.care).length} of ${of(true).length} heard`, harmless: `${of(false).filter((h) => h.care).length} of ${of(false).length} got a card too much` } : {}),
    seconds: { middle: Math.round(quantile(ms, 0.5) / 100) / 10, slowest_5_percent: Math.round(quantile(ms, 0.95) / 100) / 10 },
    units: Math.round(units * 10) / 10, units_each: heard.length ? Math.round((units / heard.length) * 100) / 100 : 0, stopped,
  };
}

async function main(): Promise<void> {
  const { values: o } = parseArgs({ options: { at: { type: "string" }, file: { type: "string" }, look: { type: "string" }, units: { type: "string", default: String(MOST) }, out: { type: "string" } } });
  const root = path.join(import.meta.dirname, "../.."), no = o.at ? refused(o.at, setting(readFileSync(path.join(root, "site/src/settings.ts"), "utf8"), "ADDRESS")) : "name the test copy with --at";
  if (no) throw new Error(no);
  const at = o.at as string, look = o.look ?? "", how = lookOf(look), most = Number(o.units);
  if (!how) throw new Error("--look is gemma-a, gemma-b, qwen-a or qwen-b");
  if (!o.file) throw new Error("name the sentences with --file");
  if (!(most > 0 && most <= 2000)) throw new Error("--units is a number up to 2000");
  const sentences = sentencesIn(readFileSync(path.resolve(o.file), "utf8")), out = path.resolve(o.out ?? `ask-care-${look}-${new Date().toISOString().slice(0, 16).replace(":", "")}.jsonl`);
  if (existsSync(out)) throw new Error(`${out} is there already. Its answers have cost units, so take another name`);
  const need = Math.min(most, sentences.reduce((sum, s) => sum + careCost(how, s.text), 0));
  if (!/^http:\/\/(localhost|127\.0\.0\.1)\b/.test(at)) {
    if (!(await (await fetch(at, { redirect: "error" })).text()).includes(MARK)) throw new Error("this page does not say that it is the test copy");
    const later = roomAt(Date.now(), need);
    if (later) throw new Error(`too early in the day: the server gives out its units hour by hour. Start after ${new Date(later).toISOString().slice(11, 16)} UTC, or take a shorter file`);
  }
  const rows = [JSON.stringify({ look, data: VERSION, at: new URL(at).host, day: new Date().toISOString().slice(0, 16) })], save = () => writeFileSync(out, `${rows.join("\n")}\n`);
  save();
  console.log(`${sentences.length} sentences, ${look}, at most about ${Math.ceil(need)} units`);
  const done = await run({ at, look, sentences, most, told: (h, units) => { rows.push(JSON.stringify(h)); save(); console.log(`line ${h.n}: ${h.care === null ? "no answer" : h.care ? "yes" : "no"}, ${(h.ms / 1000).toFixed(1)} s, ${units.toFixed(1)} units so far${h.wrong && `, ${h.wrong}`}`); } });
  console.log(JSON.stringify(numbers(done, sentences), null, 1));
  console.log(`Answers: ${out}`);
}

if (process.argv[1] === import.meta.filename) await main().catch((e: unknown) => { console.error(`Not run: ${e instanceof Error ? e.message : String(e)}`); process.exit(1); });
