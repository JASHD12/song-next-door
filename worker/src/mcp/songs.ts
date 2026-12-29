// What /mcp and /a2a can do: three questions about songs, answered from small files that the build made (tools/ask/mcp-files.ts).
// No database, no model, no state. Nothing of a question is stored or logged.
import data from "../../../site/public/data/version.json" with { type: "json" };
import { songPage } from "../../../site/src/address.ts";
import type { Env } from "../env.ts";
import { Lines, Search, Ways } from "./pack.ts";

export const SHELVES = 256;
/** A song in facts.bin. page: only if the title gives another address */
export type Fact = [id: number, title: string, singers: string, film: string, year: number, language: string, page?: string];
/** next/<song number modulo 256>.json: its row, and the next songs best first. Without words: often played with it */
export type NextShelf = Record<string, [row: number, next: [row: number, why?: string][]]>;

export interface Told { song: number; title: string; singers?: string; film?: string; year?: number; language?: string; page: string; reason?: string }
/** What the caller can put right. The words are for a language model to read */
export class Wrong extends Error {}

/** The three large files, out of the site. They stay in the server's memory */
let kept: { search?: Search; ways?: Ways; facts?: Lines } = {};
/** For tests */
export const forget = (): void => { kept = {}; };

export class Songs {
  private readonly env: Pick<Env, "ASSETS">;
  private readonly origin: string;
  constructor(env: Pick<Env, "ASSETS">, origin: string) { this.env = env; this.origin = origin; }

  private async file(name: string): Promise<Response> {
    const reply = await this.env.ASSETS.fetch(`${this.origin}/data/${data.version}/mcp/${name}`);
    if (!reply.ok) throw new Error(`file: ${reply.status}`); // switched on without the build for it
    return reply;
  }
  private async search(): Promise<Search> { return (kept.search ??= new Search(await (await this.file("search.bin")).arrayBuffer())); }
  private async ways(): Promise<Ways> { return (kept.ways ??= new Ways(await (await this.file("ways.bin")).arrayBuffer())); }
  private async facts(): Promise<Lines> { return (kept.facts ??= new Lines(await (await this.file("facts.bin")).arrayBuffer())); }

  private tell(facts: Lines, rows: number[]): Told[] {
    return rows.map((row) => {
      const line = facts.of(row);
      if (!line) throw new Error("file: row");
      const [song, title, singers, film, year, language, page] = JSON.parse(line) as Fact;
      return { song, title, ...(singers && { singers }), ...(film && { film }), ...(year && { year }), ...(language && { language }), page: this.origin + (page ?? songPage(title, song)) };
    });
  }
  private async listOf(song: number): Promise<NextShelf[string]> {
    const shelf = await (await this.file(`next/${song % SHELVES}.json`)).json<NextShelf>();
    if (!Object.hasOwn(shelf, song)) throw new Wrong(`We have no song with the number ${song}. Numbers come from search_songs.`);
    return shelf[song]!;
  }

  async find(text: string, most: number): Promise<{ songs: Told[] }> {
    const [search, facts] = await Promise.all([this.search(), this.facts()]);
    return { songs: this.tell(facts, search.find(text, most)) };
  }

  async next(song: number, most: number): Promise<{ after: Told; songs: Told[] }> {
    const [[row, all], facts] = await Promise.all([this.listOf(song), this.facts()]), list = all.slice(0, most);
    const [after, ...songs] = this.tell(facts, [row, ...list.map(([next]) => next)]);
    return { after: after!, songs: songs.map((told, i) => ({ ...told, reason: list[i]![1] ?? `Often played with ${after!.title}` })) };
  }

  /** way: empty if there is none. Each song has the reason why it follows the one before it */
  async way(from: number, to: number): Promise<{ way: Told[] }> {
    const [[a], [b], ways, facts] = await Promise.all([this.listOf(from), this.listOf(to), this.ways(), this.facts()]);
    if (a === b) throw new Wrong("Both numbers are the same song. Choose two different ones.");
    const told = this.tell(facts, ways.find(a, b) ?? []);
    return { way: told.map((t, i) => (i ? { ...t, reason: `Often played with ${told[i - 1]!.title}` } : t)) };
  }
}
