// Covers, clips, badge links and the charts by language, asked for straight from the visitor's browser. Sections 7.5 and 8.3 of HANDOVER.md.
// Apple's rules: nothing is saved or cached, and a cover or clip is only shown together with the badge that links to its song.
import type { ChartSong } from "./types.ts";

export interface Track {
  /** The song's page at Apple: where the badge leads */
  link: string;
  /** Address of the cover, "" if there is none */
  cover: string;
  /** Address of the clip, "" if there is none */
  clip: string;
  /** Apple calls the song explicit. The chart of a language does not say it */
  explicit?: true;
}

const MOST = 15; // calls in any minute. Apple allows about 20
const MINUTE = 60_000;
const SONGS = 6; // the song on screen and five cards
const CHARTS = 3; // charts in any minute, beside the calls above: together still fewer than Apple allows
const CHART_REST = 5 * MINUTE; // after a chart that did not come. Each has about 14 KB, and the page works without
const CHART_SONGS = 60;
const LONGEST = 300;

/** Songs that Apple does not have, or only as another recording, have a number of our own: engine/nextsong/corrections.py. They stand there without cover, clip and badge. */
export const ownNumber = (id: number): boolean => id > 900_000 && id < 1_000_000;

/** The address, if it is https and its host is one that we expect. "" otherwise: treated as missing. */
function checked(address: unknown, host: RegExp): string {
  try {
    const url = new URL(String(address));
    return url.protocol === "https:" && host.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
}

/** One result of Apple's answer. null if the badge would have no link: then its cover and clip may not be shown either. */
export function readTrack(result: Record<string, unknown>): Track | null {
  const link = checked(result.trackViewUrl, /^(music|itunes)\.apple\.com$/);
  return link ? { link, cover: checked(result.artworkUrl100, /\.mzstatic\.com$/), clip: checked(result.previewUrl, /\.itunes\.apple\.com$/), ...(result.trackExplicitness === "explicit" && { explicit: true }) } : null;
}

const text = (x: unknown): string => (typeof x === "string" ? x.trim().slice(0, LONGEST) : "");

/** A song as GET /api/new gives it, or none if Apple's words are not usable. It may change its form without notice. */
function made(id: unknown, title: unknown, credit: unknown, album: unknown, day: unknown, genre: unknown, explicit = false): ChartSong[] {
  const song = { id: Number(id), title: text(title), credit: text(credit), album: text(album), year: Number(/^\d{4}/.exec(text(day))?.[0] ?? 0), genre: text(genre), explicit };
  return Number.isSafeInteger(song.id) && song.id > 0 && song.title && song.credit ? [song] : [];
}

interface Label { label?: unknown }
/** One song of Apple's chart of a language */
interface Entry {
  id?: { attributes?: Record<string, unknown> };
  category?: { attributes?: { term?: unknown } };
  "im:name"?: Label; "im:artist"?: Label; "im:releaseDate"?: Label;
  "im:collection"?: { "im:name"?: Label };
}
const readEntry = (x: Entry | null): ChartSong[] =>
  made(x?.id?.attributes?.["im:id"], x?.["im:name"]?.label, x?.["im:artist"]?.label, x?.["im:collection"]?.["im:name"]?.label, x?.["im:releaseDate"]?.label, x?.category?.attributes?.term);

async function read<T>(address: string): Promise<T> {
  const reply = await fetch(`https://itunes.apple.com/${address}`, { cache: "no-store" });
  if (!reply.ok) throw new Error(`Apple: ${reply.status}`);
  return (await reply.json()) as T;
}

export class Apple {
  private readonly tracks = new Map<number, Track>();
  /** Songs that a call has asked for. A call that failed does not count */
  private readonly asked = new Set<number>();
  /** When the last calls were made, oldest first, never more than MOST */
  private calls: number[] = [];
  private quietUntil = 0;
  /** The same for the charts of languages, which have a count of their own */
  private charts: number[] = [];
  private chartsQuietUntil = 0;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  /** tell is called when an answer has come. */
  constructor(private readonly tell: () => void) {}

  /** What Apple said about a song. undefined: nothing yet, or Apple does not have it. */
  track(id: number): Track | undefined {
    return this.tracks.get(id);
  }

  /**
   * A new set of cards is on the page: one call for the songs that nobody asked about yet.
   * When the calls of this minute are used up it waits; a newer set of cards takes the place of one that still waits.
   * most: so many songs at once. The start page asks for all its covers in one call.
   * For a minute after an error there is no call at all, and none by itself afterwards: the next set of cards asks again.
   */
  want(ids: number[], most = SONGS): void {
    clearTimeout(this.waiting);
    const now = performance.now();
    const fresh = ids.filter((id) => !this.asked.has(id) && !ownNumber(id)).slice(0, most);
    if (!fresh.length || now < this.quietUntil) return;
    const oldest = this.calls.length < MOST ? undefined : this.calls[0];
    if (oldest !== undefined && now <= oldest + MINUTE) this.waiting = setTimeout(() => this.want(ids, most), oldest + MINUTE + 50 - now);
    else {
      this.calls = [...this.calls, now].slice(-MOST);
      void this.ask(fresh);
    }
  }

  private async ask(ids: number[]): Promise<void> {
    await this.lookup(ids);
    this.tell();
  }

  /** Apple's words about these songs. None after an error */
  private async lookup(ids: number[]): Promise<Record<string, unknown>[]> {
    for (const id of ids) this.asked.add(id);
    try {
      const { results } = await read<{ results: Record<string, unknown>[] }>(`lookup?id=${ids.join(",")}&country=IN`);
      for (const result of results) {
        const track = readTrack(result);
        if (track) this.tracks.set(Number(result.trackId), track);
      }
      return results;
    } catch {
      for (const id of ids) this.asked.delete(id);
      this.quietUntil = performance.now() + MINUTE;
      return [];
    }
  }

  /**
   * The songs of Apple's chart of one language, best first. genre: Apple's number, from charts.ts. null: not now. They are an extra, so this
   * never waits, never fails, and never keeps a cover from coming.
   */
  async chart(genre: number): Promise<ChartSong[] | null> {
    const now = performance.now();
    this.charts = this.charts.filter((at) => now <= at + MINUTE);
    if (this.charts.length >= CHARTS || now < Math.max(this.quietUntil, this.chartsQuietUntil)) return null;
    this.charts.push(now);
    try {
      const { feed } = await read<{ feed: { entry: (Entry | null)[] } }>(`in/rss/topsongs/limit=${CHART_SONGS}/genre=${genre}/json`);
      const songs = feed.entry.flatMap(readEntry).slice(0, CHART_SONGS);
      if (songs.length) return songs;
    } catch { /* the same as an empty one */ }
    this.chartsQuietUntil = performance.now() + CHART_REST;
    return null;
  }

  /** One song by its number, for a link to a song that may have left the chart. It is one of the calls for covers, and brings the cover too. null: not now, or there is none */
  async song(id: number): Promise<ChartSong | null> {
    const now = performance.now();
    const oldest = this.calls.length < MOST ? undefined : this.calls[0];
    if (now < this.quietUntil || (oldest !== undefined && now <= oldest + MINUTE)) return null;
    this.calls = [...this.calls, now].slice(-MOST);
    const x = (await this.lookup([id])).find(({ kind, trackId }) => kind === "song" && trackId === id);
    return (x && made(id, x.trackName, x.artistName, x.collectionName, x.releaseDate, x.primaryGenreName, x.trackExplicitness === "explicit")[0]) ?? null;
  }
}
