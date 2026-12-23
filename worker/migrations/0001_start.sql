-- What visitors tapped. No names, no internet addresses, no cookies.
CREATE TABLE events (
  id INTEGER PRIMARY KEY,
  sid TEXT NOT NULL,                                                   -- random number of one page load
  kind TEXT NOT NULL CHECK (kind IN ('like', 'skip', 'clip', 'open')),
  from_id INTEGER NOT NULL,                                            -- song on screen (Apple song number)
  to_id INTEGER NOT NULL,                                              -- song on the card
  card INTEGER NOT NULL CHECK (card BETWEEN 1 AND 5),                  -- place on the page, 1 is the large card
  src TEXT NOT NULL CHECK (src IN ('engine', 'new', 'popular')),       -- why the card was there
  version TEXT NOT NULL,                                               -- data version the page used
  at INTEGER NOT NULL,                                                 -- milliseconds since 1970
  UNIQUE (sid, to_id, kind)                                            -- one vote per page load, song and kind
);
CREATE INDEX events_at ON events (at);

-- Songs seen on Apple's India chart, written the way Apple writes them. The browser turns them into rows (section 8.2 of HANDOVER.md).
CREATE TABLE new_songs (
  id INTEGER PRIMARY KEY,                                              -- Apple song number
  title TEXT NOT NULL,
  credit TEXT NOT NULL,
  album TEXT NOT NULL,
  year INTEGER NOT NULL,
  genre TEXT NOT NULL,
  explicit INTEGER NOT NULL,
  place INTEGER NOT NULL,                                              -- newest place on the chart, 1 is the top
  first_seen INTEGER NOT NULL,                                         -- milliseconds since 1970
  last_seen INTEGER NOT NULL
);
CREATE INDEX new_songs_last ON new_songs (last_seen);
