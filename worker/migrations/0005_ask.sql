-- "Ask for a song": only counts, one line a day. No words, no addresses, no page loads.
-- "IF NOT EXISTS", because the owner may paste this into Cloudflare's console.
CREATE TABLE IF NOT EXISTS ask_days (
  day TEXT PRIMARY KEY,                                                -- 2026-12-25, in UTC like Cloudflare's own day
  units INTEGER NOT NULL DEFAULT 0,                                    -- thousandths of a unit (neuron), what is running now counts already
  asks INTEGER NOT NULL DEFAULT 0,                                     -- requests that a model worked on
  kept INTEGER NOT NULL DEFAULT 0,                                     -- wishes answered with a kept plan
  calls INTEGER NOT NULL DEFAULT 0,                                    -- calls of models
  failed INTEGER NOT NULL DEFAULT 0,                                   -- requests that a model or the time let down
  ms INTEGER NOT NULL DEFAULT 0,                                       -- time of all requests together
  aside INTEGER NOT NULL DEFAULT 0,                                    -- the part of "units" that is only set aside for answers that are running
  last INTEGER NOT NULL DEFAULT 0                                      -- when something was set aside last, milliseconds since 1970
);

-- A secret for each "week" of six days, made by the server itself. When it goes, nobody can tell any more which wish a line of ask_plans belonged to.
CREATE TABLE IF NOT EXISTS ask_keys (
  week INTEGER PRIMARY KEY,                                            -- times of six days since 1970
  key TEXT NOT NULL
);

-- What a model understood from a wish, for the next visitor with the same one. The wish itself is not here: "id" is a keyed hash of it,
-- and "body" can only be read with the wish in hand.
CREATE TABLE IF NOT EXISTS ask_plans (
  id TEXT PRIMARY KEY,
  week INTEGER NOT NULL,
  body TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ask_plans_week ON ask_plans (week);
