import { DAILY, hourly, JOBS, languageSongs, newSongs } from "./chart.ts";
import type { Env } from "./env.ts";
import { saveEvent } from "./event.ts";
import { cleanTries } from "./learn.ts";
import { json } from "./reply.ts";
import { status } from "./status.ts";
import { videos } from "./videos.ts";
import { saveWrong } from "./wrong.ts";

const wrongMethod = (allowed: string) => json({ error: "method" }, 405, { allow: allowed, "cache-control": "no-store" });

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === "/data/videos.json") return videos(request, env);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (pathname === "/api/event") return request.method === "POST" ? saveEvent(request, env) : wrongMethod("POST");
    if (pathname === "/api/wrong") return request.method === "POST" ? saveWrong(request, env) : wrongMethod("POST");
    if (pathname === "/api/new") {
      if (request.method !== "GET") return wrongMethod("GET");
      const chart = searchParams.get("chart");
      return chart === null ? newSongs(env) : languageSongs(env, chart, Number(searchParams.get("song")));
    }
    if (pathname === "/api/status") return request.method === "GET" ? status(env, JOBS) : wrongMethod("GET");
    if (pathname === "/api/health") {
      await env.DB.prepare("SELECT 1 FROM events LIMIT 1").first();
      return json({ ok: true });
    }
    return json({ error: "not_found" }, 404);
  },
  async scheduled(event, env) {
    await hourly(env, event.scheduledTime);
    if (new Date(event.scheduledTime).getUTCHours() === DAILY) await cleanTries(env, event.scheduledTime);
  },
} satisfies ExportedHandler<Env>;
