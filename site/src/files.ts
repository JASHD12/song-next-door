// Everything the page loads from its own address. Sections 5 and 7.1 of HANDOVER.md.
import { CHARTS } from "./charts.ts";
import { placed } from "./folder.ts";
import { addChart, type Library, openLibrary } from "./library.ts";
import { chartRows } from "./lists.ts";
import { SERVER } from "./settings.ts";
import type { ChartSong, NextFile, SongFile } from "./types.ts";
import { fresh, type VideoFile } from "./videos.ts";

const SHELVES = 256; // the next lists are spread over this many files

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

  /** songs.json, ready for search and picks. again: do not trust the version number that the browser has kept. */
  async library(again: boolean): Promise<Library> {
    const { version } = await read<{ version: string }>("/data/version.json", again ? { cache: "no-cache" } : {});
    this.folder = `/data/${version}`;
    const [file, { renumber }] = await Promise.all([read<SongFile>(`${this.folder}/songs.json`), import("./moved.ts")]);
    const lib = await openLibrary(file, new Map(), rest);
    lib.renumber = renumber(lib.shop.moved);
    return lib;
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
   * The songs of Apple's chart of one language, once, unless loading failed. False if nothing was loaded now.
   * song: what a link asks for. It may have left the chart since, so our server is asked for it by its number if it is not among them.
   */
  async language(lib: Library, code: string, song?: number): Promise<boolean> {
    if (!SERVER || !CHARTS.has(code)) return false;
    const before = this.languages.get(code);
    if (before) {
      await before;
      if (!song || lib.shop.rowOf.has(song)) return false;
    }
    const coming = this.add(lib, `/api/new?chart=${code}${song ? `&song=${song}` : ""}`, code).then((songs) => songs !== null);
    if (!before) this.languages.set(code, coming);
    const came = await coming;
    if (!came && !before) this.languages.delete(code);
    return came;
  }

  /**
   * Adds the songs of Apple's chart that our own server knows. They are an extra: if this fails, the page carries on without a word.
   * In small pieces, because each song takes a phone several milliseconds. Returns the rows of all songs of the chart, for their list.
   */
  async chart(lib: Library): Promise<number[]> {
    const songs = SERVER ? await this.add(lib, "/api/new", "") : null;
    return songs ? chartRows(lib, songs) : [];
  }

  /** The songs of the answer, or null if none came. */
  private async add(lib: Library, address: string, from: string): Promise<ChartSong[] | null> {
    try {
      const { songs } = await read<{ songs: ChartSong[] }>(address);
      for (let i = 0; i < songs.length; i += 20) {
        addChart(lib, songs.slice(i, i + 20), from);
        await rest();
      }
      return songs;
    } catch {
      return null; // the site works without them
    }
  }
}
