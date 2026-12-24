// GET /data/videos.json: a plain file, but YouTube lets us keep what it told us for 30 days only. After that nobody gets it, also if nobody deploys. Rule 12 of HANDOVER.md.
import { age, KEEP } from "../../site/src/videos.ts";
import type { Env } from "./env.ts";
import { json } from "./reply.ts";

export async function videos(request: Request, env: Env, now = Date.now()): Promise<Response> {
  const reply = await env.ASSETS.fetch(request);
  if (reply.status !== 200 || request.method !== "GET") return reply; // there is none, or the browser has it already and the page looks at its day
  const text = await reply.text();
  const made = /"made":\s*"([\d-]+)"/.exec(text.slice(0, 200))?.[1] ?? ""; // it stands in front of the long part
  return age({ made }, now) < KEEP ? new Response(text, reply) : json({ error: "old" }, 410);
}
