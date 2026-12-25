// Songs of Apple's charts for India: GET /api/new and the jobs that read them. Sections 8.2 and 8.3 of HANDOVER.md.
import { noTable } from "./ask/budget.ts";
import { cleanUp } from "./ask/kept.ts";
import type { Env } from "./env.ts";
import { json } from "./reply.ts";
import { countHours, note } from "./status.ts";

const CHART = "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json";
/** Apple's charts by language, as our code and Apple's number of the genre. Each is read in the hour (UTC) of its place here. */
export const GENRES: [chart: string, genre: number][] = [
  ["hi", 1263], ["ta", 1264], ["te", 1265], ["ml", 100035], ["kn", 100036], ["mr", 100037], ["gu", 100038],
  ["as", 100039], ["bh", 100040], ["hr", 100041], ["or", 100042], ["ra", 100043], ["pa", 100045], ["bn", 100046],
];
const DAILY = 21; // the hour of the Top 100
const TOP = "top"; // its name in the status
/** The charts that should be new once a day, as the status names them */
export const JOBS: string[] = [TOP, ...GENRES.map(([chart]) => chart)];
const SOME = 60; // songs of one language that a phone gets
const LOOKUP = "https://itunes.apple.com/lookup?country=IN&id=";
const AGENT = "song-next-door/1.0"; // Apple's chart answers 400 to a call without a name, and Cloudflare sends none by itself
const DAY = 86_400_000;
const KEEP_SONGS = 60 * DAY;
const KEEP_TAPS = 180 * DAY;
const KEEP_VIDEOS = 30 * DAY; // a report names a video, and YouTube lets us keep what it told us for 30 days
const FEWEST = 50; // a chart with fewer usable songs is broken
const FEWEST_OF_LANGUAGE = 20; // the shortest had 36 on 24 December 2026
const PATIENCE = 15_000;
const LONGEST = 300;
const HOUR = 3_600_000;

interface Found { id: number; explicit: boolean }
/** The last answers: "" for the Top 100, else the language. Without them, 12,500 calls would use up what the database may read in a day. A memory of our own, because Cloudflare's cache does nothing on workers.dev */
const last = new Map<string, { db: D1Database; until: number; songs: Found[] }>();
/** The next call reads the database again. */
export const reread = (): void => last.clear();

const given = (songs: Found[]) => json({ songs }, 200, { "cache-control": "public, max-age=3600" });

/** The songs of one chart: from memory, or with this question to the database. */
async function known(env: Env, chart: string, now: number, ask: () => D1PreparedStatement): Promise<Found[]> {
  const before = last.get(chart);
  if (before?.db === env.DB && now < before.until) return before.songs;
  const { results } = await ask().all<{ id: number; explicit: number }>();
  const songs = results.map((song) => ({ ...song, explicit: song.explicit === 1 }));
  if (songs.length) last.set(chart, { db: env.DB, until: now + HOUR, songs }); // none is not kept, so that the first chart shows at once
  return songs;
}

export async function newSongs(env: Env, now = Date.now()): Promise<Response> {
  try {
    return given(await known(env, "", now, () => env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM new_songs WHERE last_seen >= ? ORDER BY last_seen DESC, place LIMIT 200",
    ).bind(now - KEEP_SONGS)));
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
    // All of them stay in memory, so that a call with a made-up number does not reach the database either.
    const songs = await known(env, chart, now, () => env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM chart_songs WHERE chart = ? AND last_seen >= ? ORDER BY last_seen DESC, place",
    ).bind(chart, now - KEEP_SONGS));
    const asked = songs.find(({ id }) => id === song);
    return given((asked ? [asked, ...songs.filter((other) => other !== asked)] : songs).slice(0, SOME));
  } catch (error) {
    console.error("songs of a language not read:", reason(error));
    return json({ error: "later" }, 503);
  }
}

const reason = (error: unknown) => error instanceof Error ? error.message : "unknown reason";
const text = (x: unknown) => typeof x === "string" ? x.trim().slice(0, LONGEST) : "";

/** What went wrong with a chart: a sentence for the log, and a short code that everybody may see at /api/status. "chart_403" means that Apple refused the list. */
class Trouble extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}
type Part = "chart" | "details";

type Fetch = (address: string, init: RequestInit) => Promise<Response>;

/** Reads JSON within the time limit, answer and body together. */
async function read(get: Fetch, part: Part, address: string): Promise<unknown> {
  try {
    const reply = await get(address, { signal: AbortSignal.timeout(PATIENCE), headers: { "user-agent": AGENT } });
    if (!reply.ok) throw new Trouble(`${part}_${reply.status}`, `${new URL(address).hostname} answered ${reply.status}`);
    return await reply.json();
  } catch (error) {
    if (error instanceof Trouble) throw error;
    const why = error instanceof SyntaxError ? "form" : error instanceof Error && error.name === "TimeoutError" ? "timeout" : "failed";
    throw new Trouble(`${part}_${why}`, reason(error));
  }
}

/** The usable songs of today's chart, best first. Everything Apple sends is checked: it may change without notice. */
async function readChart(get: Fetch) {
  const chart = await read(get, "chart", CHART) as { feed?: { results?: { id?: unknown }[] } } | null;
  const listed = chart?.feed?.results;
  if (!Array.isArray(listed)) throw new Trouble("chart_form", "the chart has a new form");
  return details(get, listed.map((song) => song?.id), FEWEST);
}

/** The usable songs of one language's chart, best first. */
async function readLanguage(get: Fetch, genre: number) {
  const chart = await read(get, "chart", `https://itunes.apple.com/in/rss/topsongs/limit=${SOME}/genre=${genre}/json`) as { feed?: { entry?: unknown } } | null;
  const listed = chart?.feed?.entry;
  if (!Array.isArray(listed)) throw new Trouble("chart_form", "the chart has a new form");
  return details(get, listed.map((song) => song?.id?.attributes?.["im:id"]), FEWEST_OF_LANGUAGE);
}

/** Everything about the songs with these Apple numbers, in one call. */
async function details(get: Fetch, listed: unknown[], fewest: number) {
  const ids = [...new Set(listed.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200);
  if (ids.length < fewest) throw new Trouble("chart_short", `the chart has only ${ids.length} songs`);
  const found = await read(get, "details", LOOKUP + ids.join(",")) as { results?: Record<string, unknown>[] } | null;
  if (!Array.isArray(found?.results)) throw new Trouble("details_form", "the song details have a new form");
  const songs = new Map<number, object>();
  for (const x of found.results) {
    const id = Number(x?.trackId);
    const place = ids.indexOf(id) + 1;
    const title = text(x?.trackName), credit = text(x?.artistName);
    if (x?.kind !== "song" || !place || !title || !credit) continue;
    const year = Number(/^\d{4}/.exec(text(x.releaseDate))?.[0] ?? 0);
    songs.set(id, { id, title, credit, album: text(x.collectionName), year, genre: text(x.primaryGenreName), explicit: Number(x.trackExplicitness === "explicit"), place });
  }
  if (songs.size < fewest) throw new Trouble("details_short", `only ${songs.size} songs of the chart are usable`);
  return [...songs.values()];
}

/** A fault that is not Apple's comes from our database. */
const codeOf = (error: unknown) => error instanceof Trouble ? error.code : "save";

/** What this hour has to do: count the votes, then the Top 100 and the cleaning, or the chart of one language, or nothing more. */
export async function hourly(env: Env, now = Date.now(), get?: Fetch): Promise<void> {
  await countHours(env, now);
  const hour = new Date(now).getUTCHours();
  if (hour === DAILY) return daily(env, now, get);
  const [chart, genre] = GENRES[hour] ?? [];
  if (chart && genre) await language(env, chart, genre, now, get);
}

/** One language: today's chart in. If it fails, yesterday's songs stay. */
async function language(env: Env, chart: string, genre: number, now: number, get: Fetch = (address, init) => fetch(address, init)): Promise<void> {
  try {
    const songs = await readLanguage(get, genre);
    const { meta } = await env.DB.prepare(`
      INSERT INTO chart_songs (chart, id, title, credit, album, year, genre, explicit, place, first_seen, last_seen)
      SELECT ?3, x ->> 'id', x ->> 'title', x ->> 'credit', x ->> 'album', x ->> 'year', x ->> 'genre', x ->> 'explicit', x ->> 'place', ?2, ?2
      FROM (SELECT value AS x FROM json_each(?1)) WHERE true
      ON CONFLICT (chart, id) DO UPDATE SET place = excluded.place, last_seen = excluded.last_seen
    `).bind(JSON.stringify(songs), now, chart).run();
    reread();
    console.log(`chart ${chart}: ${songs.length} songs saved`);
    await note(env, chart, now, "", meta.rows_written);
  } catch (error) {
    console.error(`chart ${chart}: kept yesterday's list:`, reason(error));
    await note(env, chart, now, codeOf(error), 0);
  }
}

/** Once a day: today's chart in, old rows out. If the chart fails, yesterday's list stays. */
export async function daily(env: Env, now = Date.now(), get: Fetch = (address, init) => fetch(address, init)): Promise<void> {
  let wrote = 0, trouble = "";
  try {
    const songs = await readChart(get);
    // One statement for all songs: the free plan allows only 50 a run.
    const { meta } = await env.DB.prepare(`
      INSERT INTO new_songs (id, title, credit, album, year, genre, explicit, place, first_seen, last_seen)
      SELECT x ->> 'id', x ->> 'title', x ->> 'credit', x ->> 'album', x ->> 'year', x ->> 'genre', x ->> 'explicit', x ->> 'place', ?2, ?2
      FROM (SELECT value AS x FROM json_each(?1)) WHERE true
      ON CONFLICT (id) DO UPDATE SET place = excluded.place, last_seen = excluded.last_seen
    `).bind(JSON.stringify(songs), now).run();
    wrote = meta.rows_written;
    console.log(`chart: ${songs.length} songs saved`);
  } catch (error) {
    console.error("chart: kept yesterday's list:", reason(error));
    trouble = codeOf(error);
  }
  await note(env, TOP, now, trouble, wrote); // before the cleaning, so that it is noted also if that fails
  const cleaned = await env.DB.batch([
    env.DB.prepare("DELETE FROM new_songs WHERE last_seen < ?").bind(now - KEEP_SONGS),
    env.DB.prepare("DELETE FROM chart_songs WHERE last_seen < ?").bind(now - KEEP_SONGS),
    env.DB.prepare("DELETE FROM events WHERE at < ?").bind(now - KEEP_TAPS),
    env.DB.prepare("DELETE FROM wrong_videos WHERE at < ?").bind(now - KEEP_VIDEOS),
  ]);
  // Apart from the others: the tables of "Ask for a song" may not be there yet
  await env.DB.batch(cleanUp(env, now)).catch((error) => { if (!noTable(error)) console.error("ask: not cleaned:", reason(error)); });
  await note(env, TOP, now, trouble, cleaned.reduce((sum, { meta }) => sum + meta.rows_written, wrote));
  reread();
}
