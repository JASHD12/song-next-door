// The shape of the files that engine/ writes into site/public/data/. Section 5 of HANDOVER.md explains them.

/** [Apple song number, title, film (place in films, or -1), singers (places in singers, main one first), year (0: unknown), language, explicit] */
export type SongRow = [id: number, title: string, film: number, singers: number[], year: number, language: string, explicit: 0 | 1];

/** songs.json */
export interface SongFile {
  version: string;
  /** Day the file was made, 2026-12-23 */
  made: string;
  /** Code -> name, the language with most songs first. "" is "Other". */
  languages: Record<string, string>;
  /** [name, 1 if it is surely a film, 0 if it may be an album] */
  films: [name: string, film: 0 | 1][];
  singers: string[];
  /** Places in `singers` of people who mainly compose. They are named after the singers. */
  music: number[];
  /** Best known first. A song's place in this list is its row number everywhere else. */
  songs: SongRow[];
}

/** 0 often played with it, 1 same film or album, 2 shares a singer, 3 fans of one singer play the other, 4 popular in the language, 5 a guess */
export type Reason = 0 | 1 | 2 | 3 | 4 | 5;

/** next/<n>.json: Apple song number -> its best next songs, best first */
export type NextFile = Record<string, [row: number, score: number, reason: Reason][]>;

/** One song of GET /api/new, written the way Apple writes it */
export interface ChartSong {
  id: number;
  title: string;
  credit: string;
  album: string;
  year: number;
  genre: string;
  explicit: boolean;
}
