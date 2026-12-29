// Everything the page loads from its own address, and the songs that it adds to them. Sections 5 and 7.1 of HANDOVER.md.
import type { Apple } from "./apple.ts";
import { GENRE_OF } from "./charts.ts";
import { placed } from "./folder.ts";
import { addChart, type Library, openLibrary } from "./library.ts";
import { chartRows } from "./lists.ts";
import { SERVER } from "./settings.ts";
import type { ChartSong, NextFile, SongFile } from "./types.ts";
import { fresh, type VideoFile } from "./videos.ts";

export const SHELVES = 256; // the next lists are spread over this many files

/** Lets the page answer taps in between. */
const rest = () => new Promise<void>((done) => setTimeout(done));

async function read<T>(address: string, init?: RequestInit): Promise<T> {
  const reply = await fetch(placed(address), init);
  if (!reply.ok) throw new Error(`${address}: ${reply.status}`);
  return (await reply.json()) as T;
}

export class Files {
  private folder = "";
  private readonly shelves = new Map<number, Promise<void>>();
  /** The charts of single languages that are here or on their way */
  private readonly languages = new Map<string, Promise<boolean>>();
  /** Where they come from. None on a site without clips, which never calls Apple */
  apple?: Pick<Apple, "chart" | "song">;

  /** songs.json, ready for search and picks. again: do not trust the version number that the browser has kept. */
  async library(again: boolean): Promise<Library> {
    const { version } = await read<{ version: string }>("/data/version.json", again ? { cache: "no-cache" } : {});
    this.folder = `/data/${version}`;
    return openLibrary(await read<SongFile>(`${this.folder}/songs.json`), new Map(), rest);
  }

  /** Loads the lists of next songs that these songs need. Every file is loaded once, unless loading failed. */
  async next(lib: Library, rows: number[]): Promise<void> {
    await Promise.all(rows.filter((row) => !lib.shop.next.has(row)).map((row) => this.shelf(lib, lib.shop.song(row).id % SHELVES)));
  }

  private shelf(lib: Library, n: number): Promise<void> {
    let loading = this.shelves.get(n);
    if (!loading) {
      loading = read<NextFile>(`${this.folder}/next/${n}.json`).then((lists) => {
        for (const [id, list] of Object.entries(lists)) {
          const row = lib.shop.rowOf.get(Number(id));
          if (row !== undefined) lib.shop.next.set(row, list);
        }
      });
      loading.catch(() => this.shelves.delete(n));
      this.shelves.set(n, loading);
    }
    return loading;
  }

  /** For each row its video at YouTube, "" for none. Empty without a list that we may use: then other apps play the full songs. */
  async videos(lib: Library): Promise<string[]> {
    try {
      const list = await read<VideoFile>("/data/videos.json", { priority: "low" });
      return fresh(list, lib.file.version) ? list.videos : [];
    } catch {
      return [];
    }
  }

  /**
   * The songs of Apple's chart of one language, once, unless loading failed. False if nothing was loaded now. The visitor's browser asks Apple
   * itself, because Apple does not answer our server. They stay in memory only.
   */
  async language(lib: Library, code: string): Promise<boolean> {
    const genre = GENRE_OF.get(code);
    if (!SERVER || !this.apple || !genre) return false;
    const before = this.languages.get(code);
    if (before) {
      await before;
      return false;
    }
    const coming = this.apple.chart(genre).then((songs) => this.put(lib, songs, code));
    this.languages.set(code, coming);
    const came = await coming;
    if (!came) this.languages.delete(code);
    return came;
  }

  /** One song that a link asks for, by its number: it may have left the chart of this language since the link was made. */
  async song(lib: Library, code: string, id: number): Promise<boolean> {
    if (!SERVER || !this.apple || !GENRE_OF.has(code)) return false;
    const song = await this.apple.song(id);
    return this.put(lib, song && [song], code);
  }

  /**
   * Adds the songs of Apple's India chart that our own server knows. They are an extra: if this fails, the page carries on without a word.
   * Returns the rows of all songs of the chart, for their list.
   */
  async chart(lib: Library): Promise<number[]> {
    if (!SERVER) return [];
    try {
      const { songs } = await read<{ songs: ChartSong[] }>("/api/new");
      await this.put(lib, songs, "");
      return chartRows(lib, songs);
    } catch {
      return []; // the site works without them
    }
  }

  /** In small pieces, because each song takes a phone several milliseconds. False if there are none. */
  private async put(lib: Library, songs: ChartSong[] | null, from: string): Promise<boolean> {
    if (!songs) return false;
    for (let i = 0; i < songs.length; i += 20) {
      addChart(lib, songs.slice(i, i + 20), from);
      await rest();
    }
    return true;
  }
}
