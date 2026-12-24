// The tables of library.db, and the way from an older database to today's. Section 5 of HANDOVER-APP.md.
import type { SQLiteDatabase } from "expo-sqlite";

/**
 * Step 1 makes the tables. Whoever changes them adds one more step at the end.
 * A step that was in a released app never changes again: there are phones that have it behind them.
 * PRAGMA user_version counts the steps that a database has behind it. released.test.ts keeps one database of every version.
 */
export const STEPS = [
  `CREATE TABLE songs (key TEXT PRIMARY KEY, title TEXT NOT NULL, singers TEXT NOT NULL, film TEXT NOT NULL, year INTEGER NOT NULL, language TEXT NOT NULL);
  CREATE TABLE likes (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
  CREATE TABLE skips (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
  CREATE TABLE history (key TEXT PRIMARY KEY REFERENCES songs (key), at INTEGER NOT NULL);
  CREATE TABLE playlists (id INTEGER PRIMARY KEY, name TEXT NOT NULL, made INTEGER NOT NULL);
  CREATE TABLE playlist_songs (playlist INTEGER NOT NULL REFERENCES playlists (id) ON DELETE CASCADE, key TEXT NOT NULL REFERENCES songs (key), place INTEGER NOT NULL, PRIMARY KEY (playlist, key));
  CREATE TABLE settings (name TEXT PRIMARY KEY, value TEXT NOT NULL);
  -- Without it, SQLite reads all of playlist_songs for each song that is deleted: a second for a long playlist, on a fast computer
  CREATE INDEX playlist_songs_key ON playlist_songs (key);`,
];

/** A newer app made this database. Nothing was done to it */
export class Newer extends Error {}

/** Looks if a database is sound, takes the steps that it does not have behind it yet, each all or nothing, and switches its rules on */
export async function prepare(db: SQLiteDatabase, steps: readonly string[] = STEPS): Promise<void> {
  const done = (await db.getFirstAsync<{ user_version: number }>("PRAGMA user_version"))?.user_version ?? 0;
  if (done > steps.length) throw new Newer(`The database is of version ${done}, and this app knows ${steps.length}`);
  // Damage would otherwise show only when somebody opens the page that needs the damaged part
  const sound = (await db.getFirstAsync<{ quick_check: string }>("PRAGMA quick_check(1)"))?.quick_check;
  if (sound !== "ok") throw new Error(`malformed: ${sound}`);
  // A step may have to build a table anew, and that works only without foreign keys. SQLite ignores this line inside a transaction
  await db.execAsync("PRAGMA foreign_keys = OFF");
  for (const [n, step] of steps.entries()) {
    if (n < done) continue;
    await db.withTransactionAsync(async () => {
      await db.execAsync(step);
      await db.execAsync(`PRAGMA user_version = ${n + 1}`);
    });
  }
  await db.execAsync("PRAGMA foreign_keys = ON");
}
