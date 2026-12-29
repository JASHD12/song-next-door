// GET /api/status: if the timed jobs work, in times and counts. Everybody may read it, so nothing in it is about a visitor. Section 8.6 of HANDOVER.md.
// The watchman (tools/watch.ts) reads it. The numbers are made once an hour, so a call reads about 350 small rows, however many votes there are.
import { used } from "./ask/budget.ts";
import { askIsOn } from "./ask/index.ts";
import type { Env } from "./env.ts";
import { learns } from "./learn.ts";
import { json } from "./reply.ts";

const HOUR = 3_600_000;
const DAY = 24; // hours
const KEEP = 14 * DAY; // hours that are kept, and shown
const STEP = 10; // votes of an hour are shown rounded down to tens: a single visitor cannot be seen in them
const ROWS_PER_TAP = 3; // one vote or report writes itself and two places in the indexes. With LEARN on, some votes write one row more
const ROWS_PER_DAY = 100_000; // what Cloudflare's free plan lets the database write in a day, from midnight UTC
const REST = 5 * 60_000;

export interface Job { first: number; tried: number; good: number; error: string }
type Row = Job & { name: string; wrote: number };

let last: { db: D1Database; until: number; body: object } | null = null;
/** The next call reads the database again. */
export const forget = (): void => { last = null; };

const reason = (error: unknown) => error instanceof Error ? error.message : "unknown reason";

/** Writes down how a job went. error: a short code, "" if it went well. A job never fails because of this. */
export async function note(env: Env, name: string, now: number, error: string, wrote: number): Promise<void> {
  try {
    await env.DB.prepare(`
      INSERT INTO jobs (name, first, tried, good, error, wrote) VALUES (?1, ?2, ?2, CASE ?3 WHEN '' THEN ?2 ELSE 0 END, ?3, ?4)
      ON CONFLICT (name) DO UPDATE SET tried = ?2, good = CASE ?3 WHEN '' THEN ?2 ELSE good END, error = ?3, wrote = ?4
    `).bind(name, now, error, wrote).run();
    forget();
  } catch (problem) {
    console.error(`job ${name} not noted:`, reason(problem));
  }
}

/** Counts the votes of every full hour since the last count. An hour without votes gets a 0. */
export async function countHours(env: Env, now: number): Promise<void> {
  const hour = Math.floor(now / HOUR);
  try {
    const [counted] = await env.DB.batch([
      env.DB.prepare(`
        WITH RECURSIVE todo (n) AS (
          SELECT max(coalesce((SELECT max(hour) + 1 FROM hours), ?1 - 1), ?1 - ?2) UNION ALL SELECT n + 1 FROM todo WHERE n + 1 < ?1
        )
        INSERT OR IGNORE INTO hours (hour, votes, reports)
        SELECT n, (SELECT count(*) FROM events WHERE at >= n * ${HOUR} AND at < (n + 1) * ${HOUR}), (SELECT count(*) FROM wrong_videos WHERE at >= n * ${HOUR} AND at < (n + 1) * ${HOUR})
        FROM todo WHERE n < ?1
      `).bind(hour, KEEP),
      env.DB.prepare("DELETE FROM hours WHERE hour < ?").bind(hour - KEEP),
    ]);
    await note(env, "count", now, "", counted?.meta.rows_written ?? 0);
  } catch (problem) {
    console.error("votes not counted:", reason(problem));
    await note(env, "count", now, "save", 0);
  }
}

/** What the database wrote on the day that begins at this hour, in percent of what it may write */
function share(rowsPerTap: number, day: number, hours: { hour: number; votes: number; reports: number }[], jobs: Row[]): number {
  const inDay = (hour: number) => hour >= day && hour < day + DAY;
  const taps = hours.reduce((sum, { hour, votes, reports }) => inDay(hour) ? sum + votes + reports : sum, 0);
  const wrote = jobs.reduce((sum, { tried, wrote }) => inDay(tried / HOUR) ? sum + wrote : sum, 0); // each job but "count" runs once a day
  return Math.round((taps * rowsPerTap + wrote) / ROWS_PER_DAY * 100);
}

/** names: the charts that should be there, "top" and each language */
export async function status(env: Env, names: string[], now = Date.now()): Promise<Response> {
  const headers = { "cache-control": "public, max-age=300" };
  if (last?.db === env.DB && now < last.until) return json(last.body, 200, headers);
  try {
    const [found, counted] = await env.DB.batch([
      env.DB.prepare("SELECT name, first, tried, good, error, wrote FROM jobs"),
      env.DB.prepare("SELECT hour, votes, reports FROM hours ORDER BY hour DESC LIMIT ?").bind(KEEP),
    ]);
    const jobs = (found?.results ?? []) as Row[];
    const hours = ((counted?.results ?? []) as { hour: number; votes: number; reports: number }[]).reverse();
    const today = Math.floor(now / HOUR / DAY) * DAY;
    const rowsPerTap = ROWS_PER_TAP + (learns(env) ? 1 : 0);
    const charts = Object.fromEntries(names.map((name) => {
      const job = jobs.find((other) => other.name === name);
      return [name, job ? { good: job.good, tried: job.tried, error: job.error } : null];
    }));
    const body = {
      since: jobs.length ? Math.min(...jobs.map(({ first }) => first)) : null,
      counted: jobs.find(({ name }) => name === "count")?.good || null,
      charts,
      // In percent. null: the assistant is off, so there is nothing to watch.
      limits: { database: { today: share(rowsPerTap, today, hours, jobs), yesterday: share(rowsPerTap, today - DAY, hours, jobs) }, assistant: askIsOn(env) ? await used(env, now) : null },
      votes: { from: (hours[0]?.hour ?? 0) * HOUR, step: STEP, hours: hours.map(({ votes }) => Math.floor(votes / STEP) * STEP) },
    };
    last = { db: env.DB, until: now + REST, body };
    return json(body, 200, headers);
  } catch (problem) {
    console.error("status not read:", reason(problem));
    return json({ error: /no such table/i.test(reason(problem)) ? "tables" : "later" }, 503);
  }
}
