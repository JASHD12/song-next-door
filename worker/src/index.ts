import { answerWish, askIsOn, mayAsk } from "./ask/index.ts";
import { answerSpeech, micIsOn } from "./ask/speech.ts";
import { DAILY, hourly, JOBS, languageSongs, newSongs } from "./chart.ts";
import type { Env } from "./env.ts";
import { saveEvent } from "./event.ts";
import { cleanTries } from "./learn.ts";
import { a2aIsOn, agentCard, answerA2a } from "./mcp/a2a.ts";
import { answerMcp, mcpIsOn } from "./mcp/index.ts";
import { json } from "./reply.ts";
import { status } from "./status.ts";
import { videos } from "./videos.ts";
import { saveWrong } from "./wrong.ts";

const wrongMethod = (allowed: string) => json({ error: "method" }, 405, { allow: allowed, "cache-control": "no-store" });

export default {
  async fetch(request, env, ctx) {
    const { pathname, searchParams } = new URL(request.url);
    if (pathname === "/data/videos.json") return videos(request, env);
    // For other programs. Switched off, these are unknown addresses like any other
    if (pathname === "/mcp" && mcpIsOn(env)) return answerMcp(request, env);
    if (pathname === "/a2a" && a2aIsOn(env)) return answerA2a(request, env);
    if (pathname === "/.well-known/agent-card.json" && a2aIsOn(env)) return agentCard(request, env);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (pathname === "/api/event") return request.method === "POST" ? saveEvent(request, env) : wrongMethod("POST");
    if (pathname === "/api/wrong") return request.method === "POST" ? saveWrong(request, env) : wrongMethod("POST");
    // Switched off, it is an unknown address like any other
    if (pathname === "/api/ask" && askIsOn(env)) return request.method === "POST" ? answerWish(request, env, ctx) : request.method === "GET" ? mayAsk(env) : wrongMethod("GET, POST");
    if (pathname === "/api/ask/speech" && micIsOn(env)) return request.method === "POST" ? answerSpeech(request, env, ctx) : wrongMethod("POST");
    if (pathname === "/api/new") {
      if (request.method !== "GET") return wrongMethod("GET");
      return searchParams.has("chart") ? languageSongs() : newSongs(env);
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
