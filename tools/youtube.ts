// Collects the list of videos: asks YouTube, matches, keeps what fits. Section 7.11 of HANDOVER.md.
// The network and the files are handed in, so that a test can pretend to be YouTube.
import type { SongFile } from "../site/src/types.ts";
import { KEEP, type VideoFile } from "../site/src/videos.ts";
import { type Match, Matcher, songsOf, type Upload } from "./match.ts";

/** A channel of a label or a film company. `language`: only if all its songs are in one. */
export interface Channel { id: string; name: string; language?: string }

export interface Candidate extends Omit<Match, "row"> { channel: string; /** the day on which YouTube told us */ at: string }

/** What is kept between two runs, in raw/youtube/. The keys of `found` and `searched` are Apple song numbers. */
export interface State {
  version: string;
  rules: number;
  /** YouTube's day, and what was spent on it */
  day: string;
  units: number;
  searches: number;
  channels: Record<string, { at: string; next?: string; done: boolean; uploads: number; songs: number; missing?: true }>;
  searched: Record<string, string>;
  found: Record<string, Candidate[]>;
}

/** Count this up when match.ts changes: then all channels are read again. */
export const RULES = 2;
export const empty = (version: string): State => ({ version, rules: RULES, day: "", units: 0, searches: 0, channels: {}, searched: {}, found: {} });

/** Google's own words may name the key: "Consumer 'api_key:AIza…' has been suspended". Nothing is printed before it went through here. */
export const hide = (text: string, key = "") => (key ? text.replaceAll(key, "[key]") : text).replace(/AIza[\w-]{10,}/g, "[key]").replace(/(api_?key[:=]\s*)[^\s'"&,]+/gi, "$1[key]");

/** YouTube's no, with its own word for the reason */
export class Refused extends Error {
  reason: string;
  constructor(reason: string, message: string) { super(message); this.reason = reason; }
}
export type Ask = (method: "playlistItems" | "search" | "videos", params: Record<string, string>) => Promise<unknown>;

const DAY = 86_400_000;
const UNITS = 10_000; // a day, free
const SEARCHES = 100; // a day, counted on their own
const FOR_DETAILS = 1500; // units kept back, so that every run can end with a list
const READ_AGAIN = 20; // days
const SEARCH_AGAIN = 90;
const SHORTEST = 90, LONGEST = 720; // seconds
const AT_ONCE = 4;

export const today = (now: number) => new Date(now).toISOString().slice(0, 10);
/** YouTube begins a new day at midnight in California */
export const theirDay = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
const daysAgo = (day: string, now: number) => (now - Date.parse(day)) / DAY;

/**
 * Deletes everything from YouTube that is 30 days old, or all of it when the rules are new. Returns how many songs lost a video that way.
 * These are to be searched for again: most were found by a search only, and the search itself is remembered for longer than what it found.
 */
export function forget(state: State, now: number): number {
  const old = state.rules !== RULES;
  let lost = 0;
  for (const [key, list] of Object.entries(state.found)) {
    const young = old ? [] : list.filter((c) => daysAgo(c.at, now) < KEEP);
    if (young.length < list.length) { lost++; delete state.searched[key]; }
    if (young.length) state.found[key] = young; else delete state.found[key];
  }
  if (old) Object.assign(state, { rules: RULES, channels: {} });
  for (const [id, c] of Object.entries(state.channels)) if (daysAgo(c.at, now) >= READ_AGAIN) delete state.channels[id];
  for (const [key, at] of Object.entries(state.searched)) if (daysAgo(at, now) >= SEARCH_AGAIN) delete state.searched[key];
  return lost;
}

interface Snippet { title?: string; description?: string; channelId?: string; channelTitle?: string; liveBroadcastContent?: string; resourceId?: { videoId?: string } }
interface Page { nextPageToken?: string; items?: { snippet?: Snippet }[] }
interface Found { items?: { id?: { videoId?: string }; snippet?: Snippet }[] }
export interface Details {
  id?: string; snippet?: Snippet;
  contentDetails?: { duration?: string; regionRestriction?: { allowed?: string[]; blocked?: string[] }; contentRating?: { ytRating?: string } };
  status?: { privacyStatus?: string; uploadStatus?: string; embeddable?: boolean; madeForKids?: boolean };
}

/** "PT4M22S" in seconds */
export function seconds(duration = ""): number {
  const found = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(duration);
  return found ? Number(found[1] ?? 0) * 86_400 + Number(found[2] ?? 0) * 3600 + Number(found[3] ?? 0) * 60 + Number(found[4] ?? 0) : 0;
}

/** May it play on our page, in India, for everybody? YouTube must say so. */
export function playable({ snippet, contentDetails, status }: Details): boolean {
  const region = contentDetails?.regionRestriction, long = seconds(contentDetails?.duration);
  return status?.embeddable === true && status.madeForKids === false && status.privacyStatus === "public" && status.uploadStatus === "processed"
    && contentDetails?.contentRating?.ytRating !== "ytAgeRestricted" && (snippet?.liveBroadcastContent ?? "none") === "none"
    && !(region?.blocked?.includes("IN")) && (!region?.allowed || region.allowed.includes("IN")) && long >= SHORTEST && long <= LONGEST;
}

/** Only labels, film companies and YouTube's own "Topic" channels. Others copy a label's title word for word. */
export const isTopic = (name = "", text = "") => name.endsWith(" - Topic") && text.startsWith("Provided to YouTube by ") && text.trimEnd().endsWith("Auto-generated by YouTube.");

/** Sure ones first. Then pictures that stand still: they need less data. */
const worth = (c: Candidate) => (c.loose ? 0 : 20) + (c.film && c.singer ? 10 : 0) + { lyric: 3, topic: 2, video: 1, other: 0 }[c.kind];

export interface Job {
  file: SongFile;
  channels: Channel[];
  /** "<Apple song number> <video>": visitors or the owner said that this is the wrong one */
  wrong: Set<string>;
  state: State;
  ask: Ask;
  now: number;
  say(line: string): void;
  /** called now and then, so that a stopped run loses little */
  save(): void;
}

export interface Result { list: VideoFile | null; /** what was matched, to be looked at */ matches: { row: number; id: string; title: string; channel: string }[]; left: string[] }

export async function collect({ file, channels, wrong, state, ask, now, say, save }: Job): Promise<Result> {
  const day = today(now), official = new Map(channels.map((c) => [c.id, c]));
  const matcher = new Matcher(songsOf(file), file.music.map((k) => file.singers[k] ?? ""));
  const number = (row: number) => file.songs[row]![0];
  const left: string[] = [];

  // Forget what is too old, and begin again where the songs or the rules are new
  const gone = forget(state, now);
  if (gone) say(`${gone} songs lost a video, because what YouTube told us was ${KEEP} days old or our rules are new. They are looked for again.`);
  if (state.version !== file.version) Object.assign(state, { version: file.version, channels: {} });
  if (state.day !== theirDay(now)) Object.assign(state, { day: theirDay(now), units: 0, searches: 0 });
  for (const id of Object.keys(state.channels)) if (!official.has(id)) delete state.channels[id];

  /** One question to YouTube. A refused one is counted too: YouTube does the same. */
  let full = false;
  const question = async (method: "playlistItems" | "videos" | "search", params: Record<string, string>): Promise<unknown> => {
    if (method === "search") state.searches++; else state.units++;
    try {
      return await ask(method, params);
    } catch (error) {
      if (error instanceof Refused && /quota|limit/i.test(error.reason)) full = true;
      throw error;
    }
  };

  const keep = (upload: Upload, channel: string): number => {
    let songs = 0;
    for (const { row, ...match } of matcher.songsOf(upload)) {
      const key = String(number(row)), list = (state.found[key] ??= []);
      if (wrong.has(`${key} ${upload.id}`)) continue;
      const at = list.findIndex((c) => c.id === upload.id);
      const candidate = { ...match, channel, at: day };
      if (at < 0) { list.push(candidate); songs++; } else list[at] = candidate;
    }
    return songs;
  };

  // 1. Everything that the official channels uploaded
  const toRead = channels.filter((c) => !state.channels[c.id]?.done);
  const reader = async () => {
    for (let channel; !full && (channel = toRead.shift());) {
      const c = (state.channels[channel.id] ??= { at: day, done: false, uploads: 0, songs: 0 });
      while (!c.done && !full) {
        if (state.units >= UNITS - FOR_DETAILS) { full = true; break; }
        let page: Page;
        try {
          page = await question("playlistItems", { part: "snippet", maxResults: "50", playlistId: `UU${channel.id.slice(2)}`, ...(c.next ? { pageToken: c.next } : {}) }) as Page;
        } catch (error) {
          if (full) break;
          if (!(error instanceof Refused)) throw error;
          if (error.reason === "playlistNotFound") { c.done = c.missing = true; break; }
          if (error.reason === "invalidPageToken" && c.next) { delete c.next; continue; }
          throw error;
        }
        for (const { snippet } of page.items ?? []) {
          const id = snippet?.resourceId?.videoId;
          if (!id) continue;
          c.uploads++;
          c.songs += keep({ id, title: snippet.title ?? "", text: snippet.description ?? "", channel: channel.name, ...(channel.language ? { language: channel.language } : {}) }, channel.id);
        }
        if (page.nextPageToken) c.next = page.nextPageToken; else { delete c.next; c.done = true; }
      }
      save();
      if (c.done) say(c.missing ? `${channel.name}: YouTube does not know this channel any more (${channel.id})` : `${channel.name}: ${c.uploads} uploads, ${c.songs} fit a song`);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, reader));
  const unread = channels.filter((c) => !state.channels[c.id]?.done);
  if (unread.length) left.push(`${unread.length} channels, such as ${unread[0]!.name}`);
  full = false; // a part of the day's units was kept back

  // 2. Is the best candidate of each song playable? If not, the next one.
  const chosen = new Map<number, Details>(), asked = new Map<string, Details | null>();
  const details = async (ids: string[]) => {
    const groups: string[][] = [];
    for (let i = 0; i < ids.length; i += 50) groups.push(ids.slice(i, i + 50));
    const worker = async () => {
      for (let group; (group = groups.shift());) {
        for (const id of group) asked.set(id, null); // what YouTube does not answer is gone
        const { items = [] } = await question("videos", { part: "snippet,contentDetails,status", id: group.join(","), maxResults: "50" }) as { items?: Details[] };
        for (const item of items) if (item.id) asked.set(item.id, item);
      }
    };
    await Promise.all(Array.from({ length: AT_ONCE }, worker));
  };
  const asUpload = (d: Details): Upload | null => {
    const channel = official.get(d.snippet?.channelId ?? "");
    const upload = { id: d.id ?? "", title: d.snippet?.title ?? "", text: d.snippet?.description ?? "", channel: d.snippet?.channelTitle ?? "" };
    return channel ? { ...upload, ...(channel.language ? { language: channel.language } : {}) } : isTopic(upload.channel, upload.text) ? upload : null;
  };
  const best = (row: number) => (state.found[number(row)] ?? []).filter((c) => !wrong.has(`${number(row)} ${c.id}`)).sort((a, b) => worth(b) - worth(a));
  const choose = () => {
    for (let row = 0; row < file.songs.length; row++) {
      if (chosen.has(row)) continue;
      for (const c of best(row)) {
        const d = asked.get(c.id);
        if (d === undefined) break; // ask about this one first
        const upload = d && playable(d) ? asUpload(d) : null;
        if (d && upload && matcher.songsOf(upload).some((m) => m.row === row)) { chosen.set(row, d); c.at = day; break; }
      }
    }
  };
  const settle = async () => {
    for (;;) {
      choose();
      const ids = new Set<string>();
      for (let row = 0; row < file.songs.length; row++) if (!chosen.has(row)) for (const c of best(row)) if (!asked.has(c.id)) { ids.add(c.id); break; }
      if (!ids.size) return;
      await details([...ids]);
    }
  };
  try {
    await settle();
  } catch (error) {
    if (!full) throw error;
    return { list: null, matches: [], left: [...left, "the details of the videos"] };
  }
  say(`${chosen.size} songs have a video from the channels`);
  save();

  // 3. Searches for the best-known songs that have none. This is the only way to the uploads of "Topic" channels.
  const lost = () => file.songs.map((_, row) => row).filter((row) => !chosen.has(row) && !state.searched[number(row)]);
  const before = chosen.size;
  const finds: string[] = [], searched: number[] = [];
  for (const row of lost()) {
    if (state.searches >= SEARCHES || state.units >= UNITS - 50) break;
    const [id, title, , singers] = file.songs[row]!;
    let answer: Found;
    try {
      answer = await question("search", {
        part: "snippet", type: "video", videoEmbeddable: "true", regionCode: "IN", maxResults: "50", q: `${title.replace(/ [([].*$/, "")} ${file.singers[singers[0] ?? -1] ?? ""}`.trim(),
      }) as Found;
    } catch (error) {
      if (full) break;
      throw error;
    }
    searched.push(id);
    for (const { id: found, snippet } of answer.items ?? []) {
      if (found?.videoId && !asked.has(found.videoId) && (official.has(snippet?.channelId ?? "") || snippet?.channelTitle?.endsWith(" - Topic"))) finds.push(found.videoId);
    }
  }
  full = false; // searches and other questions are counted apart
  try {
    const news = [...new Set(finds)];
    await details(news);
    for (const id of news) {
      const d = asked.get(id), upload = d && asUpload(d);
      if (upload) keep(upload, d.snippet?.channelId ?? "");
    }
    await settle();
    for (const id of searched) state.searched[id] = day; // only now: a search whose finds could not be looked at has to be made again
  } catch (error) {
    if (!full) throw error;
  }
  if (searched.length) say(`${searched.length} searches brought a video for ${chosen.size - before} more songs`);
  const waiting = lost().length;
  if (waiting) left.push(`${waiting} songs to search for, ${SEARCHES} a day`);
  save();

  if (!chosen.size) return { list: null, matches: [], left }; // never put an empty list in the place of a good one
  const matches = [...chosen].sort(([a], [b]) => a - b).map(([row, d]) => ({ row, id: d.id!, title: d.snippet?.title ?? "", channel: d.snippet?.channelTitle ?? "" }));
  const videos = file.songs.map((_, row) => chosen.get(row)?.id ?? "");
  return { list: { version: file.version, made: day, videos }, matches, left };
}

/** How many songs have a video, for everybody and for each language */
export function shares(file: SongFile, videos: string[]): string[] {
  const share = (rows: number[]) => { const n = rows.filter((row) => videos[row]).length; return `${n} of ${rows.length} (${Math.round(100 * n / Math.max(1, rows.length))}%)`; };
  const all = file.songs.map((_, row) => row);
  const out = [`Songs with a video: ${share(all)}. Of the 1,000 best known: ${share(all.slice(0, 1000))}`];
  for (const [code, name] of Object.entries(file.languages)) {
    const rows = all.filter((row) => file.songs[row]![5] === code);
    if (rows.length >= 20) out.push(`  ${name}: ${share(rows)}`);
  }
  return out;
}
