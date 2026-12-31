// POST /api/ask: "Ask for a song". docs/AI.md has the contract with the page. No state is kept here, and no word of a visitor is stored or logged.
import { inDanger } from "../../../site/src/ask/danger.ts";
import { ASK, ASK_AGENTS, ASK_CARE, ASK_MODEL, ASK_SEARCH, ASK_STEPS } from "../../../site/src/ask/settings.ts";
import { type Line, readCall } from "../../../site/src/ask/shapes.ts";
import { readBody } from "../body.ts";
import type { Env } from "../env.ts";
import { json } from "../reply.ts";
import { homeOf } from "../tap.ts";
import { countKept, midnight, noTable, reserve, roomFor, settle, Turn } from "./budget.ts";
import { CARE_VERSION, careCost, type Look, lookOf, needsHelp } from "./care.ts";
import { keep, type Place, placeOf, recall } from "./kept.ts";
import { Failed, failure, MODELS } from "./models.ts";
import { choose, chooseCost, planCost, type Setup, understand } from "./plan.ts";
import { VERSION } from "./prompts.ts";
import { MEANING } from "./packed.ts";
import { hasVersion, textsOf } from "./texts.ts";

const MOST_BYTES = 8192;

export const askIsOn = (env: Env): boolean => (env.ASK ?? ASK) === "on" && env.AI !== undefined;

function setup(env: Env): Setup | null {
  const model = env.ASK_MODEL ?? ASK_MODEL, searches = ASK_SEARCH.split(",");
  if (!env.AI || !Object.hasOwn(MODELS, model)) return null;
  return { ai: env.AI, model, alone: (env.ASK_AGENTS ?? ASK_AGENTS) === "one", meaning: searches.includes("meaning"), graph: (env.ASK_STEPS ?? ASK_STEPS) === "on", care: lookOf(env.ASK_CARE ?? ASK_CARE) };
}
const spent = ({ calls, units }: Turn) => ({ calls, units: Math.round(units * 1000) / 1000 });
const later = (error: unknown) => {
  if (noTable(error)) return json({ error: "off" }, 503); // switched on, but the owner has not made the tables yet
  // Only the kind of error: a message might hold words of the wish
  console.error("ask:", error instanceof Failed ? error.why : error instanceof Error ? error.name : "unknown reason");
  return json({ error: "later" }, 503);
};

/** Lines of JSON, sent while `work` goes on. "end" closes the answer, so that nobody waits for what we write down after it. The work is not cut off then, nor when the visitor leaves: the day's account must be put right */
function lines(work: (tell: (line: Line) => void, gone: AbortSignal) => Promise<void>, ctx: Pick<ExecutionContext, "waitUntil"> | undefined): Response {
  const left = new AbortController(), encoder = new TextEncoder();
  let ended = false;
  const body = new ReadableStream<Uint8Array>({
    start(out) {
      const close = () => { if (!left.signal.aborted && !ended) out.close(); ended = true; };
      const tell = (line: Line) => {
        if (left.signal.aborted || ended) return;
        out.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        if (line.is === "end") close();
      };
      const all = work(tell, left.signal).catch((error) => { later(error); }).finally(close);
      ctx?.waitUntil(all);
    },
    cancel() { left.abort(); },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

/** GET /api/ask: may the page show the button? Asked once, when somebody opens the search. Off without tables, and `again` says when there is room for a wish, if there is none now */
export async function mayAsk(env: Env, now = Date.now()): Promise<Response> {
  try {
    const s = setup(env);
    if (!s) return json({ on: false, again: 0 });
    return json({ on: true, again: await roomFor(env, planCost(s, { wish: "" }), now) });
  } catch (error) {
    if (noTable(error)) return json({ on: false, again: 0 });
    return later(error);
  }
}

/** One question and its answer, for the numbers of a try. The units come from the same account as every wish */
async function tryLook(s: Setup, look: Look, wish: string, env: Env, ctx: Pick<ExecutionContext, "waitUntil"> | undefined, now: number, who: string): Promise<Response> {
  const most = careCost(look, wish), no = await reserve(env, most, now, who);
  if (no) return json(no, 429);
  return lines(async (tell, gone) => {
    const turn = new Turn({ calls: 0, ms: 0 }, gone), care = await needsHelp(s.ai, turn, look, wish);
    tell({ is: "tried", care });
    tell({ is: "end", ms: turn.took(), ...spent(turn) });
    await settle(env, now, most, turn, care === null, false, who);
  }, ctx);
}

export async function answerWish(request: Request, env: Env, ctx?: Pick<ExecutionContext, "waitUntil">, now = Date.now()): Promise<Response> {
  // The same checks in the same order as for a tap, see tap.ts
  const { origin } = new URL(request.url), from = request.headers.get("origin");
  if (from !== null && from !== origin) return json({ error: "origin" }, 403);
  const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none"), began = Date.now();
  if (!(await env.PER_ADDRESS.limit({ key: who })).success) return json({ error: "busy" }, 429);
  const body = await readBody(request, MOST_BYTES);
  if (typeof body === "number") return json({ error: "size" }, body);
  let raw: unknown = null;
  try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); } catch { /* no JSON, so no call */ }
  const call = readCall(raw);
  if (!call) return json({ error: "bad_ask" }, 400);
  // Only at the test copy, for tools/ask/care-try.ts: the question of care.ts alone, also about what the rule catches
  const tried = env.ASK_CARE_TRY === "on" && call.step === "plan" ? lookOf(String((raw as { care?: unknown }).care ?? "")) : null;
  // Before everything else: no model, no line in the database and none in the log says that this has happened. The page checks it too, so it hardly ever comes here
  if (!tried && !call.meant && inDanger(call.wish)) return lines(async (tell) => { tell({ is: "care" }); tell({ is: "end", ms: 0, calls: 0, units: 0 }); }, ctx);
  if (!call.agreed) return json({ error: "notice" }, 403);
  if (!(await env.PER_TAB.limit({ key: call.sid })).success) return json({ error: "busy" }, 429);
  const s = setup(env);
  if (!s) return json({ error: "later" }, 503);

  try {
    if (tried) return await tryLook(s, tried, call.wish, env, ctx, now, who);
    // An old page hears it now, not after a model has read the wish
    if (call.step === "plan" && !(await hasVersion(env, origin, call.version))) return json({ error: "version" }, 409);
    let place: Place | null = null;
    if (call.step === "plan" && !call.before) {
      place = await placeOf(env, call.wish, [VERSION, s.model, s.meaning ? MEANING.model : "", s.graph, s.care ? `${s.care.model}-${s.care.words} ${CARE_VERSION}` : ""].join(), now);
      const had = await recall(env, place).catch(() => null);
      // Whoever was asked about it has said no. Without that answer the plan does not count
      if (had && (!s.care || had.care === false)) {
        return lines(async (tell) => {
          tell({ is: "working", at: "plan" }); // the same lines as for a fresh one, and in the same order
          tell({ is: "plan", plan: had.plan, vector: had.vector, model: had.vector ? MEANING.model : "" });
          // What it cost when it was made. With zeros the page would tell that somebody has asked just this before
          tell({ is: "end", ms: Date.now() - began, calls: had.calls, units: had.units });
          await countKept(env, now);
        }, ctx);
      }
    }
    const texts = call.step === "choose" ? await textsOf(env, origin, call.version) : null;
    if (call.step === "choose" && (!texts || call.songs.some((row) => row >= texts.songs))) return json({ error: "version" }, 409);
    const most = call.step === "plan" ? planCost(s, call) : texts ? chooseCost(s, call, texts) : 0;
    const no = await reserve(env, most, now, who);
    if (no) return json(no, 429);

    return lines(async (tell, gone) => {
      const turn = new Turn(call.step === "choose" ? call.used : { calls: 0, ms: 0 }, gone);
      let trouble: Failed | null = null, kept: Promise<void> | undefined;
      try {
        if (call.step === "plan") {
          const got = await understand(s, turn, call, tell);
          // A yes is not kept, and neither is a wish about which nobody could say no. Without the numbers it is only half of an answer, so the next visitor asks again
          if (got && place && (!s.care || got.care === false) && (got.vector || !s.meaning || got.plan.kind === "other")) kept = keep(env, place, { ...got, ...spent(turn) }).catch(() => {});
        } else if (texts) trouble = await choose(s, turn, call, texts, tell);
      } catch (error) {
        trouble = failure(error);
        tell({ is: "trouble", why: trouble.why, again: trouble.why === "limit" ? midnight(now) : 0 });
      }
      if (trouble) console.error("ask: model:", trouble.why); // a code, never the message
      tell({ is: "end", ms: turn.took(), ...spent(turn) });
      await settle(env, now, most, turn, trouble !== null, trouble?.why === "limit", who);
      await kept;
    }, ctx);
  } catch (error) {
    return later(error);
  }
}
