// The listener's library on this phone: likes, skips, history, playlists and settings. Section 5 of HANDOVER-APP.md.
import { openDatabaseAsync, type SQLiteDatabase } from "expo-sqlite";
import type { Kept, Key, Playlist, Setting, Store } from "../contracts.ts";
import { setAside } from "./aside.ts";
import { renumber } from "./moved.ts";
import { readLibrary, writeLibrary } from "./save.ts";
import { Newer, prepare } from "./tables.ts";

const HISTORY = 200; // songs
const SKIPS = 30 * 24 * 60 * 60 * 1000; // 30 days
/** A phone sets its clock back by a few seconds now and then. More than this, and the clock was wrong */
const AHEAD = 60 * 1000;
/** The watchers do not hear of these. The place in the queue is kept every ten seconds while a song plays, only the player reads it, and each time every list would be drawn again */
const QUIET: Setting[] = ["player"];

/** Songs that nothing points to any more */
const LOOSE = `DELETE FROM songs WHERE ${["likes", "skips", "history", "playlist_songs"].map((table) => `NOT EXISTS (SELECT 1 FROM ${table} WHERE ${table}.key = songs.key)`).join(" AND ")}`;
const PLAYLISTS = "SELECT id, name, made, (SELECT count(*) FROM playlist_songs WHERE playlist = id) AS count FROM playlists";

/** A row of `songs`: the singers are a JSON list */
type Row = Omit<Kept, "singers"> & { singers: string };

class PhoneStore implements Store {
  /** Copies of two tables, for the answers that cannot wait */
  private liked = new Set<Key>();
  private settings = new Map<Setting, string>();
  private readonly watchers = new Set<() => void>();
  private line: Promise<unknown> = Promise.resolve();
  /** Numbers that songs had by mistake, and their numbers now */
  private moved: ReadonlyMap<number, number> = new Map();

  constructor(private readonly db: SQLiteDatabase, private readonly now: () => number, readonly trouble: Store["trouble"]) {}

  /** Reads the copies, and tidies up. At the start, and after a restore */
  async refresh(): Promise<void> {
    this.liked = new Set((await this.db.getAllAsync<{ key: Key }>("SELECT key FROM likes")).map(({ key }) => key));
    const no = this.settings.get("send") === "no"; // perhaps it could not be written
    this.settings = new Map((await this.db.getAllAsync<{ name: Setting; value: string }>("SELECT name, value FROM settings")).map(({ name, value }) => [name, value]));
    if (no) this.settings.set("send", "no");
    // A full phone may refuse this. Then it waits for the next change
    await this.db.withTransactionAsync(() => this.tidy(this.now())).catch(() => {});
  }

  watch(tell: () => void): () => void {
    const mine = () => tell(); // the same function may watch twice
    this.watchers.add(mine);
    return () => { this.watchers.delete(mine); };
  }

  isLiked(key: Key): boolean { return this.liked.has(key); }
  setting(name: Setting): string | undefined { return this.settings.get(name); }

  set(name: Setting, value: string | null): Promise<void> {
    if (name === "send" && value === "no") return this.no();
    const told = !QUIET.includes(name);
    return value === null
      ? this.change(() => this.run("DELETE FROM settings WHERE name = ?", name), () => this.settings.delete(name), told)
      : this.change(() => this.run("INSERT OR REPLACE INTO settings VALUES (?, ?)", name, value), () => this.settings.set(name, value), told);
  }

  /** Nothing more is sent after a no. So it counts at once, and until the app ends even if a full phone cannot write it */
  private no(): Promise<void> {
    const remember = () => { this.settings.set("send", "no"); };
    remember();
    this.tellAll();
    return this.change(() => this.run("INSERT OR REPLACE INTO settings VALUES ('send', 'no')"), remember).catch((error: unknown) => {
      remember(); // a yes from before it may have come through meanwhile
      this.tellAll();
      throw error;
    });
  }

  find(key: Key): Promise<Kept | null> {
    return this.inLine(async () => (await this.songs("songs WHERE key = ?", key))[0] ?? null);
  }

  /** A song that is liked already keeps its place among the likes */
  like(song: Kept): Promise<void> {
    return this.change(async (at) => {
      await this.keep(song);
      await this.run("INSERT OR IGNORE INTO likes VALUES (?, ?)", song.key, at);
    }, () => this.liked.add(song.key));
  }

  unlike(key: Key): Promise<void> {
    return this.change(async (at) => {
      await this.run("DELETE FROM likes WHERE key = ?", key);
      await this.tidy(at);
    }, () => this.liked.delete(key));
  }

  likes(): Promise<Kept[]> {
    return this.inLine(() => this.songs("likes JOIN songs USING (key) ORDER BY at DESC, likes.rowid DESC"));
  }

  /** REPLACE gives the song a new row at the end. So the order is right even for two songs in the same millisecond. The same in heard */
  skip(song: Kept): Promise<void> {
    return this.change(async (at) => {
      await this.keep(song);
      await this.run("INSERT OR REPLACE INTO skips VALUES (?, ?)", song.key, at);
      await this.tidy(at);
    });
  }

  skips(): Promise<Key[]> {
    const since = this.now() - SKIPS;
    return this.inLine(async () => (await this.db.getAllAsync<{ key: Key }>("SELECT key FROM skips WHERE at > ? ORDER BY at DESC, rowid DESC", since)).map(({ key }) => key));
  }

  heard(song: Kept): Promise<void> {
    return this.change(async (at) => {
      await this.keep(song);
      // Heard while the clock was ahead: such songs would stay the newest, and a full history would drop this one at once
      await this.run("UPDATE history SET at = ? WHERE at > ?", at, at + AHEAD);
      await this.run("INSERT OR REPLACE INTO history VALUES (?, ?)", song.key, at);
      await this.tidy(at);
    });
  }

  history(): Promise<Kept[]> {
    return this.inLine(() => this.songs("history JOIN songs USING (key) ORDER BY at DESC, history.rowid DESC LIMIT ?", HISTORY));
  }

  clearHistory(): Promise<void> {
    return this.change(async (at) => {
      await this.run("DELETE FROM history");
      await this.tidy(at);
    });
  }

  times(): Promise<{ liked: ReadonlyMap<Key, number>; heard: ReadonlyMap<Key, number> }> {
    return this.inLine(async () => {
      const of = async (table: "likes" | "history") => new Map((await this.db.getAllAsync<{ key: Key; at: number }>(`SELECT key, at FROM ${table}`)).map(({ key, at }) => [key, at]));
      return { liked: await of("likes"), heard: await of("history") };
    });
  }

  playlists(): Promise<Playlist[]> {
    return this.inLine(() => this.db.getAllAsync<Playlist>(`${PLAYLISTS} ORDER BY made DESC, id DESC`));
  }

  playlist(id: number): Promise<{ playlist: Playlist; songs: Kept[] } | null> {
    return this.inLine(async () => {
      const playlist = await this.db.getFirstAsync<Playlist>(`${PLAYLISTS} WHERE id = ?`, id);
      return playlist && { playlist, songs: await this.songs("playlist_songs JOIN songs USING (key) WHERE playlist = ? ORDER BY place", id) };
    });
  }

  async makePlaylist(name: string, songs: Kept[] = []): Promise<number> {
    let id = 0;
    await this.change(async (at) => {
      id = (await this.db.runAsync("INSERT INTO playlists (name, made) VALUES (?, ?)", name, at)).lastInsertRowId;
      for (const song of songs) await this.putIn(id, song);
    });
    return id;
  }

  renamePlaylist(id: number, name: string): Promise<void> {
    return this.change(() => this.run("UPDATE playlists SET name = ? WHERE id = ?", name, id));
  }

  /** Its rows in playlist_songs go with it, by ON DELETE CASCADE */
  deletePlaylist(id: number): Promise<void> {
    return this.change(async (at) => {
      await this.run("DELETE FROM playlists WHERE id = ?", id);
      await this.tidy(at);
    });
  }

  addTo(id: number, song: Kept): Promise<void> {
    return this.change(async () => {
      if (!(await this.db.getFirstAsync("SELECT 1 FROM playlists WHERE id = ?", id))) return; // deleted meanwhile
      await this.putIn(id, song);
    });
  }

  takeOut(id: number, key: Key): Promise<void> {
    return this.change(async (at) => {
      const place = await this.placeOf(id, key);
      if (place === undefined) return;
      await this.run("DELETE FROM playlist_songs WHERE playlist = ? AND key = ?", id, key);
      await this.run("UPDATE playlist_songs SET place = place - 1 WHERE playlist = ? AND place > ?", id, place);
      await this.tidy(at);
    });
  }

  move(id: number, key: Key, place: number): Promise<void> {
    return this.change(async () => {
      const from = await this.placeOf(id, key);
      if (from === undefined) return;
      const count = (await this.db.getFirstAsync<{ count: number }>("SELECT count(*) AS count FROM playlist_songs WHERE playlist = ?", id))?.count ?? 0;
      const to = Math.max(0, Math.min(Math.round(place), count - 1));
      // The songs between the old and the new place step aside by one
      await this.run("UPDATE playlist_songs SET place = place + ? WHERE playlist = ? AND place BETWEEN ? AND ?", to < from ? 1 : -1, id, Math.min(from, to), Math.max(from, to));
      await this.run("UPDATE playlist_songs SET place = ? WHERE playlist = ? AND key = ?", to, id, key);
    });
  }

  save(): Promise<string> { return this.inLine(() => writeLibrary(this.db, this.now())); }

  restore(text: string): Promise<boolean> {
    return this.inLine(async () => {
      if (!(await readLibrary(this.db, text, this.now()))) return false;
      await renumber(this.db, this.moved).catch(() => {}); // the file can be from before. The next start tries again
      await this.refresh();
      this.tellAll();
      return true;
    });
  }

  renumber(moved: ReadonlyMap<number, number>): Promise<void> {
    return this.inLine(async () => {
      this.moved = moved;
      if (!moved.size || !(await renumber(this.db, moved))) return;
      await this.refresh();
      this.tellAll();
    });
  }

  /** Each call waits for the one before it. The database has one connection, and a transaction takes in everything that runs there meanwhile */
  private inLine<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.line.then(work);
    this.line = turn.catch(() => {});
    return turn;
  }

  /** One change, all of it or nothing. work gets the time of the call. remember brings the copies up to date afterwards. told: the watchers hear of it */
  private change(work: (at: number) => Promise<void>, remember: () => void = () => {}, told = true): Promise<void> {
    const at = this.now();
    return this.inLine(async () => {
      await this.db.withTransactionAsync(() => work(at));
      remember();
      if (told) this.tellAll();
    });
  }

  private tellAll(): void { for (const tell of [...this.watchers]) tell(); }

  // From here on: pieces of a turn. They never call inLine, or they would wait for themselves

  private async run(sql: string, ...values: (string | number)[]): Promise<void> { await this.db.runAsync(sql, ...values); }

  private async songs(from: string, ...values: (string | number)[]): Promise<Kept[]> {
    const rows = await this.db.getAllAsync<Row>(`SELECT songs.* FROM ${from}`, ...values);
    return rows.map((row) => ({ ...row, singers: JSON.parse(row.singers) as string[] }));
  }

  /** Stores the facts of a song, or renews them */
  private keep({ key, title, singers, film, year, language }: Kept): Promise<void> {
    const renew = ["title", "singers", "film", "year", "language"].map((fact) => `${fact} = excluded.${fact}`).join(", ");
    return this.run(`INSERT INTO songs VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET ${renew}`, key, title, JSON.stringify(singers), film, year, language);
  }

  /** At the end of a playlist, if it is not in it */
  private async putIn(id: number, song: Kept): Promise<void> {
    await this.keep(song);
    await this.run("INSERT OR IGNORE INTO playlist_songs SELECT ?, ?, coalesce(max(place) + 1, 0) FROM playlist_songs WHERE playlist = ?", id, song.key, id);
  }

  private async placeOf(id: number, key: Key): Promise<number | undefined> {
    return (await this.db.getFirstAsync<{ place: number }>("SELECT place FROM playlist_songs WHERE playlist = ? AND key = ?", id, key))?.place;
  }

  /** Old skips go, what is above 200 in the history, and then the songs that nothing points to any more */
  private async tidy(at: number): Promise<void> {
    await this.run("DELETE FROM skips WHERE at <= ?", at - SKIPS);
    await this.run("DELETE FROM history WHERE key NOT IN (SELECT key FROM history ORDER BY at DESC, rowid DESC LIMIT ?)", HISTORY);
    await this.run(LOOSE);
  }
}

/** What SQLite says of a file that is damaged or no database at all, and of tables that are not ours */
const BROKEN = /malformed|not a database|no such (table|column)|already exists/;

async function open(name: string, now: () => number, trouble?: Store["trouble"]): Promise<Store> {
  const db = await openDatabaseAsync(name);
  try {
    await prepare(db);
    const store = new PhoneStore(db, now, trouble);
    await store.refresh();
    return store;
  } catch (error) {
    await db.closeAsync().catch(() => {}); // the first error counts
    throw error;
  }
}

/**
 * Opens the library. There is always one, so that the app can start, and `trouble` says what was wrong.
 * rename: gives a broken file another name. Tests hand in their own.
 */
export async function openStore(name = "library.db", now: () => number = Date.now, rename: typeof setAside = setAside): Promise<Store> {
  let trouble: Store["trouble"] = "closed";
  try {
    return await open(name, now);
  } catch (error) {
    if (error instanceof Newer) trouble = "newer";
    else if (BROKEN.test(String(error))) {
      try {
        await rename(name, name.replace(/(\.db)?$/, `-broken-${now()}$1`));
        trouble = "broken";
        return await open(name, now, trouble);
      } catch { /* Then as below. A file that got no other name is as it was */ }
    }
  }
  // Works like the real one, but forgets everything when the app ends
  return open(":memory:", now, trouble);
}
