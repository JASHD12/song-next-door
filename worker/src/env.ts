export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  PER_TAB: RateLimit;
  PER_ADDRESS: RateLimit;
}
