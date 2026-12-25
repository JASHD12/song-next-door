// POST /api/ask: "Ask for a song". docs/AI.md has the contract with the page. No state is kept here, and no word of a visitor is stored or logged.
import { ASK, ASK_AGENTS, ASK_MODEL, ASK_SEARCH, ASK_STEPS } from "../../../site/src/ask/settings.ts";
import { type Line, readCall } from "../../../site/src/ask/shapes.ts";
import { readBody } from "../body.ts";
import type { Env } from "../env.ts";
import { json } from "../reply.ts";
import { homeOf } from "../tap.ts";
import { countKept, midnight, noTable, reserve, settle, Turn, used } from "./budget.ts";
import { keep, type Place, placeOf, recall } from "./kept.ts";
import { Failed, failure, MODELS } from "./models.ts";
import { choose, chooseCost, planCost, type Setup, understand } from "./plan.ts";
import { VERSION } from "./prompts.ts";
import { MEANING } from "./packed.ts";
import { textsOf } from "./texts.ts";

const MOST_BYTES = 8192;

export const askIsOn = (env: Env): boolean => (env.ASK ?? ASK) === "on" && env.AI !== undefined;

function setup(env: Env): Setup | null {
  const model = env.ASK_MODEL ?? ASK_MODEL, searches = ASK_SEARCH.split(",");
  if (!env.AI || !Object.hasOwn(MODELS, model)) return null;
  return { ai: env.AI, model, alone: (env.ASK_AGENTS ?? ASK_AGENTS) === "one", meaning: searches.includes("meaning"), graph: (env.ASK_STEPS ?? ASK_STEPS) === "on" };
}
const later = (error: unknown) => {
  if (noTable(error)) return json({ error: "off" }, 503); // switched on, but the owner has not made the tables yet
  // Only the kind of error: a message might hold words of the wish
  console.error("ask:", error instanceof Failed ? error.why : error instanceof Error ? error.name : "unknown reason");
  return json({ error: "later" }, 503);
};

/** Lines of JSON, sent while `work` goes on. It is not cut off when the visitor leaves: the day's account must be put right */
function lines(work: (tell: (line: Line) => void, gone: AbortSignal) => Promise<void>, ctx: Pick<ExecutionContext, "waitUntil"> | undefined): Response {
  const left = new AbortController(), encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(out) {
      const tell = (line: Line) => { if (!left.signal.aborted) out.enqueue(encoder.encode(`${JSON.stringify(line)}\n`)); };
      const all = work(tell, left.signal).catch((error) => { later(error); }).finally(() => { if (!left.signal.aborted) out.close(); });
      ctx?.waitUntil(all);
    },
    cancel() { left.abort(); },
  });
  return new Response(body, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}

/** GET /api/ask: may the page show the button? Asked once, when somebody opens the search. Off without tables, and `again` says when a used-up day ends */
export async function mayAsk(env: Env, now = Date.now()): Promise<Response> {
  try {
    const share = await used(env, now);
    if (!share || !setup(env)) return json({ on: false, again: 0 });
    return json({ on: true, again: share.today >= 99 ? midnight(now) : 0 });
  } catch (error) {
    return later(error);
  }
}

export async function answerWish(request: Request, env: Env, ctx?: Pick<ExecutionContext, "waitUntil">, now = Date.now()): Promise<Response> {
  // The same checks in the same order as for a tap, see tap.ts
  const { origin } = new URL(request.url), from = request.headers.get("origin");
  if (from !== null && from !== origin) return json({ error: "origin" }, 403);
  if (!(await env.PER_ADDRESS.limit({ key: homeOf(request.headers.get("cf-connecting-ip") ?? "none") })).success) return json({ error: "busy" }, 429);
  const body = await readBody(request, MOST_BYTES);
  if (typeof body === "number") return json({ error: "size" }, body);
  let raw: unknown = null;
  try { raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); } catch { /* no JSON, so no call */ }
  const call = readCall(raw);
  if (!call) return json({ error: "bad_ask" }, 400);
  if (!call.agreed) return json({ error: "notice" }, 403);
  if (!(await env.PER_TAB.limit({ key: call.sid })).success) return json({ error: "busy" }, 429);
  const s = setup(env);
  if (!s) return json({ error: "later" }, 503);

  try {
    let place: Place | null = null;
    if (call.step === "plan" && !call.before) {
      place = await placeOf(env, call.wish, [VERSION, s.model, s.meaning ? MEANING.model : "", s.graph].join(), now);
      const had = await recall(env, place).catch(() => null);
      if (had) {
        return lines(async (tell) => {
          tell({ is: "plan", plan: had.plan, vector: had.vector, model: had.vector ? MEANING.model : "" });
          tell({ is: "end", calls: 0, ms: Date.now() - now, units: 0, kept: true });
          await countKept(env, now);
        }, ctx);
      }
    }
    const texts = call.step === "choose" ? await textsOf(env, origin, call.version) : null;
    if (call.step === "choose" && (!texts || call.songs.some((row) => row >= texts.songs))) return json({ error: "version" }, 409);
    const most = call.step === "plan" ? planCost(s, call) : texts ? chooseCost(s, call, texts) : 0;
    if (!(await reserve(env, most, now))) return json({ error: "limit", again: midnight(now) }, 429);

    return lines(async (tell, gone) => {
      const turn = new Turn(call.step === "choose" ? call.used : { calls: 0, ms: 0 }, gone);
      let trouble: Failed | null = null;
      try {
        if (call.step === "plan") {
          const got = await understand(s, turn, call, tell);
          // Without the numbers it is only half of an answer, so the next visitor asks again
          if (place && (got.vector || !s.meaning || got.plan.kind === "other")) await keep(env, place, got).catch(() => {});
        } else if (texts) trouble = await choose(s, turn, call, texts, tell);
      } catch (error) {
        trouble = failure(error);
        tell({ is: "trouble", why: trouble.why, again: trouble.why === "limit" ? midnight(now) : 0 });
      }
      if (trouble) console.error("ask: model:", trouble.why); // a code, never the message
      tell({ is: "end", calls: turn.calls, ms: turn.took(), units: Math.round(turn.units * 1000) / 1000, kept: false });
      await settle(env, now, most, turn, trouble !== null, trouble?.why === "limit");
    }, ctx);
  } catch (error) {
    return later(error);
  }
}
