// Songs that had a wrong Apple number: `moved` in songs.json. What the listener kept under the old number goes to the right one.
import type { SQLiteDatabase } from "expo-sqlite";

/** Changes the numbers in all tables. false: there were none of them. If both numbers of a song were there, it stays once, where the right one was */
export async function renumber(db: SQLiteDatabase, moved: ReadonlyMap<number, number>): Promise<boolean> {
  const there = new Set((await db.getAllAsync<{ key: string }>("SELECT key FROM songs WHERE key LIKE 'a:%'")).map(({ key }) => key));
  const pairs = [...moved].map(([old, now]) => [`a:${old}`, `a:${now}`]).filter(([old]) => old !== undefined && there.has(old));
  if (!pairs.length) return false;
  const [json, old] = [JSON.stringify(pairs), JSON.stringify(pairs.map(([key]) => key))];
  const now = (table: string) => `(SELECT value ->> 1 FROM json_each(?) WHERE value ->> 0 = ${table}.key)`; // json_each has a "key" too
  const gone = "key IN (SELECT value FROM json_each(?))";
  await db.withTransactionAsync(async () => {
    await db.runAsync(`INSERT OR IGNORE INTO songs SELECT ${now("songs")}, title, singers, film, year, language FROM songs WHERE ${gone}`, json, old);
    for (const table of ["likes", "skips", "history", "playlist_songs"]) {
      await db.runAsync(`UPDATE OR IGNORE ${table} SET key = ${now(table)} WHERE ${gone}`, json, old);
      await db.runAsync(`DELETE FROM ${table} WHERE ${gone}`, old); // both were there
    }
    await db.runAsync(`DELETE FROM songs WHERE ${gone}`, old);
    // Where one of two went, the places of the others move up
    for (const { playlist } of await db.getAllAsync<{ playlist: number }>("SELECT playlist FROM playlist_songs GROUP BY playlist HAVING max(place) >= count(*)")) {
      const keys = await db.getAllAsync<{ key: string }>("SELECT key FROM playlist_songs WHERE playlist = ? ORDER BY place", playlist);
      for (const [place, { key }] of keys.entries()) await db.runAsync("UPDATE playlist_songs SET place = ? WHERE playlist = ? AND key = ?", place, playlist, key);
    }
  });
  return true;
}
