-- What GET /api/status tells. Counts and times only, nothing about a visitor. Section 8.6 of HANDOVER.md.
-- "IF NOT EXISTS", because the owner may paste this into Cloudflare's console before or after the code is online.
CREATE TABLE IF NOT EXISTS jobs (
  name TEXT PRIMARY KEY,                                               -- "top" for the Top 100, our code of a language, or "count" for the counting of each hour
  first INTEGER NOT NULL,                                              -- first try, milliseconds since 1970
  tried INTEGER NOT NULL,                                              -- newest try
  good INTEGER NOT NULL,                                               -- newest success, 0 if there was none
  error TEXT NOT NULL,                                                 -- short code of the newest try, empty if it went well
  wrote INTEGER NOT NULL                                               -- rows that the newest try wrote or deleted
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS hours (
  hour INTEGER PRIMARY KEY,                                            -- hours since 1970
  votes INTEGER NOT NULL,                                              -- taps on cards in this hour
  reports INTEGER NOT NULL                                             -- reports of wrong videos in this hour
);
