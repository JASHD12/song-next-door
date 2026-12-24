// Videos that visitors called wrong, for npm run report. No network and no files here.
import type { SongFile } from "../site/src/types.ts";

export interface Reported { song_id: number; video: string; voices: number }

/** So many page loads must have named a video. One visitor alone may be wrong, or joking. */
export const VOICES = 2;

/** What to listen to, and the lines that take a wrong video out of the next list */
export function reported(all: Reported[], file: SongFile, known: Set<string>): string[] {
  // Some pages were open, or some apps old, when a wrong number of a song was corrected
  const moved = new Map(file.moved?.map(([old, now]) => [old, now]));
  const wrong = all.map((one) => ({ ...one, song_id: moved.get(one.song_id) ?? one.song_id }));
  const rows = new Map(file.songs.map((song) => [song[0], song]));
  const open = wrong.filter((w) => w.voices >= VOICES && !known.has(`${w.song_id} ${w.video}`)).sort((a, b) => b.voices - a.voices);
  if (!open.length) return ["No video was called wrong by several visitors."];
  return [
    `${open.length} ${open.length === 1 ? "video was" : "videos were"} called wrong by several visitors. Listen to each. If it is wrong, copy its last line into tools/wrong-videos.tsv:`,
    ...open.flatMap(({ song_id, video, voices }) => {
      const song = rows.get(song_id), name = song ? `${song[1]} (${song[3].map((k) => file.singers[k]).join(", ")})` : "a song that we no longer have";
      return ["", `${name}, ${voices} visitors: https://www.youtube.com/watch?v=${video}`, `${song_id}\t${video}\t${song?.[1] ?? ""}`];
    }),
  ];
}
