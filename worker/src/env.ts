export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  PER_TAB: RateLimit;
  PER_ADDRESS: RateLimit;
  /** Cloudflare's models, for "Ask for a song" */
  AI?: Ai;
  /** Only for tries. The lines with these names in site/src/ask/settings.ts count otherwise */
  ASK?: string;
  ASK_STEPS?: string;
  ASK_AGENTS?: string;
  ASK_MODEL?: string;
  ASK_MIC?: string;
  ASK_CARE?: string;
  /** "on" only at the test copy: a request may then ask the question of care.ts alone, with a model and a wording of its choice. Never at the live site */
  ASK_CARE_TRY?: string;
  /** Only for tries as well: mcp/settings.ts */
  MCP?: string;
  A2A?: string;
}
