// What a turn and a day may cost. Cloudflare gives 10,000 units a day for nothing and answers with an error after that. We stop before.
import { MOST_CALLS, MOST_MS } from "../../../site/src/ask/shapes.ts";
import type { Env } from "../env.ts";
import { Failed, failure } from "./models.ts";

export const MOST_UNITS = 9000; // a day
const FINE = 1000; // the table counts thousandths
const DAY = 86_400_000;

export const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);
/** When Cloudflare's day ends: 0:00 UTC, half past five in the morning in India */
export const midnight = (now: number): number => (Math.floor(now / DAY) + 1) * DAY;

/** Is open at once when a day begins, and is added every hour, bit by bit. What is not used stays for later, so the evening in India finds more */
export const AN_HOUR = MOST_UNITS / 24;
/** What one address may use in an hour, about 7 wishes, or 4 for a mood. While much is left over it is a quarter of that instead: many phones in India share an address */
export const A_THIRD = AN_HOUR / 3;
/** Units for a minute of speech: @cf/openai/whisper-large-v3-turbo, read on 29 December 2026 at developers.cloudflare.com/workers-ai/platform/pricing */
const SPEECH_MINUTE = 46.63;
/** A spoken wish of 5 seconds: 3.9 units, of 10 seconds, the most that we take: 7.8. It is paid from the same shares of an hour and an address as wishes */
export const speechCost = (seconds: number): number => seconds / 60 * SPEECH_MINUTE;
const HOUR = DAY / 24;
const RUNS = 30_000; // ms. Longer than any answer takes (MOST_MS), so what is still set aside after that belongs to a server that died

/** So many units of the day may be used up by now */
export const openAt = (now: number): number => Math.min(MOST_UNITS, AN_HOUR + (now % DAY) / HOUR * AN_HOUR);

/**
 * What each address has used, in the memory of this server only: never in the database, never in a log. It shrinks by its share an hour, and at nothing
 * the address is forgotten. Cloudflare runs several servers, and each counts for itself, so this slows a script down and does not stop a crowd.
 */
interface Part { units: number; aside: number; at: number; /** units that it forgets in an hour */ share: number }
const parts = new Map<string, Part>();
/**
 * `homeOf` gives the first four parts of an IPv6 address: a home, or one phone in an Indian mobile network. A rented server can own a whole network, 65,536 of
 * them, so the first three parts are counted too. That may be many phones, so they get twice as much, and half of what is left over instead of a quarter.
 */
const networkOf = (who: string): string => (who.includes(":") ? `${who.split(":").slice(0, 3).join(":")}::` : "");
const NETWORK = 2 * A_THIRD;
function partOf(who: string, now: number, share = A_THIRD): Part {
  for (const [key, p] of parts) {
    p.units = Math.max(p.aside, p.units - Math.max(0, now - p.at) / HOUR * p.share);
    p.at = now;
    if (p.units <= 0) parts.delete(key);
  }
  const mine = parts.get(who) ?? { units: 0, aside: 0, at: now, share };
  parts.set(who, mine);
  return mine;
}

/** Why not, for the page. busy: only running answers are in the way, so again in a moment. limit: not before `again` */
export interface No { error: "limit" | "busy"; again: number }
const BUSY: No = { error: "busy", again: 0 };

/** Is there room for so many units, once the running answers have given back what they do not need? used: by one address, network: by its IPv6 network. One line is read */
async function room(env: Env, units: number, now: number, used = 0, network = 0): Promise<No | null> {
  const day = await env.DB.prepare("SELECT units, aside, last FROM ask_days WHERE day = ?").bind(dayOf(now)).first<{ units: number; aside: number; last: number }>();
  const gone = day ? (day.units - (day.last > now - RUNS ? day.aside : 0)) / FINE : 0, need = gone + units, open = openAt(now);
  if (need > MOST_UNITS) return { error: "limit", again: midnight(now) };
  if (need > open) return { error: "limit", again: midnight(now) - DAY + Math.ceil((need - AN_HOUR) / AN_HOUR * HOUR) };
  if (used + units > Math.max(A_THIRD, (open - gone) / 4)) return { error: "limit", again: now + Math.ceil((used + units - A_THIRD) / A_THIRD * HOUR) };
  if (network + units > Math.max(NETWORK, (open - gone) / 2)) return { error: "limit", again: now + Math.ceil((network + units - NETWORK) / NETWORK * HOUR) };
  return null;
}
/** The same for somebody who has not asked yet */
export const roomFor = async (env: Env, units: number, now: number): Promise<number> => (await room(env, units, now))?.again ?? 0;

/**
 * Puts the dearest case on the day's account before a model is asked, in one statement, so that two visitors can't take the same rest.
 * who: the address, only for `parts`. null: go on
 */
export async function reserve(env: Env, units: number, now: number, who: string): Promise<No | null> {
  const n = Math.ceil(units * FINE), name = networkOf(who), mine = partOf(who, now), net = name ? partOf(name, now, NETWORK) : null;
  const before = mine.units, running = mine.aside, wide = net?.units ?? 0, wideRunning = net?.aside ?? 0;
  // Before anything is waited for, so that two requests of one address see each other
  for (const p of [mine, net]) if (p) { p.units += units; p.aside += units; }
  let row: unknown = null;
  try {
    // The database hears numbers, not whose they are
    row = await env.DB.prepare(`
      INSERT INTO ask_days (day, units, asks, aside, last) VALUES (?1, ?2, 1, ?2, ?4)
      ON CONFLICT (day) DO UPDATE SET units = units + ?2, asks = asks + 1, aside = CASE WHEN last > ?4 - ${RUNS} THEN aside ELSE 0 END + ?2, last = MAX(last, ?4)
      WHERE units + ?2 <= ?3 AND ?5 + ?2 <= MAX(?6, (?3 - units) / 4) AND ?7 + ?2 <= MAX(?8, (?3 - units) / 2) RETURNING units
    `).bind(dayOf(now), n, Math.floor(openAt(now) * FINE), now, Math.floor(before * FINE), A_THIRD * FINE, Math.floor(wide * FINE), NETWORK * FINE).first();
  } finally {
    if (row === null) for (const p of [mine, net]) if (p) giveBack(p, units, 0);
  }
  return row === null ? (await room(env, units, now, before - running, wide - wideRunning)) ?? BUSY : null;
}
const giveBack = (p: { units: number; aside: number }, reserved: number, cost: number) => {
  p.units = Math.max(0, p.units - reserved + cost);
  p.aside = Math.max(0, p.aside - reserved);
};

/** Puts the real cost in the place of the reserved one. full: Cloudflare itself says that the day is used up. It stays so when others that are running give theirs back */
export async function settle(env: Env, now: number, reserved: number, turn: Turn, failed: boolean, full: boolean, who: string): Promise<void> {
  const n = Math.ceil(reserved * FINE), all = [parts.get(who), parts.get(networkOf(who))];
  for (const p of all) if (p) giveBack(p, reserved, turn.units);
  await env.DB.prepare(`
    UPDATE ask_days SET units = MAX(units - ?2 + ?3, CASE WHEN ?4 THEN ?5 + MAX(0, aside - ?2) ELSE 0 END), aside = MAX(0, aside - ?2),
      calls = calls + ?6, failed = failed + ?7, ms = ms + ?8 WHERE day = ?1
  `).bind(dayOf(now), n, Math.ceil(turn.units * FINE), full ? 1 : 0, MOST_UNITS * FINE, turn.calls, failed ? 1 : 0, turn.took()).run();
}

/** Is a table missing? Cloudflare's build does not make tables, the owner does: docs/AI.md. Until then the assistant stays off */
export const noTable = (error: unknown): boolean => /no such table/i.test(error instanceof Error ? error.message : "");

/** Percent of the day's units that are used up, today and yesterday, for /api/status. null: there is nothing to watch */
export async function used(env: Env, now: number): Promise<{ today: number; yesterday: number } | null> {
  try {
    const { results } = await env.DB.prepare("SELECT day, units FROM ask_days WHERE day >= ?").bind(dayOf(now - DAY)).all<{ day: string; units: number }>();
    const share = (at: number) => Math.min(100, Math.round((results.find(({ day }) => day === dayOf(at))?.units ?? 0) / MOST_UNITS / FINE * 100));
    return { today: share(now), yesterday: share(now - DAY) };
  } catch (error) {
    if (noTable(error)) return null;
    throw error;
  }
}

/** One in so many answers from a kept plan is written down, and counts for all of them. Else a script with one wish could use up the lines that the whole site may write in a day */
const TENTH = 10;
export async function countKept(env: Env, now: number): Promise<void> {
  if (Math.random() * TENTH >= 1) return;
  await env.DB.prepare("INSERT INTO ask_days (day, kept) VALUES (?1, ?2) ON CONFLICT (day) DO UPDATE SET kept = kept + ?2").bind(dayOf(now), TENTH).run();
}

/** Counts the calls and the time of one turn, both requests together, and stops it. */
export class Turn {
  units = 0;
  calls = 0;
  private readonly before: { calls: number; ms: number };
  private readonly began = Date.now();
  private readonly gone: AbortSignal;

  /** before: what the first request has used. gone: the visitor has left */
  constructor(before: { calls: number; ms: number }, gone: AbortSignal) {
    this.before = before;
    this.gone = gone;
  }

  left = (): number => MOST_CALLS - this.before.calls - this.calls;
  took = (): number => Date.now() - this.began;

  /**
   * One call of a model, with a time limit of its own. dearest: what counts if it does not come back, because then nobody tells us the cost.
   * It ends in time also if the model does not listen to the signal. drop: another call was faster. That counts like a call that did not come back.
   */
  async call<T>(most: number, dearest: number, run: (signal: AbortSignal) => Promise<{ value: T; units: number }>, drop?: AbortSignal): Promise<T> {
    const ms = Math.min(most, MOST_MS - this.before.ms - this.took());
    if (this.left() <= 0 || ms < 200 || this.gone.aborted) throw new Failed("slow");
    this.calls++;
    const signal = AbortSignal.any([this.gone, AbortSignal.timeout(ms), ...(drop ? [drop] : [])]);
    try {
      const { value, units } = await Promise.race([run(signal), new Promise<never>((_, no) => signal.addEventListener("abort", () => no(new Failed("slow")), { once: true }))]);
      this.units += units;
      return value;
    } catch (error) {
      const why = failure(error);
      if (why.why === "slow") this.units += dearest;
      throw why;
    }
  }
}
