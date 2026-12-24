// Songs of Apple's India chart: GET /api/new and the daily job. Sections 8.2 and 8.3 of HANDOVER.md.
import type { Env } from "./env.ts";
import { json } from "./reply.ts";

const CHART = "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json";
const LOOKUP = "https://itunes.apple.com/lookup?country=IN&id=";
const AGENT = "song-next-door/1.0"; // Apple's chart answers 400 to a call without a name, and Cloudflare sends none by itself
const DAY = 86_400_000;
const KEEP_SONGS = 60 * DAY;
const KEEP_TAPS = 180 * DAY;
const KEEP_VIDEOS = 30 * DAY; // a report names a video, and YouTube lets us keep what it told us for 30 days
const FEWEST = 50; // a chart with fewer usable songs is broken
const PATIENCE = 15_000;
const LONGEST = 300;
const HOUR = 3_600_000;

/** The last answer. Without it, 12,500 calls would use up what the database may read in a day. A memory of our own, because Cloudflare's cache does nothing on workers.dev */
let last: { db: D1Database; until: number; songs: object[] } | null = null;
/** The next call reads the database again. */
export const reread = (): void => { last = null; };

export async function newSongs(env: Env, now = Date.now()): Promise<Response> {
  const answer = (songs: object[]) => json({ songs }, 200, { "cache-control": "public, max-age=3600" });
  if (last?.db === env.DB && now < last.until) return answer(last.songs);
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM new_songs WHERE last_seen >= ? ORDER BY last_seen DESC, place LIMIT 200",
    ).bind(now - KEEP_SONGS).all<{ explicit: number }>();
    const songs = results.map((song) => ({ ...song, explicit: song.explicit === 1 }));
    if (songs.length) last = { db: env.DB, until: now + HOUR, songs }; // none is not kept, so that the first chart shows at once
    return answer(songs);
  } catch (error) {
    console.error("chart songs not read:", reason(error));
    return json({ error: "later" }, 503);
  }
}

const reason = (error: unknown) => error instanceof Error ? error.message : "unknown reason";
const text = (x: unknown) => typeof x === "string" ? x.trim().slice(0, LONGEST) : "";

type Fetch = (address: string, init: RequestInit) => Promise<Response>;

/** Reads JSON within the time limit, answer and body together. */
async function read(get: Fetch, address: string): Promise<unknown> {
  const reply = await get(address, { signal: AbortSignal.timeout(PATIENCE), headers: { "user-agent": AGENT } });
  if (!reply.ok) throw new Error(`${new URL(address).hostname} answered ${reply.status}`);
  return reply.json();
}

/** The usable songs of today's chart, best first. Everything Apple sends is checked: it may change without notice. */
async function readChart(get: Fetch) {
  const chart = await read(get, CHART) as { feed?: { results?: { id?: unknown }[] } } | null;
  const listed = chart?.feed?.results;
  if (!Array.isArray(listed)) throw new Error("the chart has a new form");
  const ids = [...new Set(listed.map((song) => Number(song?.id)).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200);
  if (ids.length < FEWEST) throw new Error(`the chart has only ${ids.length} songs`);
  const details = await read(get, LOOKUP + ids.join(",")) as { results?: Record<string, unknown>[] } | null;
  if (!Array.isArray(details?.results)) throw new Error("the song details have a new form");
  const songs = new Map<number, object>();
  for (const x of details.results) {
    const id = Number(x?.trackId);
    const place = ids.indexOf(id) + 1;
    const title = text(x?.trackName), credit = text(x?.artistName);
    if (x?.kind !== "song" || !place || !title || !credit) continue;
    const year = Number(/^\d{4}/.exec(text(x.releaseDate))?.[0] ?? 0);
    songs.set(id, { id, title, credit, album: text(x.collectionName), year, genre: text(x.primaryGenreName), explicit: Number(x.trackExplicitness === "explicit"), place });
  }
  if (songs.size < FEWEST) throw new Error(`only ${songs.size} songs of the chart are usable`);
  return [...songs.values()];
}

/** Once a day: today's chart in, old rows out. If the chart fails, yesterday's list stays. */
export async function daily(env: Env, now = Date.now(), get: Fetch = (address, init) => fetch(address, init)): Promise<void> {
  try {
    const songs = await readChart(get);
    // One statement for all songs: the free plan allows only 50 a run.
    await env.DB.prepare(`
      INSERT INTO new_songs (id, title, credit, album, year, genre, explicit, place, first_seen, last_seen)
      SELECT x ->> 'id', x ->> 'title', x ->> 'credit', x ->> 'album', x ->> 'year', x ->> 'genre', x ->> 'explicit', x ->> 'place', ?2, ?2
      FROM (SELECT value AS x FROM json_each(?1)) WHERE true
      ON CONFLICT (id) DO UPDATE SET place = excluded.place, last_seen = excluded.last_seen
    `).bind(JSON.stringify(songs), now).run();
    console.log(`chart: ${songs.length} songs saved`);
  } catch (error) {
    console.error("chart: kept yesterday's list:", reason(error));
  }
  await env.DB.batch([
    env.DB.prepare("DELETE FROM new_songs WHERE last_seen < ?").bind(now - KEEP_SONGS),
    env.DB.prepare("DELETE FROM events WHERE at < ?").bind(now - KEEP_TAPS),
    env.DB.prepare("DELETE FROM wrong_videos WHERE at < ?").bind(now - KEEP_VIDEOS),
  ]);
  reread();
}
