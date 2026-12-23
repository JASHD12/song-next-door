import type { Env } from "./env.ts";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (pathname === "/api/health") {
      await env.DB.prepare("SELECT 1 FROM events LIMIT 1").first();
      return json({ ok: true });
    }
    // NEXT (step 5): POST /api/event and GET /api/new. See HANDOVER.md.
    return json({ error: "not_found" }, 404);
  },
  async scheduled(_event, _env) {
    // NEXT (step 5): read Apple's India chart, keep the new songs, delete old events.
  },
} satisfies ExportedHandler<Env>;
