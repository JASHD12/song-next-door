// Songs of Apple's charts for India: GET /api/new and the jobs that read them. Sections 8.2 and 8.3 of HANDOVER.md.
import type { Env } from "./env.ts";
import { json } from "./reply.ts";

const CHART = "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json";
/** Apple's charts by language, as our code and Apple's number of the genre. Each is read in the hour (UTC) of its place here. */
export const GENRES: [chart: string, genre: number][] = [
  ["hi", 1263], ["ta", 1264], ["te", 1265], ["ml", 100035], ["kn", 100036], ["mr", 100037], ["gu", 100038],
  ["as", 100039], ["bh", 100040], ["hr", 100041], ["or", 100042], ["ra", 100043], ["pa", 100045], ["bn", 100046],
];
const DAILY = 21; // the hour of the Top 100
const SOME = 60; // songs of one language that a phone gets
const LOOKUP = "https://itunes.apple.com/lookup?country=IN&id=";
const AGENT = "song-next-door/1.0"; // Apple's chart answers 400 to a call without a name, and Cloudflare sends none by itself
const DAY = 86_400_000;
const KEEP_SONGS = 60 * DAY;
const KEEP_EVENTS = 180 * DAY;
const FEWEST = 50; // a chart with fewer usable songs is broken
const FEWEST_OF_LANGUAGE = 20; // the shortest had 36 on 24 December 2026
const PATIENCE = 15_000;
const LONGEST = 300;

export async function newSongs(env: Env, now = Date.now()): Promise<Response> {
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM new_songs WHERE last_seen >= ? ORDER BY last_seen DESC, place LIMIT 200",
    ).bind(now - KEEP_SONGS).all<{ explicit: number }>();
    const songs = results.map((song) => ({ ...song, explicit: song.explicit === 1 }));
    return json({ songs }, 200, { "cache-control": "public, max-age=3600" });
  } catch (error) {
    console.error("chart songs not read:", reason(error));
    return json({ error: "later" }, 503);
  }
}

/**
 * GET /api/new?chart=kn: the songs of one language. song: the Apple number that a shared link asks for. It comes first,
 * because it may have left the chart since the link was made.
 */
export async function languageSongs(env: Env, chart: string, song: number, now = Date.now()): Promise<Response> {
  if (!GENRES.some(([code]) => code === chart)) return json({ error: "chart" }, 400);
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM chart_songs WHERE chart = ? AND last_seen >= ? ORDER BY id = ? DESC, last_seen DESC, place LIMIT ?",
    ).bind(chart, now - KEEP_SONGS, Number.isSafeInteger(song) ? song : 0, SOME).all<{ explicit: number }>();
    const songs = results.map((found) => ({ ...found, explicit: found.explicit === 1 }));
    return json({ songs }, 200, { "cache-control": "public, max-age=3600" });
  } catch (error) {
    console.error("songs of a language not read:", reason(error));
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
  return details(get, listed.map((song) => song?.id), FEWEST);
}

/** The usable songs of one language's chart, best first. */
async function readLanguage(get: Fetch, genre: number) {
  const chart = await read(get, `https://itunes.apple.com/in/rss/topsongs/limit=${SOME}/genre=${genre}/json`) as { feed?: { entry?: unknown } } | null;
  const listed = chart?.feed?.entry;
  if (!Array.isArray(listed)) throw new Error("the chart has a new form");
  return details(get, listed.map((song) => song?.id?.attributes?.["im:id"]), FEWEST_OF_LANGUAGE);
}

/** Everything about the songs with these Apple numbers, in one call. */
async function details(get: Fetch, listed: unknown[], fewest: number) {
  const ids = [...new Set(listed.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200);
  if (ids.length < fewest) throw new Error(`the chart has only ${ids.length} songs`);
  const found = await read(get, LOOKUP + ids.join(",")) as { results?: Record<string, unknown>[] } | null;
  if (!Array.isArray(found?.results)) throw new Error("the song details have a new form");
  const songs = new Map<number, object>();
  for (const x of found.results) {
    const id = Number(x?.trackId);
    const place = ids.indexOf(id) + 1;
    const title = text(x?.trackName), credit = text(x?.artistName);
    if (x?.kind !== "song" || !place || !title || !credit) continue;
    const year = Number(/^\d{4}/.exec(text(x.releaseDate))?.[0] ?? 0);
    songs.set(id, { id, title, credit, album: text(x.collectionName), year, genre: text(x.primaryGenreName), explicit: Number(x.trackExplicitness === "explicit"), place });
  }
  if (songs.size < fewest) throw new Error(`only ${songs.size} songs of the chart are usable`);
  return [...songs.values()];
}

/** What this hour has to do: the Top 100 and the cleaning, or the chart of one language. */
export async function hourly(env: Env, now = Date.now(), get?: Fetch): Promise<void> {
  const hour = new Date(now).getUTCHours();
  if (hour === DAILY) return daily(env, now, get);
  const [chart, genre] = GENRES[hour] ?? [];
  if (chart && genre) await language(env, chart, genre, now, get);
}

/** One language: today's chart in. If it fails, yesterday's songs stay. */
async function language(env: Env, chart: string, genre: number, now: number, get: Fetch = (address, init) => fetch(address, init)): Promise<void> {
  try {
    const songs = await readLanguage(get, genre);
    await env.DB.prepare(`
      INSERT INTO chart_songs (chart, id, title, credit, album, year, genre, explicit, place, first_seen, last_seen)
      SELECT ?3, x ->> 'id', x ->> 'title', x ->> 'credit', x ->> 'album', x ->> 'year', x ->> 'genre', x ->> 'explicit', x ->> 'place', ?2, ?2
      FROM (SELECT value AS x FROM json_each(?1)) WHERE true
      ON CONFLICT (chart, id) DO UPDATE SET place = excluded.place, last_seen = excluded.last_seen
    `).bind(JSON.stringify(songs), now, chart).run();
    console.log(`chart ${chart}: ${songs.length} songs saved`);
  } catch (error) {
    console.error(`chart ${chart}: kept yesterday's list:`, reason(error));
  }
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
    env.DB.prepare("DELETE FROM chart_songs WHERE last_seen < ?").bind(now - KEEP_SONGS),
    env.DB.prepare("DELETE FROM events WHERE at < ?").bind(now - KEEP_EVENTS),
  ]);
}
