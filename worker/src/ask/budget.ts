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

/** Puts the dearest case on the day's account before a model is asked, in one statement, so that two visitors can't take the same rest. false: the day is used up */
export async function reserve(env: Env, units: number, now: number): Promise<boolean> {
  const most = MOST_UNITS * FINE, n = Math.ceil(units * FINE);
  if (n > most) return false;
  const row = await env.DB.prepare(`
    INSERT INTO ask_days (day, units, asks) VALUES (?1, ?2, 1)
    ON CONFLICT (day) DO UPDATE SET units = units + ?2, asks = asks + 1 WHERE units + ?2 <= ?3 RETURNING units
  `).bind(dayOf(now), n, most).first();
  return row !== null;
}

/** Puts the real cost in the place of the reserved one. full: Cloudflare itself says that the day is used up */
export async function settle(env: Env, now: number, reserved: number, turn: Turn, failed: boolean, full: boolean): Promise<void> {
  const back = Math.ceil(turn.units * FINE) - Math.ceil(reserved * FINE);
  await env.DB.prepare(`UPDATE ask_days SET units = MAX(units + ?2, ?3), calls = calls + ?4, failed = failed + ?5, ms = ms + ?6 WHERE day = ?1`)
    .bind(dayOf(now), back, full ? MOST_UNITS * FINE : 0, turn.calls, failed ? 1 : 0, turn.took()).run();
}

/** Is a table missing? Cloudflare's build does not make tables, the owner does: docs/AI.md. Until then the assistant stays off */
export const noTable = (error: unknown): boolean => /no such table/i.test(error instanceof Error ? error.message : "");

/** Percent of the day's units that are used up, today and yesterday, for /api/status. null: there is nothing to watch */
export async function used(env: Env, now: number): Promise<{ today: number; yesterday: number } | null> {
  try {
    const { results } = await env.DB.prepare("SELECT day, units FROM ask_days WHERE day >= ?").bind(dayOf(now - DAY)).all<{ day: string; units: number }>();
    const share = (at: number) => Math.round((results.find(({ day }) => day === dayOf(at))?.units ?? 0) / MOST_UNITS / FINE * 100);
    return { today: share(now), yesterday: share(now - DAY) };
  } catch (error) {
    if (noTable(error)) return null;
    throw error;
  }
}

export const countKept = (env: Env, now: number) =>
  env.DB.prepare("INSERT INTO ask_days (day, kept) VALUES (?, 1) ON CONFLICT (day) DO UPDATE SET kept = kept + 1").bind(dayOf(now)).run();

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
   * It ends in time also if the model does not listen to the signal.
   */
  async call<T>(most: number, dearest: number, run: (signal: AbortSignal) => Promise<{ value: T; units: number }>): Promise<T> {
    const ms = Math.min(most, MOST_MS - this.before.ms - this.took());
    if (this.left() <= 0 || ms < 200 || this.gone.aborted) throw new Failed("slow");
    this.calls++;
    const signal = AbortSignal.any([this.gone, AbortSignal.timeout(ms)]);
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
