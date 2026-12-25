// "Save my library" and "Restore": likes, history and playlists as one text. Section 5 of HANDOVER-APP.md shows its shape.
// Such a text comes from outside. It is checked down to the last field before anything of it gets into the library.
import type { SQLiteDatabase } from "expo-sqlite";
import type { Kept, Key } from "../contracts.ts";

/** Bytes of a file that we read or write at most. All our 14,634 songs, each of them liked, make about 2.3 MB */
export const MOST = 5_000_000;
const SONGS = 20_000;
const PLAYLISTS = 500;
const LETTERS = 300;
/** Of one song. Ours have five at most */
const SINGERS = 50;
/** So many songs the store keeps in the history */
const HISTORY = 200;

const APP = "song-next-door";
/** Goes up when older apps could not read the file any more. They refuse it then */
const FORMAT = 1;
/** An Apple song number, or an id of our own */
const KEY = /^(a:[1-9]\d{0,14}|o:[a-z\d]{10})$/;
/** By its form only: a newer song list can bring a language that this app does not know yet */
const LANGUAGE = /^([a-z]{2,3})?$/;

type Timed = [key: Key, at: number];
interface List { name: string; made: number; songs: Key[] }
interface Saved { songs: Map<unknown, Kept>; likes: Timed[]; history: Timed[]; playlists: List[] }

/** The text for the file of "Save my library". Nothing else may change the database meanwhile */
export async function writeLibrary(db: SQLiteDatabase, now: number): Promise<string> {
  // Oldest first: put back in this order, two songs of the same moment keep their order too
  const timed = async (table: string) => (await db.getAllAsync<{ key: Key; at: number }>(`SELECT key, at FROM ${table} ORDER BY at, rowid`)).map(({ key, at }): Timed => [key, at]);
  const [likes, history] = [await timed("likes"), await timed("history")];
  const playlists = await db.getAllAsync<{ id: number; name: string; made: number }>("SELECT id, name, made FROM playlists ORDER BY made, id");
  const inside = new Map(playlists.map(({ id }) => [id, [] as Key[]]));
  for (const { playlist, key } of await db.getAllAsync<{ playlist: number; key: Key }>("SELECT playlist, key FROM playlist_songs ORDER BY place")) inside.get(playlist)?.push(key);
  // Without the songs that were only skipped: the file does not have the skips
  const songs = await db.getAllAsync<Omit<Kept, "singers"> & { singers: string }>("SELECT * FROM songs WHERE key IN (SELECT key FROM likes UNION SELECT key FROM history UNION SELECT key FROM playlist_songs)");

  const text = JSON.stringify({
    app: APP,
    format: FORMAT,
    made: new Date(now).toISOString().replace(/\.\d+/, ""),
    songs: Object.fromEntries(songs.map(({ key, title, singers, film, year, language }) => [key, { title, singers: JSON.parse(singers) as string[], film, year, language }])),
    likes,
    history,
    playlists: playlists.map(({ id, name, made }) => ({ name, made, songs: inside.get(id) })),
  });
  check(text); // an error now is better than a file that nobody can restore later
  return text;
}

/**
 * Adds what is in such a text, and never deletes or changes what is there. false: this is not a saved library, and nothing has changed.
 * It fails, also without a change, if the phone cannot store it. It makes its own transaction, so never call it inside another one.
 */
export async function readLibrary(db: SQLiteDatabase, text: string, now = Date.now()): Promise<boolean> {
  let saved: Saved;
  try {
    saved = check(text);
  } catch {
    return false;
  }
  await db.withTransactionAsync(() => add(db, saved, now));
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------
// The check. One wrong thing, and we take nothing from the file

function must(right: boolean): asserts right {
  if (!right) throw new Error("This is not a saved library");
}

function object(value: unknown): Record<string, unknown> {
  must(typeof value === "object" && value !== null && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function list(value: unknown): unknown[] {
  must(Array.isArray(value));
  return value as unknown[];
}

function whole(value: unknown, most = Number.MAX_SAFE_INTEGER): number {
  must(Number.isSafeInteger(value) && (value as number) >= 0 && (value as number) <= most);
  return value as number;
}

/** Cut, and without zeros and halves of a letter, such as a cut emoji: the database would not give them back as they were */
function words(value: unknown): string {
  must(typeof value === "string");
  return (value as string).slice(0, LETTERS).replace(/[\0\ud800-\udfff]/gu, "");
}

function check(text: string): Saved {
  must(text.length <= MOST && new TextEncoder().encode(text).length <= MOST);
  const file = object(JSON.parse(text));
  must(file["app"] === APP && file["format"] === FORMAT && typeof file["made"] === "string");

  const facts = Object.entries(object(file["songs"]));
  must(facts.length <= SONGS);
  const songs = new Map<unknown, Kept>(facts.map(([key, value]) => {
    const { title, singers, film, year, language } = object(value);
    must(KEY.test(key) && typeof language === "string" && LANGUAGE.test(language));
    return [key, { key: key as Key, title: words(title), singers: list(singers).map(words).slice(0, SINGERS), film: words(film), year: whole(year, 9999), language }];
  }));

  /** Wherever a song is named, the file has to have its facts too */
  const song = (key: unknown): Key => {
    must(songs.has(key));
    return key as Key;
  };
  const timed = (value: unknown): Timed[] => [...new Map(list(value).map((pair): Timed => {
    must(list(pair).length === 2);
    const [key, at] = pair as unknown[];
    return [song(key), whole(at)];
  }))];

  const lists = list(file["playlists"]);
  must(lists.length <= PLAYLISTS);
  // The same playlist twice is one playlist, with the songs of both
  const playlists = new Map<string, List>();
  for (const value of lists) {
    const { name, made, songs: keys } = object(value);
    const one = { name: words(name), made: whole(made), songs: list(keys).map(song) };
    const same = JSON.stringify([one.name, one.made]);
    playlists.set(same, { ...one, songs: [...new Set([...(playlists.get(same)?.songs ?? []), ...one.songs])] });
  }
  return { songs, likes: timed(file["likes"]), history: timed(file["history"]), playlists: [...playlists.values()] };
}

// ---------------------------------------------------------------------------------------------------------------------
// Into the database

async function add(db: SQLiteDatabase, { songs, likes, history, playlists }: Saved, now: number): Promise<void> {
  /** A phone whose clock was wrong can have stored a time that is still to come. Such a song would stay the newest for years */
  const past = (at: number) => Math.min(at, now);

  // As many as there is room for, the newest: nothing of the phone's own history has to go for them
  const heard = new Set((await db.getAllAsync<{ key: Key }>("SELECT key FROM history")).map(({ key }) => key));
  const other = history.filter(([key]) => !heard.has(key)).sort((a, b) => a[1] - b[1]);
  const older = other.slice(Math.max(0, other.length - (HISTORY - heard.size)));

  // The same name is the same playlist. If there are several with this name, the one that was made at the same time, or else one that the file does not have
  const same = (a: { name: string; made: number }, b: { name: string; made: number }) => a.name === b.name && a.made === b.made;
  const mine = (await db.getAllAsync<{ id: number; name: string; made: number }>("SELECT id, name, made FROM playlists ORDER BY made, id")).map((playlist) => ({ ...playlist, name: words(playlist.name) }));
  const free = new Set(mine.filter((playlist) => !playlists.some((saved) => same(playlist, saved))).map(({ id }) => id));
  const places: [playlist: number, key: Key, place: number][] = [];
  for (const saved of playlists) {
    const found = mine.find((playlist) => same(playlist, saved)) ?? mine.find(({ id, name }) => name === saved.name && free.has(id));
    const id = found?.id ?? (await db.runAsync("INSERT INTO playlists (name, made) VALUES (?, ?)", saved.name, past(saved.made))).lastInsertRowId;
    free.delete(id);
    const inside = found ? await db.getAllAsync<{ key: Key; place: number }>("SELECT key, place FROM playlist_songs WHERE playlist = ? ORDER BY place", id) : [];
    const keys = new Set(inside.map(({ key }) => key));
    let place = (inside.at(-1)?.place ?? -1) + 1;
    for (const key of saved.songs) if (!keys.has(key)) places.push([id, key, place++]);
  }

  const needed = new Set([...likes.map(([key]) => key), ...older.map(([key]) => key), ...places.map(([, key]) => key)]);
  await insert(db, "songs (key, title, singers, film, year, language)", [...needed].flatMap((name) => {
    const song = songs.get(name);
    return song ? [[song.key, song.title, JSON.stringify(song.singers), song.film, song.year, song.language]] : [];
  }));
  await insert(db, "likes (key, at)", likes.map(([key, at]) => [key, past(at)]));
  await insert(db, "history (key, at)", older.map(([key, at]) => [key, past(at)]));
  await insert(db, "playlist_songs (playlist, key, place)", places);
}

/** Adds rows, and passes over those that are there. All in one call: each call goes to the phone's own code three times, and there are thousands of rows */
async function insert(db: SQLiteDatabase, into: string, rows: (string | number)[][]): Promise<void> {
  const columns = rows[0]?.map((_, i) => `value ->> ${i}`).join(", ");
  if (columns) await db.runAsync(`INSERT OR IGNORE INTO ${into} SELECT ${columns} FROM json_each(?)`, JSON.stringify(rows));
}
