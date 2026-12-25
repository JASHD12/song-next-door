import { applyD1Migrations } from "cloudflare:test";
import { env as rawEnv } from "cloudflare:workers";
import type { Env } from "../src/env.ts";
import { reread } from "../src/chart.ts";
import { forget } from "../src/status.ts";
import worker from "../src/index.ts";

export const env = rawEnv as unknown as Env & { TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
export const HOME = "https://x.test";

/** Empty tables, whatever the test before left behind. */
export async function freshTables() {
  reread();
  forget();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await env.DB.batch(["events", "new_songs", "chart_songs", "wrong_videos", "jobs", "hours", "ask_days", "ask_keys", "ask_plans", "programs"].map((table) => env.DB.prepare(`DELETE FROM ${table}`)));
}

export const call = (path: string, init?: RequestInit, with_: Env = env) =>
  worker.fetch(new Request(HOME + path, init) as Parameters<typeof worker.fetch>[0], with_, { waitUntil: () => {} } as unknown as ExecutionContext);

/** A server whose database is broken. */
export const broken: Env = {
  ASSETS: env.ASSETS, PER_TAB: env.PER_TAB, PER_ADDRESS: env.PER_ADDRESS,
  DB: { prepare: () => { throw new Error("no such table"); } } as unknown as D1Database,
};

export const rows = async <T>(sql: string) => (await env.DB.prepare(sql).all<T>()).results;
