// The song list with a pretend site, a pretend clock and a pretend cache folder. Tests 8, 9, 10, 11, 16 and 17 of section 13 of HANDOVER-APP.md, as far as they are not about drawing.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import type { Setting, Store } from "../contracts.ts";
import { type ChartSong, type NextFile, picks, type SongFile } from "../shared.ts";
import { PretendDisk } from "../test/disk.ts";
import { PhoneSongs } from "./songs.ts";

const OWN = "aaaaaaaaaa", NEW = "bbbbbbbbbb";
const SONGS = 1200;

/** Made-up songs, 30 to a film and 24 to a singer. turned: the same songs in the opposite order, so that every row is another one */
function list(version: string, made: string, turned = false): SongFile {
  const songs = Array.from({ length: SONGS }, (_, i): SongFile["songs"][number] => [5000 + i, `Song ${i}`, i % 40, [i % 50], 2000 + (i % 20), i % 3 ? "hi" : "ta", 0]);
  if (turned) songs.reverse();
  return { version, made, languages: { hi: "Hindi", ta: "Tamil" }, films: Array.from({ length: 40 }, (_, i) => [`Film ${i}`, 1]), singers: Array.from({ length: 50 }, (_, i) => `Singer ${i}`), music: [], songs };
}
const mockOwn = list(OWN, "2026-12-01");
jest.mock("../data.ts", () => ({ BUILT_IN: "aaaaaaaaaa", MADE: "2026-12-01", builtIn: () => mockOwn }));

/** next/<n>.json of a list: each song is followed by the 40 rows after it */
const lists = (file: SongFile, n: number): NextFile => Object.fromEntries(file.songs.flatMap(([id], row) =>
  (id % 256 === n ? [[id, Array.from({ length: 40 }, (_, k): [number, number, 0] => [(row + k + 1) % SONGS, 100 - k, 0])]] : [])));

const chart = (n: number, more: Partial<ChartSong> = {}): ChartSong => ({ id: 9000 + n, title: `Naya ${n}`, credit: `Singer 1 & Nayi Awaaz ${n}`, album: `Naya Album ${n}`, year: 2026, genre: "Bollywood", explicit: false, ...more });

/** The website. Answers: a text, a number for a fault, or a wait of so many milliseconds before the usual answer */
class PretendSite {
  readonly asked: string[] = [];
  readonly answers = new Map<string, string | number>();
  readonly slow = new Map<string, number>();
  offline = false;
  /** The charts of single languages */
  readonly charts: Record<string, unknown[]> = {};
  constructor(public file: SongFile = mockOwn, public chart: unknown[] = []) {}

  fetch = (async (address: string) => {
    const path = address.replace("https://site.example", "");
    this.asked.push(path);
    if (this.offline) throw new TypeError("Network request failed");
    const wait = this.slow.get(path);
    if (wait) await new Promise((done) => setTimeout(done, wait));
    const answer = this.answers.get(path) ?? this.usual(path);
    return { ok: typeof answer === "string", status: typeof answer === "string" ? 200 : answer, text: async () => answer };
  }) as unknown as typeof fetch;

  private usual(path: string): string | number {
    if (path === "/data/version.json") return JSON.stringify({ version: this.file.version });
    if (path === "/api/new") return JSON.stringify({ songs: this.chart });
    const songs = this.charts[/^\/api\/new\?chart=(\w+)$/.exec(path)?.[1] ?? ""];
    if (songs) return JSON.stringify({ songs });
    if (path === `/data/${this.file.version}/songs.json`) return JSON.stringify(this.file);
    const [, n] = new RegExp(`^/data/${this.file.version}/next/(\\d+)\\.json$`).exec(path) ?? [];
    return n ? JSON.stringify(lists(this.file, Number(n))) : 404;
  }
  /** How often it was asked for this */
  times(path: string): number { return this.asked.filter((other) => other.includes(path)).length; }
}

/** Of the store, only the settings are needed here */
class Settings extends Map<Setting, string> {
  /** What the library heard about songs with another number, from each list that opened */
  readonly moved: ReadonlyMap<number, number>[] = [];
  readonly store = { setting: (name: Setting) => this.get(name), set: async (name: Setting, value: string | null) => { if (value === null) this.delete(name); else this.set(name, value); }, renumber: async (moved: ReadonlyMap<number, number>) => { this.moved.push(moved); } } as unknown as Store;
}

const SITE = "https://site.example";
/** One phone: what is in it survives start(), a new start of the app */
function phone(site = new PretendSite(), address = SITE) {
  const settings = new Settings();
  const disk = new PretendDisk();
  const start = () => new PhoneSongs({ store: settings.store, disk, site: address, fetch: site.fetch, now: Date.now, rest: async () => {} });
  return { site, settings, disk, start };
}
/** Time goes on, and everything that is under way */
const pass = (seconds = 0) => jest.advanceTimersByTimeAsync(seconds * 1000);
async function opened(songs: PhoneSongs): Promise<PhoneSongs> {
  await songs.open();
  await pass();
  return songs;
}
const titles = (songs: PhoneSongs, rows: number[]) => rows.map((row) => songs.kept(row).title);
/** Five cards after this song */
const cards = (songs: PhoneSongs, row: number) => (songs.lib ? picks(songs.lib.shop, [row]) : []);

beforeEach(() => { jest.useFakeTimers({ now: new Date("2026-12-24T10:00:00Z") }); });
afterEach(() => { jest.useRealTimers(); });

it("test 16: without a connection from the very first start, search, a song and five cards", async () => {
  const { site, start } = phone();
  site.offline = true;
  const songs = await opened(start());
  expect(songs.version).toBe(OWN);
  const row = songs.find("song 77").songs[0] ?? -1;
  expect(songs.kept(row)).toEqual({ key: "a:5077", title: "Song 77", singers: ["Singer 27"], film: "Film 37", year: 2017, language: "hi" });
  await songs.next([row]);
  expect(cards(songs, row)).toHaveLength(5);
  expect(songs.standIn(row)).toBe(true);
  // The reasons are true: the same film, the same singer, or popular in the language
  for (const { row: other, reason } of cards(songs, row)) {
    const next = songs.kept(other);
    expect(reason === 1 ? next.film : reason === 2 ? next.singers[0] : next.language).toBe(reason === 1 ? "Film 37" : reason === 2 ? "Singer 27" : "hi");
  }
});

it("without a website there is no call at all, and stand-ins come at once", async () => {
  const { site, start } = phone(new PretendSite(), "");
  const songs = await opened(start());
  await songs.next([3, 4]);
  expect([songs.standIn(3), songs.standIn(4), songs.standIn(5)]).toEqual([true, true, false]);
  expect(await songs.wait(9001)).toBeUndefined();
  songs.find("song");
  await pass(7 * 3600);
  songs.find("song");
  expect(site.asked).toEqual([]);
});

it("test 8: letters typed while the songs open give results as soon as they are there", async () => {
  const songs = phone().start();
  expect([songs.lib, songs.version, songs.find("song 12"), songs.rowOf("a:5001")]).toEqual([null, "", { songs: [], films: [], singers: [] }, undefined]);
  const seen: string[] = [];
  songs.watch(() => { seen.push(titles(songs, songs.find("song 12").songs)[0] ?? ""); });
  await Promise.all([songs.open(), songs.open()]);
  expect(seen).toEqual(["Song 12"]);
});

const known = (version: string, made: string) => JSON.stringify({ version, made });
const whole = JSON.stringify(list(NEW, "2026-12-20", true));
it.each([
  ["half", whole.slice(0, whole.length / 2)],
  ["of another version", whole.replace(NEW, "cccccccccc")],
  ["with too few songs", JSON.stringify({ ...list(NEW, "2026-12-20"), songs: list(NEW, "2026-12-20").songs.slice(0, 1000) })],
  ["with a row that is no song", whole.replace(/\[5100,[^\]]*\][^\]]*\]/, "7")],
  ["with a singer whom nobody knows", whole.replace(/\[5100,("[^"]*"),(\d+),\[\d+\]/, "[5100,$1,$2,[99]")],
  ["empty", ""],
  ["missing", null],
])("test 9: a list in the cache folder that is broken (%s) is deleted, and the built-in one opens", async (_, text) => {
  const { settings, disk, start } = phone(new PretendSite(), "");
  settings.set("list", known(NEW, "2026-12-20"));
  if (text !== null) disk.files.set(`songs/${NEW}/songs.json`, text);
  expect(text).not.toBe(whole);
  const songs = await opened(start());
  expect([songs.version, songs.lib?.shop.shipped, disk.files.size, settings.get("list")]).toEqual([OWN, SONGS, 0, undefined]);
});

it("test 10: a newer list is loaded in the background and used from the next start on", async () => {
  const { site, settings, disk, start } = phone();
  const first = await opened(start());
  await first.next([10]);
  expect([...disk.files.keys()]).toEqual([`next/${OWN}/${5010 % 256}.json`]);
  site.file = list(NEW, "2026-12-20", true);
  site.answers.set(`/data/${OWN}/next/${5011 % 256}.json`, JSON.stringify(lists(mockOwn, 5011 % 256))); // the site keeps its two newest versions
  const second = await opened(start());
  const told = jest.fn();
  second.watch(told);
  expect([second.version, second.rowOf("a:5010"), settings.get("list")]).toEqual([OWN, 10, known(NEW, "2026-12-20")]);
  await second.next([10, 11]);
  expect([second.version, second.standIn(11), told.mock.calls.length]).toEqual([OWN, false, 0]);
  const third = await opened(start());
  expect([third.version, third.rowOf("a:5010"), third.kept(third.rowOf("a:5010") ?? 0).title]).toEqual([NEW, SONGS - 11, "Song 10"]);
  expect([...disk.files.keys()]).toEqual([`songs/${NEW}/songs.json`]); // what belonged to the old list is gone
  expect([site.times(`${NEW}/songs.json`), site.times(`${OWN}/songs.json`)]).toEqual([1, 0]);
});

it("test 10: a missing file of next songs changes over at once, and the song on screen stays", async () => {
  const { site, disk, start } = phone(new PretendSite(mockOwn, [chart(1), chart(2)]));
  site.answers.set("/data/version.json", known(OWN, "")); // at the start, the site is not newer yet
  const songs = await opened(start());
  const row = songs.rowOf("a:5077") ?? -1;
  const key = songs.keyOf(row);
  site.file = list(NEW, "2026-12-20", true);
  site.answers.clear();
  const seen: string[] = [];
  songs.watch(() => { seen.push(songs.version); });
  // Two pages ask at once: one change is enough
  await Promise.all([songs.next([row]), songs.next([row, 5])]);
  expect(seen).toEqual([NEW]);
  const now = songs.rowOf(key) ?? -1;
  expect([now, songs.kept(now).title, songs.standIn(now)]).toEqual([SONGS - 78, "Song 77", false]);
  expect(titles(songs, cards(songs, now).map((card) => card.row))).toEqual(["Song 76", "Song 75", "Song 74", "Song 73", "Song 72"]);
  // Chart songs are there as before
  expect(titles(songs, songs.find("naya 2").songs)[0]).toBe("Naya 2");
  expect(songs.find("naya album 2").films).toEqual([{ name: "Naya Album 2", of: 9002 }]);
  await pass();
  expect([site.times(`${NEW}/songs.json`), [...disk.files.keys()].filter((path) => path.includes(OWN))]).toEqual([1, []]);
});

it("a list that was loaded for the next start is there for the change, without a second load", async () => {
  const { site, start } = phone(new PretendSite(list(NEW, "2026-12-20", true)));
  const songs = await opened(start());
  await songs.next([0]);
  expect([songs.version, site.times(`${NEW}/songs.json`), songs.standIn(songs.rowOf("a:5000") ?? -1)]).toEqual([NEW, 1, false]);
});

it("a missing file without a newer list, and a change that fails, give stand-ins", async () => {
  const { site, start } = phone();
  site.answers.set(`/data/${OWN}/next/${5000 % 256}.json`, 404);
  const songs = await opened(start());
  await songs.next([0, 1]);
  expect([songs.version, songs.standIn(0), songs.standIn(1)]).toEqual([OWN, true, false]);
  site.file = list(NEW, "2026-12-20", true);
  site.answers.set(`/data/${NEW}/songs.json`, whole.slice(0, 5000));
  await songs.next([0]);
  expect([songs.version, songs.standIn(0), cards(songs, 0).length]).toEqual([OWN, true, 5]);
});

it("test 11: a list that fails or takes too long gives a stand-in. The real one comes with the next set of cards, and nobody is told", async () => {
  const { site, start } = phone();
  const songs = await opened(start());
  const told = jest.fn();
  songs.watch(told);
  site.answers.set(`/data/${OWN}/next/${5000 % 256}.json`, 500);
  await songs.next([0]); // no time goes by
  expect(songs.standIn(0)).toBe(true);

  site.slow.set(`/data/${OWN}/next/${5001 % 256}.json`, 8000);
  let done = false;
  void songs.next([0, 1]).then(() => { done = true; });
  await pass(4.9);
  expect(done).toBe(false);
  await pass(0.2);
  expect([done, songs.standIn(1), cards(songs, 1).length]).toEqual([true, true, 5]);
  void songs.next([1]); // a second set does not load it again while it is under way
  expect(site.times(`next/${5001 % 256}.json`)).toBe(1);
  await pass(4);
  site.answers.clear();
  await songs.next([0, 1]);
  expect([songs.standIn(0), songs.standIn(1), cards(songs, 1).map((card) => card.row)]).toEqual([false, false, [2, 3, 4, 5, 6]]);
  expect([told.mock.calls.length, site.times(`next/${5001 % 256}.json`)]).toEqual([0, 1]);
});

it("each file of next songs is loaded once and kept for later starts. A broken one is loaded again", async () => {
  const { site, disk, start } = phone();
  const songs = await opened(start());
  const path = `next/${OWN}/${5000 % 256}.json`, there = `/data/${OWN}/next/${5000 % 256}.json`;
  await Promise.all([songs.next([0]), songs.next([0, 256]), songs.next([512])]);
  await songs.next([768, 0, 99_999, -1]);
  expect([site.times(there), songs.standIn(768), [...disk.files.keys()]]).toEqual([1, false, [path]]);
  site.offline = true;
  const again = await opened(start());
  await again.next([256]);
  expect([again.standIn(256), site.times(there)]).toEqual([false, 1]);
  site.offline = false;
  for (const bad of ["{", "[]", "{}", JSON.stringify({ 5000: [[SONGS, 1, 0]] }), JSON.stringify({ 5000: [7] })]) {
    disk.files.set(path, bad);
    const third = await opened(start());
    await third.next([0]);
    expect([third.standIn(0), disk.files.has(path)]).toEqual([true, false]);
    await third.next([0]);
    expect(third.standIn(0)).toBe(false);
  }
});

it.each([
  ["full", async () => { throw new Error("no space left"); }],
  ["so full that only half of it is written", async function (this: PretendDisk, path: string, text: string) { this.files.set(path, text.slice(0, text.length / 2)); }],
])("a phone that is %s: everything works, and nothing half is kept", async (_, write) => {
  const { site, settings, disk, start } = phone(new PretendSite(list(NEW, "2026-12-20", true)));
  disk.write = write;
  const songs = await opened(start());
  expect([songs.version, settings.get("list"), disk.files.size]).toEqual([OWN, undefined, 0]);
  await songs.next([0]); // the old files are gone from the site: the change works from memory
  const row = songs.rowOf("a:5000") ?? -1;
  expect([songs.version, songs.standIn(row), disk.files.size]).toEqual([NEW, false, 0]);
  expect(site.times(`${NEW}/songs.json`)).toBe(2);
});

it("a cache folder that refuses everything", async () => {
  const { settings, disk, start } = phone();
  const no = async () => { throw new Error("no"); };
  Object.assign(disk, { read: no, write: no, move: no, remove: no, list: no });
  settings.set("list", known(NEW, "2026-12-20"));
  const songs = await opened(start());
  await songs.next([0]);
  expect([songs.version, songs.standIn(0)]).toEqual([OWN, false]);
});

it("a list that is older than the app's own is not used, cleared away, and not loaded at every start", async () => {
  const { site, settings, disk, start } = phone(new PretendSite(list(NEW, "2026-11-30")));
  settings.set("list", known(NEW, "2026-11-30"));
  disk.files.set(`songs/${NEW}/songs.json`, JSON.stringify(site.file));
  disk.files.set("next/cccccccccc/12.json", "{}");
  disk.files.set("sound/x.m4a", "another part's");
  expect((await opened(start())).version).toBe(OWN);
  expect([[...disk.files.keys()], site.times("songs.json")]).toEqual([["sound/x.m4a"], 0]);
  settings.clear();
  await opened(start());
  expect([settings.get("list"), disk.files.size]).toEqual([known(NEW, "2026-11-30"), 1]);
  await opened(start());
  expect(site.times("songs.json")).toBe(1);
});

it("a site with the app's own version is asked for nothing more", async () => {
  const { site, start } = phone();
  await opened(start());
  await pass(60);
  expect(site.asked).toEqual(["/api/new", "/data/version.json"]);
  for (const answer of ["", "{}", '{"version":"../../x"}', '{"version":7}', "null"]) {
    site.answers.set("/data/version.json", answer);
    await opened(start());
  }
  expect(site.times("songs.json")).toBe(0);
});

it("test 17: chart songs are found by search and open from a link", async () => {
  const many = Array.from({ length: 45 }, (_, n) => chart(n));
  const { site, settings, start } = phone(new PretendSite(mockOwn, [...many, null, 7, { id: 9100 }, chart(101, { title: "" }), chart(102, { id: Number.NaN }), chart(103, { title: "x".repeat(5000) })]));
  site.slow.set("/api/new", 1000);
  const songs = start();
  const told = jest.fn();
  songs.watch(told);
  let row: number | undefined = -1;
  void songs.wait(9044).then((answer) => { row = answer; });
  await pass(0.9);
  expect([row, songs.rowOf("a:9044"), told.mock.calls.length]).toEqual([-1, undefined, 1]);
  await pass(0.2);
  expect([row, told.mock.calls.length, songs.lib?.shop.songs.length]).toEqual([SONGS + 44, 2, SONGS + 46]);
  expect(songs.kept(row)).toEqual({ key: "a:9044", title: "Naya 44", singers: ["Singer 1", "Nayi Awaaz 44"], film: "Naya Album 44", year: 2026, language: "hi" });
  expect(titles(songs, songs.find("naya 44").songs)[0]).toBe("Naya 44");
  expect(songs.find("nayi awaaz 44").singers).toEqual(["Nayi Awaaz 44"]);
  // Its list was worked out on the spot, on the website too: that is no stand-in
  await songs.next([row]);
  expect([songs.standIn(row), cards(songs, row).length]).toEqual([false, 5]);
  expect(JSON.parse(settings.get("chart") ?? "").songs[45]).toEqual(chart(103, { title: "x".repeat(300) }));
});

it("test 17: without an answer the last one counts, for 30 days", async () => {
  const { site, start } = phone(new PretendSite(mockOwn, [chart(1)]));
  await opened(start());
  site.offline = true;
  await pass(29 * 24 * 3600);
  expect(await start().wait(9001)).toBe(SONGS);
  // Nor does the listener wait for a site that is only slow
  Object.assign(site, { offline: false, chart: [chart(2), chart(1)] });
  site.slow.set("/api/new", 15_000);
  const slow = start();
  const found = slow.wait(9001);
  await pass(1.6);
  expect([await found, slow.rowOf("a:9002")]).toEqual([SONGS, undefined]);
  await pass(15);
  expect(slow.rowOf("a:9002")).toBe(SONGS + 1);
  site.answers.set("/api/new", "<html>");
  site.slow.clear();
  await pass(31 * 24 * 3600);
  const old = await opened(start());
  expect([old.rowOf("a:9001"), old.find("naya 1").songs.length, await old.wait(9001)]).toEqual([undefined, old.find("naya 1").songs.length, undefined]);
});

it("an unknown song is waited for three seconds at most, a known one not at all", async () => {
  const { site, start } = phone();
  site.slow.set("/api/new", 60_000);
  const songs = await opened(start());
  expect(await songs.wait(5003)).toBe(3);
  let row: number | undefined = -1;
  void songs.wait(1).then((answer) => { row = answer; });
  await pass(2.9);
  expect(row).toBe(-1);
  await pass(0.2);
  expect(row).toBeUndefined();
});

it("the chart is asked for once per start and again after six hours, also by two quick searches", async () => {
  const { site, start } = phone(new PretendSite(mockOwn, [chart(1)]));
  const songs = await opened(start());
  await pass(5.9 * 3600);
  songs.find("naya");
  expect(site.times("/api/new")).toBe(1);
  await pass(0.2 * 3600);
  site.chart = [chart(2), chart(1)];
  songs.find("n");
  songs.find("na");
  await pass();
  expect([site.times("/api/new"), songs.rowOf("a:9001"), songs.rowOf("a:9002")]).toEqual([2, SONGS, SONGS + 1]);
});

it("after a start without a connection the chart is asked for again a few minutes later, and not at every letter", async () => {
  const { site, start } = phone(new PretendSite(mockOwn, [chart(1)]));
  site.offline = true;
  const songs = await opened(start());
  await pass(4 * 60);
  for (const text of ["n", "na", "nay"]) songs.find(text);
  await pass();
  expect(site.times("/api/new")).toBe(1);
  await pass(2 * 60);
  for (const text of ["n", "na", "nay"]) songs.find(text);
  await pass();
  expect(site.times("/api/new")).toBe(2);
  // An error of the server and a page of somebody else's Wi-Fi are no answers either
  site.offline = false;
  for (const [i, wrong] of [500, "<html>"].entries()) {
    site.answers.set("/api/new", wrong);
    await pass(6 * 60);
    songs.find("naya");
    songs.find("naya 1");
    await pass();
    expect(site.times("/api/new")).toBe(3 + i);
  }
  site.answers.clear();
  await pass(6 * 60);
  songs.find("naya");
  await pass();
  expect([site.times("/api/new"), songs.rowOf("a:9001")]).toEqual([5, SONGS]);
  // Now six hours count again
  await pass(5.9 * 3600);
  songs.find("naya");
  expect(site.times("/api/new")).toBe(5);
});

/** A phone whose listener has chosen Kannada, a language without a chart and Tamil. Each chart has one song */
function chosen(send = "yes") {
  const all = phone(new PretendSite(mockOwn, [chart(1)]));
  Object.assign(all.site.charts, { kn: [chart(11, { title: "Hosa Haadu", genre: "Kannada" })], ta: [chart(12, { title: "Pudhu Paattu", genre: "Tamil" })], bn: [chart(13, { title: "Notun Gaan", genre: "Bengali" })] });
  all.settings.set("languages", "kn,ur,ta");
  if (send) all.settings.set("send", send);
  const asked = () => all.site.asked.filter((path) => path.startsWith("/api/new?"));
  return { ...all, asked };
}

it("after a yes the charts of the chosen languages come too, one after the other, and their songs know which chart it was", async () => {
  const { site, asked, start } = chosen();
  const songs = await opened(start());
  expect([asked(), site.times("/api/new")]).toEqual([["/api/new?chart=kn", "/api/new?chart=ta"], 3]);
  const row = songs.rowOf("a:9011") ?? -1;
  expect([songs.find("hosa haadu").songs[0], songs.lib?.charts.get(row), songs.lib?.charts.get(songs.rowOf("a:9012") ?? -1), songs.lib?.charts.get(songs.rowOf("a:9001") ?? -1)]).toEqual([row, "kn", "ta", undefined]);
  // Six hours, as for the other chart
  await pass(5.9 * 3600);
  songs.find("hosa");
  await pass();
  expect(asked()).toHaveLength(2);
  await pass(0.2 * 3600);
  songs.find("h");
  songs.find("ho");
  await pass();
  expect(asked()).toHaveLength(4);
});

it("without a yes, or without an address of the website, nobody hears which languages were chosen", async () => {
  for (const send of ["", "no"]) {
    const { asked, start } = chosen(send);
    const songs = await opened(start());
    songs.find("naya");
    await songs.next([3]);
    await pass(7 * 3600);
    songs.find("naya");
    await pass();
    expect([send, asked()]).toEqual([send, []]);
  }
  const { site, settings } = chosen();
  const songs = await opened(phoneAt(site, settings, ""));
  songs.find("naya");
  await pass();
  expect(site.asked).toEqual([]);
});
const phoneAt = (site: PretendSite, settings: Settings, address: string) => new PhoneSongs({ store: settings.store, disk: new PretendDisk(), site: address, fetch: site.fetch, now: Date.now, rest: async () => {} });

it("a yes and a language that come later count from the next search on, and a no at once", async () => {
  const { settings, asked, start } = chosen("no");
  const songs = await opened(start());
  settings.set("send", "yes");
  settings.set("languages", "kn");
  songs.find("n");
  await pass();
  expect(asked()).toEqual(["/api/new?chart=kn"]);
  settings.set("languages", "kn,ta");
  settings.set("send", "no");
  await pass(7 * 3600);
  songs.find("na");
  await pass();
  expect(asked()).toHaveLength(1);
});

it("the last charts of the chosen languages are there without a connection, for 30 days, and a new start does not ask again within six hours", async () => {
  const { site, settings, asked, start } = chosen();
  await opened(start());
  const again = await opened(start());
  expect([asked().length, again.lib?.charts.get(again.rowOf("a:9011") ?? -1)]).toEqual([2, "kn"]);
  site.offline = true;
  await pass(29 * 24 * 3600);
  const late = await opened(start());
  await pass(2);
  expect([late.lib?.charts.get(late.rowOf("a:9011") ?? -1), late.lib?.charts.get(late.rowOf("a:9012") ?? -1)]).toEqual(["kn", "ta"]);
  // After no answer the next search asks again, but not before five minutes
  const before = asked().length;
  late.find("n");
  await pass();
  expect(asked()).toHaveLength(before);
  await pass(6 * 60);
  late.find("na");
  await pass();
  expect(asked()).toHaveLength(before + 2);
  // A language that is not chosen any more goes with the next answer, and a setting that nobody can read is as none
  Object.assign(site, { offline: false });
  settings.set("languages", "kn");
  await pass(6 * 60);
  late.find("nay");
  await pass();
  expect(Object.keys(JSON.parse(settings.get("charts") ?? ""))).toEqual(["kn"]);
  await pass(31 * 24 * 3600);
  for (const broken of [settings.get("charts") ?? "", "{", "7", '{"kn":7}']) {
    settings.set("charts", broken);
    site.offline = true;
    const old = await opened(start());
    await pass(2);
    expect(old.rowOf("a:9011")).toBeUndefined();
  }
});

it("a link that names a chart brings that chart, whatever the listener has answered. Our server hears the language, not the song", async () => {
  const { site, settings, asked, start } = chosen("");
  settings.delete("languages");
  const songs = await opened(start());
  expect(await songs.wait(9013, ["bn"])).toBe(songs.rowOf("a:9013"));
  expect([songs.lib?.charts.get(songs.rowOf("a:9013") ?? -1), asked(), settings.has("charts")]).toEqual(["bn", ["/api/new?chart=bn"], false]);
  // Known songs, languages without a chart and a second song need no call
  expect([await songs.wait(9013, ["bn", "kn"]), await songs.wait(5003, ["kn"])]).toEqual([songs.rowOf("a:9013"), 3]);
  void songs.wait(9999, ["ur", "x&song=1", "bn"]);
  await pass(4);
  expect(asked()).toEqual(["/api/new?chart=bn"]);
  site.slow.set("/api/new?chart=kn", 60_000);
  let row: number | undefined = -1;
  void songs.wait(9011, ["kn"]).then((answer) => { row = answer; });
  await pass(2.9);
  expect(row).toBe(-1);
  await pass(0.2);
  expect(row).toBeUndefined();
});

it("songs of a language's chart are there after the change to a newer list, and still know their chart", async () => {
  const { site, start } = chosen();
  const songs = await opened(start());
  site.file = list(NEW, "2026-12-20", true);
  await songs.next([3]);
  expect([songs.version, songs.lib?.charts.get(songs.rowOf("a:9011") ?? -1), songs.lib?.charts.get(songs.rowOf("a:9001") ?? -1)]).toEqual([NEW, "kn", undefined]);
});

it("a list with learned clues, one without them as older ones are, and one whose clues nobody can read", async () => {
  const clues = { language: 4000, years: [3000, 2000, 10], no_year: 500 };
  const first = async (made: Partial<Record<keyof SongFile, unknown>>) => {
    const site = new PretendSite({ ...list(NEW, "2027-01-10"), ...made } as SongFile, [chart(1, { credit: "Singer 1", year: 2001 })]);
    const { start, settings } = phone(site);
    await opened(start()); // loads the list
    await pass();
    expect(settings.get("list")).toBe(known(NEW, "2027-01-10"));
    const songs = await opened(start()); // and this start uses it
    await pass();
    const row = songs.rowOf("a:9001") ?? -1;
    expect([songs.version, row, cards(songs, row).length]).toEqual([NEW, SONGS, 5]);
    return { clues: songs.lib?.shop.clues, next: songs.lib?.shop.next.get(row) };
  };
  const without = await first({});
  expect(without.clues).toBeUndefined();
  const learned = await first({ clues });
  expect(learned.clues).toEqual(clues);
  expect(learned.next).not.toEqual(without.next);
  for (const wrong of [null, 5, "x", [], {}, { ...clues, years: [] }, { ...clues, years: [1, "2"] }, { ...clues, years: { 0: 1 } }, { language: 1, years: [1] }, { ...clues, no_year: -1 }]) {
    expect(await first({ clues: wrong })).toEqual(without);
  }
});

it("a watcher that ends in the middle, itself or another one", async () => {
  const songs = phone(new PretendSite(mockOwn, [chart(1)])).start();
  const heard: string[] = [];
  const ends: (() => void)[] = [];
  ends.push(songs.watch(() => { heard.push("a"); ends[0]?.(); ends[1]?.(); }));
  ends.push(songs.watch(() => { heard.push("b"); }));
  const same = () => { heard.push("c"); };
  const one = songs.watch(same);
  songs.watch(same);
  one();
  one();
  await opened(songs);
  expect(heard).toEqual(["a", "c", "c"]); // opened, and chart songs
});

it("keys that are not ours give no row", async () => {
  const songs = await opened(phone().start());
  expect([songs.rowOf("a:5000"), songs.rowOf("a:1"), songs.rowOf("o:test000001"), songs.rowOf("a:5000.0" as "a:1"), songs.rowOf("" as "a:1"), songs.keyOf(0)]).toEqual([0, undefined, undefined, undefined, undefined, "a:5000"]);
});

it("a song that had a wrong number is found by the old one too, and the library hears of it before anybody sees the list", async () => {
  const first = async (more: object) => {
    const file = { ...list(NEW, "2026-12-02"), ...more } as SongFile;
    const one = phone(new PretendSite(file));
    await opened(one.start()); // brings the list
    const songs = one.start();
    let heard = -1;
    songs.watch(() => { if (heard < 0) heard = one.settings.moved.length; });
    await opened(songs);
    expect([songs.version, heard]).toEqual([NEW, 2]);
    return { songs, moved: [...one.settings.moved[1]!] };
  };
  const { songs, moved } = await first({ moved: [[77, 5003], [78, 5004, "Old Title"]] });
  expect([songs.rowOf("a:77"), songs.rowOf("a:5003"), songs.keyOf(3), await songs.wait(78)]).toEqual([3, 3, "a:5003", 4]);
  expect(moved).toEqual([[77, 5003], [78, 5004]]);
  for (const wrong of [null, 5, "x", {}, [5], [[77]], [["77", 5003]], [[77, 5003], null]]) {
    const without = await first({ moved: wrong });
    expect([without.songs.rowOf("a:77"), without.moved]).toEqual([undefined, []]);
  }
});
