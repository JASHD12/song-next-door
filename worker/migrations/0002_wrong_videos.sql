-- Videos that visitors called wrong for a song. "npm run report" lists those that several visitors named.
CREATE TABLE wrong_videos (
  id INTEGER PRIMARY KEY,
  sid TEXT NOT NULL,                                                   -- random number of one page load
  song_id INTEGER NOT NULL,                                            -- Apple song number
  video TEXT NOT NULL,                                                 -- the video's number at YouTube
  at INTEGER NOT NULL,                                                 -- milliseconds since 1970
  UNIQUE (sid, song_id, video)                                         -- one voice per page load
);
CREATE INDEX wrong_videos_at ON wrong_videos (at);
