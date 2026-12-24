// The song list on the phone: opens it, renews it, loads the lists of next songs, adds chart songs and searches. Sections 6.1 to 6.5 of HANDOVER-APP.md.
// Nothing here ever fails for the listener: without the site or the cache folder there is the built-in list, and clues in place of the lists of next songs.
import type { Disk, Found, Kept, Key, Songs, Store } from "../contracts.ts";
import { BUILT_IN, builtIn, MADE } from "../data.ts";
import { addChart, CHARTS, type ChartSong, type Factors, factsOf, fromClues, type Library, type Moved, type Next, openLibrary, type SongFile } from "../shared.ts";
import { Names } from "./names.ts";

export interface SongsNeeds { store: Store; disk: Disk; /** "" for none */ site: string; fetch: typeof fetch; now: () => number; rest: () => Promise<void> }

/** One song list, opened. A newer one takes its place as a whole, so that a late answer for the old one changes nothing in the new one */
interface Open { lib: Library; version: string; names: Names; /** Rows whose next songs were worked out on the phone */ standIns: Set<number> }

const SECOND = 1000;
const HOUR = 3_600 * SECOND;
/** Then a song gets a stand-in for its list */
const PATIENCE = 5 * SECOND;
/** An unknown song waits so long for the chart */
const CHART_PATIENCE = 3 * SECOND;
/** If the site has not answered by then, the chart songs of the last answer come first */
const SOON = 1.5 * SECOND;
/** The phone itself would wait for ever. SMALL: any answer but songs.json, which has 910 KB */
const SMALL = 20 * SECOND;
const LARGE = 300 * SECOND;
const CHART_AGAIN = 6 * HOUR;
/** After no answer. Not sooner: every search and every song page would ask, and our server's free quota is for all */
const CHART_RETRY = 300 * SECOND;
/** "Lately on the chart" is no longer true for an older answer */
const CHART_OLD = 30 * 24 * HOUR;
/** Chart songs that are added without a rest: each takes a phone several milliseconds */
const PIECE = 20;
/** The site sends 200 */
const MOST_CHART = 500;
/** A song list with fewer songs is not a whole one */
const FEWEST = 1000;
/** Files over which the lists of next songs are spread */
const SHELVES = 256;
/** Nobody types more. A long text would only cost time */
const LETTERS = 100;
const LONGEST = 300;

const VERSION = /^[0-9a-f]{10}$/;
const DAY = /^\d{4}-\d\d-\d\d$/;

/** The site does not have this file, or not any more */
class Gone extends Error {}

/** undefined: it took longer than that. The work itself goes on */
async function within<T>(most: number, work: Promise<T>): Promise<T | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((done) => { timer = setTimeout(() => done(undefined), most); });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** null: this is not JSON */
function parsed(text: string | null | undefined): unknown {
  try {
    return JSON.parse(text ?? "");
  } catch {
    return null;
  }
}

/** The learned clues for chart songs. Older lists have none, and a newer one may write them in another way */
function areClues(clues: unknown): clues is Factors {
  const { language, years, no_year } = Object(clues) as Partial<Factors>;
  return Array.isArray(years) && years.length > 0 && [language, no_year, ...years].every((part) => Number.isFinite(part) && (part as number) > 0);
}

/** Old and new numbers of songs */
const areMoved = (moved: unknown): moved is Moved[] => Array.isArray(moved) && moved.every((pair) => Array.isArray(pair) && Number.isSafeInteger(pair[0]) && Number.isSafeInteger(pair[1]));

/** A whole and usable song list of this version, or null. Checked so far that nothing that uses it can stumble */
function listIn(text: string | null, version: string): SongFile | null {
  const file = parsed(text) as SongFile | null;
  try {
    if (!file || file.version !== version || !DAY.test(file.made) || !(file.songs.length > FEWEST) || typeof file.languages !== "object" || !Array.isArray(file.music)) return null;
    const { films, singers } = file;
    const good = films.every(([name]) => typeof name === "string") && singers.every((name) => typeof name === "string") && file.songs.every(([id, title, film, who, year, language]) =>
      Number.isSafeInteger(id) && typeof title === "string" && (film === -1 || films[film]) && who.every((singer) => singers[singer] !== undefined) && Number.isInteger(year) && typeof language === "string");
    if (!areMoved(file.moved)) delete file.moved; // as if no number had been wrong
    if (!areClues(file.clues)) delete file.clues; // without them the songs work as well as ever
    return good ? file : null;
  } catch {
    return null; // a row that is no row, for example
  }
}

/** The next songs of the song with this number in a file of the site, or null */
function nextIn(text: string, id: number, songs: number): Next[] | null {
  const list = (parsed(text) as Record<string, Next[]> | null)?.[id];
  const good = Array.isArray(list) && list.every((next) => Array.isArray(next) && Number.isInteger(next[0]) && next[0] >= 0 && next[0] < songs && Number.isFinite(next[1]) && Number.isInteger(next[2]));
  return good ? list : null;
}

/** The songs in an answer of /api/new, without those that are not whole. null: this is no such answer */
function chartIn(answer: unknown): ChartSong[] | null {
  const songs = (answer as { songs?: unknown } | null)?.songs;
  if (!Array.isArray(songs)) return null;
  return (songs as (Partial<ChartSong> | null)[]).slice(0, MOST_CHART).flatMap((song) => {
    const { id, title, credit, album, year, genre, explicit } = song ?? {};
    if (!Number.isSafeInteger(id) || typeof title !== "string" || !title || typeof credit !== "string" || typeof album !== "string") return [];
    return [{ id: id as number, title: title.slice(0, LONGEST), credit: credit.slice(0, LONGEST), album: album.slice(0, LONGEST), year: Number.isInteger(year) ? (year as number) : 0, genre: String(genre).slice(0, LONGEST), explicit: explicit === true }];
  });
}

/** The last answer of /api/new, from the setting `chart`: when it came, and its songs in their order. null: there is none, or it is too old */
export function lastChart(text: string | undefined, now: number): { at: number; songs: ChartSong[] } | null {
  const { at, ...last } = (parsed(text) ?? {}) as { at?: unknown };
  return typeof at === "number" && Math.abs(now - at) < CHART_OLD ? { at, songs: chartIn(last) ?? [] } : null;
}

/** The last answers of /api/new?chart=kn, from the setting `charts`: as above, by language. Without those that are too old or cannot be read */
export function lastCharts(text: string | undefined, now: number): Map<string, { at: number; songs: ChartSong[] }> {
  return new Map(Object.entries(Object(parsed(text))).flatMap(([code, answer]) => {
    const last = CHARTS.has(code) && lastChart(JSON.stringify(answer), now);
    return last ? [[code, last]] : [];
  }));
}

/** When we last asked for a chart, how long that counts, and the work that followed */
interface Asking { at: number; pause: number; work: Promise<void> }

export class PhoneSongs implements Songs {
  private list: Open | null = null;
  private opening: Promise<void> | null = null;
  /** Work that goes on, by name, so that nothing is ever loaded twice at the same time */
  private readonly going = new Map<string, Promise<unknown>>();
  /** All chart songs of this run, and the language whose chart each came with, "" for the India chart. A newer list needs them again */
  private readonly charted = new Map<number, { song: ChartSong; from: string }>();
  /** By language, "" for the India chart */
  private readonly asked = new Map<string, Asking>();
  /** Whoever waits for a chart song looks again after every piece */
  private readonly waiting = new Set<() => void>();
  private readonly watchers = new Set<{ tell: () => void }>();

  constructor(readonly needs: SongsNeeds) {}

  get lib(): Library | null { return this.list?.lib ?? null; }
  get version(): string { return this.list?.version ?? ""; }

  open(): Promise<void> { return (this.opening ??= this.begin()); }

  async next(rows: number[]): Promise<void> {
    if (!this.list) return;
    const { shop } = this.list.lib;
    const ids = rows.flatMap((row) => shop.songs[row]?.id ?? []); // a newer list may take over meanwhile
    if (this.needs.site) {
      void this.charts();
      await within(PATIENCE, this.fill(ids, true));
    }
    const { lib, standIns } = this.list;
    for (const id of ids) {
      const row = lib.shop.rowOf.get(id);
      if (row === undefined || lib.shop.next.has(row)) continue;
      lib.shop.next.set(row, fromClues(lib.shop, lib.shop.song(row)));
      standIns.add(row);
    }
  }

  standIn(row: number): boolean { return this.list?.standIns.has(row) ?? false; }

  find(text: string): Found {
    if (!this.list) return { songs: [], films: [], singers: [] };
    void this.charts();
    const asked = text.slice(0, LETTERS);
    return { songs: this.list.lib.index.find(asked), ...this.list.names.find(asked) };
  }

  rowOf(key: Key): number | undefined {
    const [, id] = /^a:(\d{1,15})$/.exec(key) ?? [];
    return id ? this.list?.lib.shop.rowOf.get(Number(id)) : undefined;
  }

  keyOf(row: number): Key { return `a:${this.there().shop.song(row).id}`; }

  kept(row: number): Kept {
    const lib = this.there();
    const { title, singers, film } = factsOf(lib, row);
    const { year, language } = lib.shop.song(row);
    return { key: this.keyOf(row), title, singers, film, year, language };
  }

  async wait(id: number, charts: string[] = []): Promise<number | undefined> {
    await this.open();
    const row = () => this.list?.lib.shop.rowOf.get(id);
    if (row() !== undefined || !this.needs.site) return row();
    let look = () => {};
    const came = new Promise<void>((done) => { look = () => { if (row() !== undefined) done(); }; });
    this.waiting.add(look);
    await within(CHART_PATIENCE, Promise.race([Promise.all([this.chart(), ...charts.filter((code) => CHARTS.has(code)).map((code) => this.chart(code))]), came]));
    this.waiting.delete(look);
    return row();
  }

  watch(tell: () => void): () => void {
    const watcher = { tell }; // the same function may watch twice, and each ends for itself
    this.watchers.add(watcher);
    return () => { this.watchers.delete(watcher); };
  }

  /** A watcher may end another one, or itself, while it is told */
  private tell(): void {
    for (const watcher of [...this.watchers]) if (this.watchers.has(watcher)) watcher.tell();
  }

  private there(): Library {
    if (!this.list) throw new Error("the songs are not open yet");
    return this.list.lib;
  }

  // ---- Opening and renewing. The setting `list` names the newest list that was loaded: it is in the cache folder, if it is not older than the app's own

  private async begin(): Promise<void> {
    this.list = await this.settle((await this.cached()) ?? (await this.unfold(builtIn())));
    this.tell();
    void this.later();
  }

  /** After opening, one thing after the other, so that a slow phone and a slow connection have room for the listener */
  private async later(): Promise<void> {
    await this.tidy();
    if (!this.needs.site) return;
    await this.chart();
    await this.renew();
    await this.charts();
  }

  /** Before anybody sees the list, the library gets the numbers that it has for songs whose number was wrong. If it cannot, the next start tries again */
  private async settle(list: Open): Promise<Open> {
    await this.needs.store.renumber(list.lib.shop.moved).catch(() => {});
    return list;
  }

  private async unfold(file: SongFile): Promise<Open> {
    const { rest } = this.needs;
    const lib = await openLibrary(file, new Map(), rest);
    const names = new Names(lib);
    for (let row = 0; row < lib.shop.shipped; row++) {
      names.add(row);
      if (row % 1000 === 999) await rest();
    }
    return { lib, version: file.version, names, standIns: new Set() };
  }

  /** The setting `list` */
  private known(): { version: string; made: string } | null {
    const { version, made } = (parsed(this.needs.store.setting("list")) ?? {}) as { version?: unknown; made?: unknown };
    return typeof version === "string" && VERSION.test(version) && typeof made === "string" && DAY.test(made) ? { version, made } : null;
  }

  /** The list in the cache folder, or null if the built-in one is newer or this one cannot be used. Then it is deleted */
  private async cached(): Promise<Open | null> {
    const known = this.known();
    if (!known || known.made < MADE || known.version === BUILT_IN) return null;
    try {
      const file = listIn(await this.needs.disk.read(`songs/${known.version}/songs.json`), known.version);
      if (file) return await this.unfold(file);
    } catch { /* as if it were not there */ }
    await this.remove(`songs/${known.version}`);
    this.keep("list", null);
    return null;
  }

  /** Clears lists away that no longer count: other versions, and what is there while the built-in list is open */
  private async tidy(): Promise<void> {
    for (const folder of ["songs", "next"]) {
      const names = await this.needs.disk.list(folder).catch(() => []);
      for (const name of names) if (name !== this.version) await this.remove(`${folder}/${name}`);
    }
  }

  /** Once per start: a newer list is loaded, for the next start */
  private async renew(): Promise<void> {
    try {
      const version = await this.newest();
      if (version === BUILT_IN) {
        if (this.known()) this.keep("list", null); // the next start needs nothing but the app's own
      } else if (version !== this.version && version !== this.known()?.version) await this.bring(version);
    } catch { /* the next start tries again */ }
  }

  /** The version that the site has now */
  private newest(): Promise<string> {
    return this.once("version", async () => {
      const { version } = (parsed(await this.load("/data/version.json", SMALL)) ?? {}) as { version?: unknown };
      if (typeof version !== "string" || !VERSION.test(version)) throw new Error("no version");
      return version;
    });
  }

  /** Loads a song list. In the cache folder it stays only if a next start would take it */
  private bring(version: string): Promise<SongFile> {
    return this.once(`songs/${version}`, async () => {
      const text = await this.load(`/data/${version}/songs.json`, LARGE);
      const file = listIn(text, version);
      if (!file) throw new Error("not a whole song list");
      // An older list than the app's own is only remembered, so that not every start loads it again
      if (file.made < MADE || (await this.save(`songs/${version}/songs.json`, text))) this.keep("list", JSON.stringify({ version, made: file.made }));
      return file;
    });
  }

  /** The list on the phone is too old for the site's lists of next songs, so the newest takes over at once. false: there is none */
  private changeOver(old: Open): Promise<boolean> {
    return this.once("change", async () => {
      if (this.list !== old) return true;
      const version = await this.newest();
      if (version === old.version) return false;
      const loaded = this.known()?.version === version ? await this.needs.disk.read(`songs/${version}/songs.json`).catch(() => null) : null;
      const list = await this.unfold(version === BUILT_IN ? builtIn() : (listIn(loaded, version) ?? (await this.bring(version))));
      for (const from of ["", ...CHARTS]) {
        const songs = [...this.charted.values()].flatMap((one) => (one.from === from ? [one.song] : []));
        for (let i = 0; i < songs.length; i += PIECE) {
          this.add(list, songs.slice(i, i + PIECE), from);
          await this.needs.rest();
        }
      }
      this.list = await this.settle(list);
      this.tell();
      void this.tidy();
      return true;
    });
  }

  // ---- Next songs

  /** Gets the real lists of these songs. Whatever does not come is left out. change: the list may be changed for it */
  private async fill(ids: number[], change: boolean): Promise<void> {
    const { list } = this;
    if (!list) return;
    const { shop } = list.lib;
    const rows = ids.flatMap((id) => shop.rowOf.get(id) ?? []).filter((row) => row < shop.shipped && (!shop.next.has(row) || list.standIns.has(row)));
    let gone = false;
    await Promise.all(rows.map((row) => this.real(list, row).catch((fault) => { gone ||= fault instanceof Gone; })));
    if (gone && change && (await this.changeOver(list).catch(() => false))) await this.fill(ids, false);
  }

  /** Only the list of this song is kept in memory: a file holds those of about 47 songs */
  private async real(list: Open, row: number): Promise<void> {
    const { shop } = list.lib;
    const { id } = shop.song(row);
    const path = `next/${list.version}/${id % SHELVES}.json`;
    const text = await this.once(path, async () => {
      const there = await this.needs.disk.read(path).catch(() => null);
      if (there !== null) return there;
      const loaded = await this.load(`/data/${list.version}/next/${id % SHELVES}.json`, SMALL);
      if (nextIn(loaded, id, shop.shipped)) await this.save(path, loaded);
      return loaded;
    });
    const next = nextIn(text, id, shop.shipped);
    if (!next) {
      await this.remove(path);
      throw new Error("not a whole file");
    }
    shop.next.set(row, next);
    list.standIns.delete(row);
  }

  // ---- Chart songs

  /**
   * All charts of this listener: that of India, then those of the chosen languages, one after the other. Which languages somebody chose
   * says something about them, so our server hears it only after the yes of section 7.5.
   */
  private charts(): Promise<void> {
    return this.once("charts", async () => {
      await this.chart();
      for (const code of this.chosen()) await this.chart(code);
    });
  }

  private chosen(): string[] {
    const { store } = this.needs;
    if (store.setting("send") !== "yes") return [];
    return [...new Set((store.setting("languages") ?? "").split(","))].filter((code) => CHARTS.has(code));
  }

  /**
   * from: a language, "" for the India chart. Asks once per start, and again when the last answer is six hours old, or five minutes after
   * no answer. It ends when all songs are in
   */
  private chart(from = ""): Promise<void> {
    const { now, site } = this.needs;
    const before = this.asked.get(from);
    if (!site || (before && Math.abs(now() - before.at) < before.pause)) return before?.work ?? Promise.resolve();
    const asking: Asking = { at: now(), pause: CHART_AGAIN, work: Promise.resolve() };
    this.asked.set(from, asking);
    asking.work = this.askChart(from, asking).catch(() => {}); // the app works without them
    return asking.work;
  }

  private async askChart(from: string, asking: Asking): Promise<void> {
    const { store, now } = this.needs;
    const last = from ? lastCharts(store.setting("charts"), now()).get(from) : lastChart(store.setting("chart"), now());
    // The chart of a language is new once a day. So a new start does not ask again so soon: our server's free quota is for all
    if (from && last?.songs.length && Math.abs(now() - last.at) < CHART_AGAIN) {
      asking.at = last.at;
      return this.put(last.songs, from);
    }
    const answer = this.load(`/api/new${from && `?chart=${from}`}`, SMALL).then((text) => chartIn(parsed(text))).catch(() => null);
    let songs = await within(SOON, answer);
    if (!songs) {
      if (last) await this.put(last.songs, from);
      songs = await answer;
    }
    if (!songs) {
      asking.pause = CHART_RETRY;
      return;
    }
    if (!from) this.keep("chart", JSON.stringify({ at: now(), songs }));
    else this.keepCharts(from, songs);
    await this.put(songs, from);
  }

  /** Only those of chosen languages stay on the phone, not one that a link has named */
  private keepCharts(from: string, songs: ChartSong[]): void {
    const { store, now } = this.needs;
    const chosen = this.chosen();
    if (!chosen.includes(from)) return;
    const all = lastCharts(store.setting("charts"), now()).set(from, { at: now(), songs });
    this.keep("charts", JSON.stringify(Object.fromEntries([...all].filter(([code]) => chosen.includes(code)))));
  }

  /** Adds chart songs to the list that is open, in pieces. If a newer list takes over in between, it has them all already */
  private async put(songs: ChartSong[], from: string): Promise<void> {
    for (const song of songs) this.charted.set(song.id, { song, from: this.charted.get(song.id)?.from ?? from });
    let added = false;
    for (let i = 0; i < songs.length && this.list; i += PIECE) {
      if (this.add(this.list, songs.slice(i, i + PIECE), from)) added = true;
      for (const look of [...this.waiting]) look();
      await this.needs.rest();
    }
    if (added) this.tell();
  }

  private add(list: Open, songs: ChartSong[], from: string): boolean {
    const rows = addChart(list.lib, songs, from);
    for (const row of rows) list.names.add(row);
    return rows.length > 0;
  }

  // ---- The site and the cache folder

  private once<T>(name: string, work: () => Promise<T>): Promise<T> {
    const running = this.going.get(name) as Promise<T> | undefined;
    if (running) return running;
    const started = work().finally(() => { this.going.delete(name); });
    this.going.set(name, started);
    return started;
  }

  /** Without cookies, and past the phone's own cache for web answers: what we want to keep, we keep ourselves */
  private async load(address: string, most: number): Promise<string> {
    const stop = new AbortController();
    const text = await within(most, (async () => {
      const reply = await this.needs.fetch(this.needs.site + address, { signal: stop.signal, credentials: "omit", headers: { "cache-control": "no-store" } });
      if (reply.status === 404) throw new Gone(address);
      if (!reply.ok) throw new Error(`${address}: ${reply.status}`);
      return reply.text();
    })());
    if (text !== undefined) return text;
    stop.abort();
    throw new Error(`${address}: no answer`);
  }

  /** Under another name first, so that nobody ever reads half a file. false: it is not there, perhaps the phone is full */
  private async save(path: string, text: string): Promise<boolean> {
    const { disk } = this.needs;
    const part = `${path}.part`;
    try {
      await disk.write(part, text);
      if ((await disk.read(part)) !== text) throw new Error("only a part of it was written");
      await disk.move(part, path);
      return true;
    } catch {
      await this.remove(part);
      return false;
    }
  }

  private async remove(path: string): Promise<void> { await this.needs.disk.remove(path).catch(() => {}); }

  /** What the store cannot write is asked for again at the next start */
  private keep(name: "list" | "chart" | "charts", value: string | null): void { this.needs.store.set(name, value).catch(() => {}); }
}
