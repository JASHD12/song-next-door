// POST /api/ask/speech: a spoken wish of at most ten seconds becomes text. docs/AI.md, section 11. Only text goes back to the page: the visitor reads it,
// may change it, and sends it like any typed wish. So whatever somebody says goes through the checks of a typed wish, and nothing is searched here.
// The sound is only in the memory of this one call. It is never stored, and neither it nor its words are logged.
import { ASK_MIC } from "../../../site/src/ask/settings.ts";
import { line, MIC_NOTICE, MOST_WISH } from "../../../site/src/ask/shapes.ts";
import { MOST_SOUND, secondsOf } from "../../../site/src/ask/sound.ts";
import { readBody } from "../body.ts";
import type { Env } from "../env.ts";
import { json } from "../reply.ts";
import { homeOf, isLike, SID } from "../tap.ts";
import { midnight, noTable, reserve, settle, speechCost, Turn } from "./budget.ts";
import { askIsOn } from "./index.ts";
import { failure, transcribe } from "./models.ts";

const MOST_WAIT = 12_000; // ms

export const micIsOn = (env: Env): boolean => askIsOn(env) && (env.ASK_MIC ?? ASK_MIC) === "on";

export async function answerSpeech(request: Request, env: Env, ctx?: Pick<ExecutionContext, "waitUntil">, now = Date.now()): Promise<Response> {
  // Stricter than for a tap: a browser always names the page that a sound comes from, so whoever does not is no page of ours
  if (request.headers.get("origin") !== new URL(request.url).origin) return json({ error: "origin" }, 403);
  const who = homeOf(request.headers.get("cf-connecting-ip") ?? "none");
  if (!(await env.PER_ADDRESS.limit({ key: who })).success) return json({ error: "busy" }, 429);
  // Beside the sound, so that both are looked at before a byte of it is read
  if (request.headers.get("x-notice") !== String(MIC_NOTICE)) return json({ error: "notice" }, 403);
  const sid = request.headers.get("x-visit");
  if (!isLike(sid, SID) || request.headers.get("content-type") !== "audio/wav") return json({ error: "bad_sound" }, 400);
  if (!(await env.PER_TAB.limit({ key: sid })).success) return json({ error: "busy" }, 429);
  const sound = await readBody(request, MOST_SOUND);
  if (typeof sound === "number") return json({ error: "size" }, sound);
  const seconds = secondsOf(sound), { AI: ai } = env;
  if (!seconds) return json({ error: "bad_sound" }, 400);
  if (!ai) return json({ error: "later" }, 503);

  const most = speechCost(seconds);
  const work = async (): Promise<Response> => {
    const no = await reserve(env, most, now, who);
    if (no) return json(no, 429);
    const turn = new Turn({ calls: 0, ms: 0 }, new AbortController().signal);
    let reply: Response, trouble = false, full = false;
    try {
      const text = await turn.call(MOST_WAIT, most, async (signal) => ({ value: await transcribe(ai, sound, signal), units: most }));
      reply = json({ text: line(text, MOST_WISH).replace(/[.।]+$/, "") }); // nobody ends a wish with a full stop, but the model does
    } catch (error) {
      const { why } = failure(error);
      [trouble, full] = [true, why === "limit"];
      console.error("ask: speech:", why); // a code, never the message
      reply = full ? json({ error: why, again: midnight(now) }, 429) : json({ error: why }, 503);
    }
    await settle(env, now, most, turn, trouble, full, who);
    return reply;
  };
  // It goes on when the visitor leaves: the day's account must be put right
  const done = work().catch((error: unknown) => {
    if (noTable(error)) return json({ error: "off" }, 503);
    console.error("ask: speech:", error instanceof Error ? error.name : "unknown reason");
    return json({ error: "later" }, 503);
  });
  ctx?.waitUntil(done);
  return done;
}
