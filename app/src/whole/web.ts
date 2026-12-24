// The whole web for the pretend phone: the website with its real data files and the real code of its server, Apple, and the place where the artist
// songs are. Nothing here ever leaves the computer. An address that nobody plays is a stray, and a stray fails the story.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { BUILT_IN } from "../data.ts";
import { MISSING, OFFLINE, type Sound } from "./sound.ts";

export const SITE = "https://songnextdoor.example";
export const SONGS = "https://songs.example";
/** The repository. Not "../../../" in one piece: rules.test.ts allows that to no file of the app */
const ROOT = join(process.cwd(), "..");
const text = (...path: string[]) => readFileSync(join(ROOT, ...path), "utf8");

export interface Call { address: URL; method: string; body: string; at: number; /** The page that was in sight */ page: string; /** Without cookies, and not to be kept */ quiet: boolean }
interface Reply { status: number; body: string; headers?: Record<string, string> }
const ok = (body: string): Reply => ({ status: 200, body });
const NONE: Reply = { status: 404, body: "<!doctype html><title>Not found</title>" };

/** What the worker needs of its surroundings, on the SQLite of Node */
interface Server { saveEvent(request: Request, env: unknown): Promise<Response>; newSongs(env: unknown): Promise<Response> }

export class Site {
  /** Not there at all: "down". The server behind it: "error" */
  state: "ok" | "down" | "error" = "ok";
  /** /app.json. null: there is none, so clips are off */
  app: string | null = null;
  /** The name in /data/version.json */
  version: string = BUILT_IN;
  /** Are the files of the list that is built into the app still there? */
  old = true;
  /** Song lists besides the built-in one, by version: the text of songs.json, and of next/<part>.json */
  readonly lists = new Map<string, { songs: string; next: (part: number) => string | null }>();
  readonly db = new DatabaseSync(":memory:");
  private readonly server = {
    ...require(join(ROOT, "worker/src/event.ts")) as object, ...require(join(ROOT, "worker/src/chart.ts")) as object,
  } as Server;

  constructor() { this.db.exec(text("worker/migrations/0001_start.sql")); }

  /** The votes that the server has saved */
  votes(): Record<string, unknown>[] {
    return this.db.prepare("SELECT sid, kind, from_id AS 'from', to_id AS 'to', card, src, version FROM events ORDER BY id").all().map((row) => ({ ...row }));
  }
  /** A song of Apple's chart, as the daily job would save it */
  chart(song: { id: number; title: string; credit: string; album?: string; year?: number; genre?: string }): void {
    this.db.prepare("INSERT INTO new_songs VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?, ?)")
      .run(song.id, song.title, song.credit, song.album ?? song.title, song.year ?? 2026, song.genre ?? "Bollywood", Date.now(), Date.now());
  }

  async answer({ address, method, body }: Call): Promise<Reply> {
    const path = address.pathname;
    if (path === "/app.json") return this.app === null ? NONE : ok(this.app);
    if (path === "/data/version.json") return ok(JSON.stringify({ version: this.version }));
    const [, version = "", name = "", part] = /^\/data\/([^/]+)\/(songs|next)(?:\/(\d+))?\.json$/.exec(path) ?? [];
    if (name) return this.file(version, name, part) ?? NONE;
    if (path === "/api/new" || path === "/api/event") return this.worker(path, method, body);
    return NONE;
  }
  private file(version: string, name: string, part: string | undefined): Reply | null {
    const list = this.lists.get(version);
    if (!list) return version === BUILT_IN && this.old ? ok(text("site/public/data", version, part ? `${name}/${part}.json` : `${name}.json`)) : null;
    const found = part ? list.next(Number(part)) : list.songs;
    return found === null ? null : ok(found);
  }
  private async worker(path: string, method: string, body: string): Promise<Reply> {
    const { db } = this;
    const always = { limit: async () => ({ success: true }) };
    const prepare = (sql: string) => ({
      bind: (...values: (string | number | null)[]) => ({
        run: async () => { db.prepare(sql).run(...values); }, all: async () => ({ results: db.prepare(sql).all(...values).map((row) => ({ ...row })) }),
      }),
    });
    const env = { DB: this.state === "error" ? { prepare() { throw new Error("no database"); } } : { prepare }, PER_ADDRESS: always, PER_TAB: always };
    const request = new Request(SITE + path, method === "GET" ? {} : { method, body, headers: { "content-length": String(Buffer.byteLength(body)) } });
    const reply = await (path === "/api/event" ? this.server.saveEvent(request, env) : this.server.newSongs(env));
    return { status: reply.status, body: await reply.text() };
  }
}

/** Apple's answers have the fields and names of a real one. All values are made up: see e2e/fake-apple.cjs */
export class Apple {
  state: "ok" | "down" | "busy" = "ok";
  /** Songs that Apple does not have */
  readonly missing = new Set<number>();

  answer({ address }: Call): Reply {
    if (this.state === "busy") return { status: 403, body: "" };
    const ids = (address.searchParams.get("id") ?? "").split(",").map(Number).filter((id) => id && !this.missing.has(id));
    return { ...ok(JSON.stringify({ resultCount: ids.length, results: ids.map(track) })), headers: { "content-type": "text/javascript; charset=utf-8" } };
  }
}
export const badge = (id: number) => `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`;
export const clip = (id: number) => `https://audio-ssl.itunes.apple.com/itunes-assets/test/${id}.m4a`;
export const cover = (id: number, size = 100) => `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/${size}x${size}bb.jpg`;
const track = (id: number) => ({
  wrapperType: "track", kind: "song", artistId: 1, collectionId: 2, trackId: id, artistName: "Test Singer", collectionName: "Test Film (Original Motion Picture Soundtrack)",
  trackName: `Test Song ${id}`, trackViewUrl: badge(id), previewUrl: clip(id), artworkUrl30: cover(id, 30), artworkUrl60: cover(id, 60), artworkUrl100: cover(id),
  releaseDate: "2022-07-17T12:00:00Z", trackExplicitness: "notExplicit", trackTimeMillis: 268000, country: "IND", currency: "INR", primaryGenreName: "Bollywood", isStreamable: true,
});

/** Where the artist songs lie: a catalogue and its files */
export class Shop {
  catalogue: { format: number; made: string; songs: { id: string; seconds: number; high: string; low: string }[] } | null = null;
  readonly missing = new Set<string>();
  answer({ address }: Call): Reply { return address.pathname === "/catalog.json" && this.catalogue ? ok(JSON.stringify(this.catalogue)) : NONE; }
}

export class Web {
  online = true;
  /** Milliseconds until an answer is there */
  wait = 40;
  readonly site = new Site();
  readonly apple = new Apple();
  readonly shop = new Shop();
  readonly calls: Call[] = [];
  readonly strays: string[] = [];

  /** The app's fetch. It answers and fails as Expo's own fetch does on a phone. `on`: this run of the phone still goes on */
  fetch(page: () => string, on: () => boolean) {
    return async (input: unknown, init: { method?: string; body?: unknown; signal?: AbortSignal; credentials?: string; headers?: Record<string, string> } = {}): Promise<unknown> => {
      const address = new URL(String(input));
      const call: Call = { address, method: init.method ?? "GET", body: typeof init.body === "string" ? init.body : "", at: Date.now(), page: page(), quiet: init.credentials === "omit" && init.headers?.["cache-control"] === "no-store" };
      this.calls.push(call);
      const { signal } = init;
      const stopped = () => Object.assign(new Error("fetch failed: The operation was aborted."), { cause: signal?.reason });
      if (signal?.aborted) throw stopped();
      await new Promise<void>((done, fail) => {
        const timer = setTimeout(done, this.wait);
        signal?.addEventListener("abort", () => { clearTimeout(timer); fail(stopped()); });
      });
      if (!on()) return new Promise(() => {});
      const { status, body, headers = {} } = await this.reply(call);
      const read = async () => { if (signal?.aborted) throw signal.reason; return body; };
      return {
        ok: status >= 200 && status < 300, status, url: address.href, headers: { get: (name: string) => headers[name.toLowerCase()] ?? null },
        text: read, json: async () => JSON.parse(await read()) as unknown,
      };
    };
  }
  private async reply(call: Call): Promise<Reply> {
    const { address } = call;
    const here = { [SITE]: this.site, [SONGS]: this.shop, "https://itunes.apple.com": this.apple }[address.origin];
    if (!here || (here === this.apple && address.pathname !== "/lookup")) this.strays.push(`${call.method} ${address.href}`);
    if (!here || !this.online || ("state" in here && here.state === "down")) throw new Error("fetch failed: Unable to resolve host");
    return here.answer(call);
  }

  /** What the loudspeaker finds behind an address */
  sound(address: string): Sound {
    const url = new URL(address);
    const file = url.pathname.slice(1);
    const song = url.origin === SONGS && this.shop.catalogue?.songs.find(({ high, low }) => high === file || low === file);
    const apple = url.hostname === "audio-ssl.itunes.apple.com";
    if (url.origin !== SONGS && !apple) this.strays.push(`sound ${address}`);
    if (!this.online || (apple && this.apple.state === "down")) return { code: OFFLINE };
    return apple ? { seconds: 30 } : song && !this.shop.missing.has(file) ? { seconds: song.seconds } : { code: MISSING };
  }

  /** Every path of the website that was asked for, in order */
  paths(): string[] { return this.calls.filter(({ address }) => address.origin === SITE).map(({ address }) => address.pathname); }
  /** The calls to Apple's lookup, each with its song numbers */
  asked(): number[][] {
    return this.calls.filter(({ address }) => address.hostname === "itunes.apple.com").map(({ address }) => (address.searchParams.get("id") ?? "").split(",").map(Number));
  }
}
