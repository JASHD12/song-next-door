import { applyD1Migrations } from "cloudflare:test";
import { env as rawEnv } from "cloudflare:workers";
import { beforeEach, expect, it } from "vitest";
import type { Env } from "../src/env.ts";
import worker from "../src/index.ts";

const env = rawEnv as unknown as Env & { TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1] };
const call = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://x.test${path}`, init) as Parameters<typeof worker.fetch>[0], env, {} as ExecutionContext);

beforeEach(async () => { await applyD1Migrations(env.DB, env.TEST_MIGRATIONS); });

it("the server runs, reaches its database and has both rate limits", async () => {
  expect(await (await call("/api/health")).json()).toEqual({ ok: true });
  expect((await env.PER_TAB.limit({ key: "a" })).success).toBe(true);
  expect((await env.PER_ADDRESS.limit({ key: "b" })).success).toBe(true);
});

it("an unknown address under /api/ is a 404 in JSON", async () => {
  const reply = await call("/api/nothing");
  expect(reply.status).toBe(404);
  expect(await reply.json()).toEqual({ error: "not_found" });
});
