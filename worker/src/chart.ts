// Songs of Apple's Top 100 for India: GET /api/new and the job that reads them. Sections 8.2 and 8.3 of HANDOVER.md.
// The charts by language are not here: Apple refuses them to Cloudflare's machines, so the visitor's browser reads them (site/src/apple.ts).
import { noTable } from "./ask/budget.ts";
import { cleanUp } from "./ask/kept.ts";
import type { Env } from "./env.ts";
import { json } from "./reply.ts";
import { countHours, note } from "./status.ts";

const CHART = "https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json";
export const DAILY = 21; // the hour of the Top 100
const TOP = "top"; // its name in the status
/** The charts that should be new once a day, as the status names them */
export const JOBS: string[] = [TOP];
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

interface Found { id: number; explicit: boolean }
/** The last answer. Without it, 12,500 calls would use up what the database may read in a day. A memory of our own, because Cloudflare's cache does nothing on workers.dev */
let last: { db: D1Database; until: number; songs: Found[] } | null = null;
/** The next call reads the database again. */
export const reread = (): void => { last = null; };

const given = (songs: Found[]) => json({ songs }, 200, { "cache-control": "public, max-age=3600" });

export async function newSongs(env: Env, now = Date.now()): Promise<Response> {
  if (last?.db === env.DB && now < last.until) return given(last.songs);
  try {
    const { results } = await env.DB.prepare(
      "SELECT id, title, credit, album, year, genre, explicit FROM new_songs WHERE last_seen >= ? ORDER BY last_seen DESC, place LIMIT 200",
    ).bind(now - KEEP_SONGS).all<{ id: number; explicit: number }>();
    const songs = results.map((song) => ({ ...song, explicit: song.explicit === 1 }));
    if (songs.length) last = { db: env.DB, until: now + HOUR, songs }; // none is not kept, so that the first chart shows at once
    return given(songs);
  } catch (error) {
    console.error("chart songs not read:", reason(error));
    return json({ error: "later" }, 503);
  }
}

/** GET /api/new?chart=kn: we have no songs of one language. The phone app and pages that were opened before 29 December 2026 still ask, and no songs is an answer that keeps them quiet for hours. */
export const languageSongs = (): Response => given([]);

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
  const chart = await read(get, "chart", CHART) as { feed?: { results?: (Listed | null)[] } } | null;
  const listed = chart?.feed?.results;
  if (!Array.isArray(listed)) throw new Trouble("chart_form", "the chart has a new form");
  const ids = [...new Set(listed.map((song) => Number(song?.id)).filter((id) => Number.isSafeInteger(id) && id > 0))].slice(0, 200);
  if (ids.length < FEWEST) throw new Trouble("chart_short", `the chart has only ${ids.length} songs`);
  try {
    return await details(get, ids);
  } catch (error) {
    // They come from the address that refuses Cloudflare the charts by language. The chart itself says all but the album.
    const songs = inOrder(ids, listed.map((song) => ({
      id: song?.id, title: song?.name, credit: song?.artistName, day: song?.releaseDate, genre: genreOf(song?.genres), explicit: /^explici?t$/i.test(text(song?.contentAdvisoryRating)),
    })));
    if (songs.length < FEWEST) throw error;
    console.error("chart: saved without the details:", reason(error));
    return songs;
  }
}

/** A song in the Top 100 itself */
interface Listed { id?: unknown; name?: unknown; artistName?: unknown; releaseDate?: unknown; genres?: unknown; /** "Explict", as Apple spells it */ contentAdvisoryRating?: unknown }

/** The first genre that says something: every song also has "Music" */
function genreOf(genres: unknown): string {
  const names = Array.isArray(genres) ? genres.map((genre: { name?: unknown } | null) => text(genre?.name)).filter(Boolean) : [];
  return names.find((name) => name !== "Music") ?? names[0] ?? "";
}

/** The usable songs with their places on the chart */
function inOrder(ids: number[], found: { id: unknown; title: unknown; credit: unknown; album?: unknown; day: unknown; genre: unknown; explicit: boolean }[]) {
  const songs = new Map<number, object>();
  for (const x of found) {
    const id = Number(x.id);
    const place = ids.indexOf(id) + 1;
    const title = text(x.title), credit = text(x.credit);
    if (!place || !title || !credit) continue;
    const year = Number(/^\d{4}/.exec(text(x.day))?.[0] ?? 0);
    songs.set(id, { id, title, credit, album: text(x.album), year, genre: text(x.genre), explicit: Number(x.explicit), place });
  }
  return [...songs.values()];
}

/** Everything about the songs with these Apple numbers, in one call. */
async function details(get: Fetch, ids: number[]) {
  const found = await read(get, "details", LOOKUP + ids.join(",")) as { results?: Record<string, unknown>[] } | null;
  if (!Array.isArray(found?.results)) throw new Trouble("details_form", "the song details have a new form");
  const songs = inOrder(ids, found.results.filter((x) => x?.kind === "song").map((x) => ({
    id: x.trackId, title: x.trackName, credit: x.artistName, album: x.collectionName, day: x.releaseDate, genre: x.primaryGenreName, explicit: x.trackExplicitness === "explicit",
  })));
  if (songs.length < FEWEST) throw new Trouble("details_short", `only ${songs.length} songs of the chart are usable`);
  return songs;
}

/** A fault that is not Apple's comes from our database. */
const codeOf = (error: unknown) => error instanceof Trouble ? error.code : "save";

/** What this hour has to do: count the votes, and once a day the Top 100 and the cleaning. */
export async function hourly(env: Env, now = Date.now(), get?: Fetch): Promise<void> {
  await countHours(env, now);
  if (new Date(now).getUTCHours() === DAILY) await daily(env, now, get);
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
      ON CONFLICT (id) DO UPDATE SET place = excluded.place, last_seen = excluded.last_seen, album = iif(excluded.album = '', album, excluded.album)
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
    env.DB.prepare("DELETE FROM events WHERE at < ?").bind(now - KEEP_TAPS),
    env.DB.prepare("DELETE FROM wrong_videos WHERE at < ?").bind(now - KEEP_VIDEOS),
  ]);
  // Apart from the others: the tables of "Ask for a song" may not be there yet
  await env.DB.batch(cleanUp(env, now)).catch((error) => { if (!noTable(error)) console.error("ask: not cleaned:", reason(error)); });
  await note(env, TOP, now, trouble, cleaned.reduce((sum, { meta }) => sum + meta.rows_written, wrote));
  reread();
}
