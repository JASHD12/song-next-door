import { hourly, languageSongs, newSongs } from "./chart.ts";
import type { Env } from "./env.ts";
import { saveEvent } from "./event.ts";
import { json } from "./reply.ts";

const wrongMethod = (allowed: string) => json({ error: "method" }, 405, { allow: allowed, "cache-control": "no-store" });

export default {
  async fetch(request, env) {
    const { pathname, searchParams } = new URL(request.url);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (pathname === "/api/event") return request.method === "POST" ? saveEvent(request, env) : wrongMethod("POST");
    if (pathname === "/api/new") {
      if (request.method !== "GET") return wrongMethod("GET");
      const chart = searchParams.get("chart");
      return chart === null ? newSongs(env) : languageSongs(env, chart, Number(searchParams.get("song")));
    }
    if (pathname === "/api/health") {
      await env.DB.prepare("SELECT 1 FROM events LIMIT 1").first();
      return json({ ok: true });
    }
    return json({ error: "not_found" }, 404);
  },
  async scheduled(event, env) {
    await hourly(env, event.scheduledTime);
  },
} satisfies ExportedHandler<Env>;
