-- How many calls other programs have made today, on /mcp and /a2a together. One line for ever, no address and no word of a question.
-- "IF NOT EXISTS", because the owner may paste this into Cloudflare's console.
CREATE TABLE IF NOT EXISTS programs (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  day TEXT NOT NULL,                                                   -- 2026-12-25, in UTC like Cloudflare's own day
  calls INTEGER NOT NULL                                               -- about: one call in 50 adds 50
);
