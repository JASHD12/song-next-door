// Which engine made which data. "npm run report" judges each engine alone. After every "make -C engine site", add the new
// version (site/public/data/version.json). Give it the same name as before if only the data is newer and the engine is not.
export const ENGINES: Record<string, string> = {
  bd153cd3b3: "engine 1, plays and fixed clues",
  "3895d7bb42": "engine 2, learned clues for chart songs",
  "cd06084581": "engine 2, learned clues for chart songs", // one title mended
  "17e7869f99": "engine 2, learned clues for chart songs", // 449 songs corrected: number, film, year or title
  "30afcf84fc": "engine 2, with international songs", // Indian songs have the same lists as before
  "8e4c2f0e4a": "engine 2, with international songs", // 68 old recordings with their own year, 7 with an unknown one; all lists as before
  "9cd1361648": "engine 2, with international songs", // facts of 160 songs: singers, years, 18 numbers, languages; all lists as before
};
