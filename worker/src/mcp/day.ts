// The most that all other programs together may ask in a day, on /mcp, on /a2a and for the card. Cloudflare gives the whole site 100,000 calls a day.
// It makes honest programs stop. It is no wall: Cloudflare counts a call that we turn away too (docs/AI.md, section 10).
import { dayOf, midnight } from "../ask/budget.ts";
import type { Env } from "../env.ts";
import { broke, refuse } from "./door.ts";

export const MOST_A_DAY = 20_000;
/** Only one call in so many is written down, and counts for all of them. A full day costs 400 of the 100,000 lines that the database may write, and the count is about 5% wrong */
export const EVERY = 50;
/** A server reads the count once a minute at most, so a little more than the most can get in */
const KEEP_MS = 60_000;

let seen = { day: "", calls: 0, at: 0 };
export function forgetDay() { seen = { day: "", calls: 0, at: 0 }; }

async function callsOf(day: string, now: number, env: Env): Promise<number> {
  const known = seen.day === day;
  if (known && seen.calls >= MOST_A_DAY) return seen.calls;
  const write = Math.random() * EVERY < 1;
  if (!write && known && now - seen.at < KEEP_MS) return seen.calls;
  const row = await (write
    ? env.DB.prepare("INSERT INTO programs (id, day, calls) VALUES (1, ?1, ?2) ON CONFLICT (id) DO UPDATE SET calls = CASE day WHEN ?1 THEN calls + ?2 ELSE ?2 END, day = ?1 RETURNING calls").bind(day, EVERY)
    : env.DB.prepare("SELECT calls FROM programs WHERE day = ?1").bind(day)).first<{ calls: number }>();
  seen = { day, calls: row?.calls ?? 0, at: now };
  return seen.calls;
}

/** null: come in. Without the table nobody comes in, because then nothing would stop them */
export async function dayIsFull(env: Env): Promise<Response | null> {
  const now = Date.now();
  try {
    if ((await callsOf(dayOf(now), now, env)) < MOST_A_DAY) return null;
  } catch (error) {
    return refuse(503, 503, broke(error));
  }
  return refuse(429, 429, "Other programs have used up their calls for today. Try again after 0:00 UTC", undefined, undefined, { "retry-after": String(Math.ceil((midnight(now) - now) / 1000)) });
}
