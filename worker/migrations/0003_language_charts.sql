-- Songs seen on Apple's chart of one language, written the way Apple writes them. A song may be on two charts.
CREATE TABLE chart_songs (
  chart TEXT NOT NULL,                                                 -- our code of the language, as in songs.json
  id INTEGER NOT NULL,                                                 -- Apple song number
  title TEXT NOT NULL,
  credit TEXT NOT NULL,
  album TEXT NOT NULL,
  year INTEGER NOT NULL,
  genre TEXT NOT NULL,
  explicit INTEGER NOT NULL,
  place INTEGER NOT NULL,                                              -- newest place on the chart, 1 is the top
  first_seen INTEGER NOT NULL,                                         -- milliseconds since 1970
  last_seen INTEGER NOT NULL,
  PRIMARY KEY (chart, id)
);
