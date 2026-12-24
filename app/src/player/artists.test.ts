// Test 44, and how the catalogue of artist songs is kept: only entries in order, only files from its own address, and the last answer stays.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, jest } from "@jest/globals";
import type { ArtistSong, Key } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { CATALOGUE } from "../test/catalogue.ts";
import { PretendDisk } from "../test/disk.ts";
import { CODES, PhoneArtists, readCatalogue } from "./artists.ts";

const HOME = "https://songs.example";
const good = CATALOGUE.songs[0] as ArtistSong;
const file = (songs: unknown[], more = {}) => JSON.stringify({ format: 1, made: "2026-12-24", songs, ...more });
const ids = (songs: ArtistSong[] | null) => songs?.map(({ id }) => id);
/** Lets everything run that only waits for its turn */
const settle = () => new Promise((done) => setTimeout(done, 0));

/** The web, with one file in it. null: no connection */
function web(text: string | null, ok = true) {
  const asked: unknown[][] = [];
  const fetch = async (...what: unknown[]) => {
    asked.push(what);
    if (text === null) throw new TypeError("Network request failed");
    return { ok, text: async () => text };
  };
  return { asked, fetch: fetch as unknown as typeof globalThis.fetch };
}

async function start(text: string | null, disk = new PretendDisk(), address = HOME) {
  const { asked, fetch } = web(text);
  const artists = new PhoneArtists({ address, disk, fetch });
  await artists.open();
  await settle();
  return { artists, disk, asked };
}

it("drops an entry with anything wrong in it, and keeps the others", () => {
  const wrong: Record<string, unknown[]> = {
    id: ["", "test1", "TEST000001", "test-00001", "test0000011", 1234567890, undefined],
    title: ["", "  ", "a".repeat(301), 5, undefined],
    artists: [[], [""], ["Meera", 5], "Meera", undefined],
    language: ["xx", "Hindi", "constructor", 1, undefined],
    year: [-1, 26, 1899, 2101, 2020.5, "2026", NaN, undefined],
    seconds: [0, -5, 20_000, "8", undefined],
    explicit: [0, "no", undefined],
    high: ["", "https://other.example/a.m4a", "//other.example/a.m4a", "../a.m4a", "a/b.m4a", "a.m4a?b", "a.mp3", "a.m4a\n", ".m4a", undefined],
    low: ["", "https://other.example/a.m4a", "http://songs.example/a.m4a", "a%2Fb.m4a", 7, undefined],
    cover: ["https://other.example/a.jpg", "../a.jpg", "a.svg", "javascript:a.jpg", null, undefined],
    proof: ["", "0001", "P1", "p0001", "P0001; no", undefined],
  };
  const entries = Object.entries(wrong).flatMap(([name, values]) => values.map((value) => ({ ...good, [name]: value })));
  expect(entries.length).toBeGreaterThan(50);
  for (const entry of entries) expect([entry, ids(readCatalogue(file([entry])))]).toEqual([entry, []]);
  const last = { ...good, id: "k3x9m2p7qa" };
  expect(ids(readCatalogue(file([good, ...entries, null, "song", [], last])))).toEqual([good.id, last.id]);
});

it("keeps an entry that is in order as it is, without what we do not know", () => {
  expect(readCatalogue(file([{ ...good, year: 0, language: "", cover: "a1-b_2.jpg", more: "<b>" }]))).toEqual([{ ...good, year: 0, language: "", cover: "a1-b_2.jpg" }]);
});

it("takes an id once: nobody can tell which of two songs is meant by it", () => {
  expect(readCatalogue(file([good, { ...good, title: "Another" }]))).toEqual([good]);
});

it("knows what is no catalogue", () => {
  for (const text of ["", "null", "[]", "5", "<html>Please log in</html>", file([good]).slice(0, -5), file([good], { format: 2 }), JSON.stringify({ format: 1, songs: { 0: good } }), " ".repeat(5_000_001)]) {
    expect(readCatalogue(text)).toBeNull();
  }
});

it("knows the languages of songs.json", () => expect(CODES).toEqual(Object.keys(builtIn().languages)));

it("asks its own address once per start, and says nothing about the listener", async () => {
  const { artists, asked } = await start(file(CATALOGUE.songs), new PretendDisk(), `${HOME}/`);
  await artists.open();
  await settle();
  // No cookies, and no old answer: a song that was taken back must go
  expect(asked).toEqual([[`${HOME}/catalog.json`, { credentials: "omit", headers: { "cache-control": "no-store" } }]]);
  expect(artists.songs).toEqual(CATALOGUE.songs);
  const [first, second] = artists.songs as [ArtistSong, ArtistSong];
  expect([artists.sound(first, false), artists.cover(first), artists.cover(second)]).toEqual([`${HOME}/rising.m4a`, "", `${HOME}/house.jpg`]);
  expect(artists.sound({ ...first, low: "small.m4a" }, true)).toBe(`${HOME}/small.m4a`);
  expect(artists.of("o:test000002")).toBe(second);
  expect([artists.of("o:test00000x"), artists.of("a:1001")]).toEqual([undefined, undefined]);
  expect(artists.kept(second)).toEqual({ key: "o:test000002", title: "Falling Notes", singers: ["Meera Test"], film: "", year: 2026, language: "hi" });
});

it("without an address there are no artist songs, and nobody is asked", async () => {
  const { artists, asked } = await start(file(CATALOGUE.songs), new PretendDisk(new Map([["catalog.json", file(CATALOGUE.songs)]])), "");
  expect([artists.songs, asked, artists.find("rising"), artists.of("o:test000001")]).toEqual([[], [], [], undefined]);
});

it("keeps the last answer for a start without a connection", async () => {
  const { disk } = await start(file(CATALOGUE.songs));
  expect([...disk.files.keys()]).toEqual(["catalog.json"]);
  expect((await start(null, disk)).artists.songs).toEqual(CATALOGUE.songs);
});

it("the phone's own copy is there at once, and a song that was taken away goes with the next answer", async () => {
  const { disk } = await start(file(CATALOGUE.songs));
  const left = CATALOGUE.songs.slice(1);
  const { fetch } = web(file(left));
  const artists = new PhoneArtists({ address: HOME, disk, fetch });
  const told = jest.fn();
  const end = artists.watch(() => told(artists.songs.length));
  await artists.open();
  expect(artists.songs).toHaveLength(6);
  await settle();
  expect(told.mock.calls).toEqual([[6], [5]]);
  expect(artists.of("o:test000001")).toBeUndefined();
  expect(readCatalogue(disk.files.get("catalog.json") ?? "")).toEqual(left);
  end();
  expect((await start(null, disk)).artists.songs).toEqual(left);
});

it("says if a catalogue was read, also one without songs: only then is a song that it does not know gone", async () => {
  const { disk, artists } = await start(null);
  expect([artists.read, (await start("<html>Please log in</html>", disk)).artists.read]).toEqual([false, false]);
  expect((await start(file(CATALOGUE.songs), disk)).artists.read).toBe(true);
  for (const answer of [file([]), null]) {
    const { artists } = await start(answer, disk);
    expect([artists.songs, artists.read]).toEqual([[], true]);
  }
});

it("a wrong answer changes nothing", async () => {
  const { disk } = await start(file(CATALOGUE.songs));
  const before = new Map(disk.files);
  for (const answer of ["", "<html>Please log in</html>", file(CATALOGUE.songs).slice(0, 200)]) expect((await start(answer, disk)).artists.songs).toHaveLength(6);
  const { fetch } = web(file([]), false); // an error page of the storage that happens to be a catalogue
  const artists = new PhoneArtists({ address: HOME, disk, fetch });
  await artists.open();
  await settle();
  expect(artists.songs).toHaveLength(6);
  expect(disk.files).toEqual(before);
});

it("a half-written file on the phone is not used, and the next answer takes its place", async () => {
  const disk = new PretendDisk(new Map([["catalog.json", file(CATALOGUE.songs).slice(0, 300)]]));
  expect((await start(null, disk)).artists.songs).toEqual([]);
  await start(file(CATALOGUE.songs), disk);
  expect((await start(null, disk)).artists.songs).toHaveLength(6);
});

it("a phone without room still has the songs of this answer, and a phone that cannot read asks the web", async () => {
  const disk = new PretendDisk();
  disk.write = async () => { throw new Error("no room"); };
  disk.read = async () => { throw new Error("broken"); };
  expect((await start(file(CATALOGUE.songs), disk)).artists.songs).toHaveLength(6);
});

it("finds songs by title and artist, from every word on, however they are spelled", async () => {
  const more = [{ ...good, id: "own0000001", title: "Raat Ki Dhun", artists: ["Farida Test"] }, { ...good, id: "own0000002", title: "सुबह", artists: ["Test Raat"] }];
  const { artists } = await start(file([...CATALOGUE.songs, ...more]));
  const found = (text: string) => ids(artists.find(text));
  expect(found("rising")).toEqual(["test000001"]);
  expect(found("notes")).toEqual(["test000001", "test000002", "test000003", "test000004"]);
  expect(found("kabeer")).toEqual(["test000003", "test000004", "test000005"]);
  expect(found("raat")).toEqual(["own0000001", "own0000002"]); // the title first, then the artist
  expect(found("रात की")).toEqual(["own0000001"]);
  expect(found("सुब")).toEqual(["own0000002"]);
  expect(found("raat ki farida")).toEqual(["own0000001"]);
  expect([found("raat ki meera"), found("otes"), found("r"), found(""), found("  "), found("இரவு"), found("இரவு மீரா")]).toEqual([[], [], [], [], [], [], []]);
  expect(found("test")).toHaveLength(8);
  const many = await start(file(Array.from({ length: 40 }, (_, i) => ({ ...good, id: `many0000${10 + i}` }))));
  expect(many.artists.songs).toHaveLength(40);
  expect(many.artists.find("rising")).toHaveLength(10);
});

const app = path.join(__dirname, "../..");

it("the test sounds are small, and as long as the pretend catalogue says", () => {
  const sounds = path.join(app, "assets/test-sounds");
  const length = (name: string) => {
    const bytes = readFileSync(path.join(sounds, name));
    const head = bytes.indexOf("mvhd") + 4; // version, made, changed, parts of a second, length: four bytes each
    return bytes.readUInt32BE(head + 16) / bytes.readUInt32BE(head + 12);
  };
  for (const song of CATALOGUE.songs) expect([song.high, length(song.high)]).toEqual([song.high, song.seconds]);
  for (const name of readdirSync(sounds)) expect(readFileSync(path.join(sounds, name)).length).toBeLessThan(20_000);
  expect(ids(readCatalogue(JSON.stringify(CATALOGUE)))).toEqual([1, 2, 3, 4, 5, 6].map((n) => `test00000${n}`));
});

it("a test build has the pretend songs, with files from inside the app", async () => {
  const { asked, fetch } = web(null);
  const artists = new PhoneArtists({ address: "", disk: new PretendDisk(), fetch, pretend: { CATALOGUE, fileInside: (name) => `inside_${name}` } });
  await artists.open();
  const song = artists.of("o:test000002" as Key) as ArtistSong;
  expect([artists.songs.length, artists.sound(song, true), artists.cover(song), asked]).toEqual([6, "inside_falling.m4a", "inside_house.jpg", []]);
});

it("a normal build leaves them out: only artists.ts names the pretend catalogue, behind the mark of a test build", () => {
  const files = (readdirSync(path.join(app, "src"), { recursive: true }) as string[]).filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.startsWith("test/"));
  const lines = files.flatMap((name) => readFileSync(path.join(app, "src", name), "utf8").split("\n").filter((line) => /test\/catalogue|test-sounds/.test(line)));
  expect(lines).toEqual(['const inside = process.env.EXPO_PUBLIC_TEST === "1" ? (require("../test/catalogue.ts") as Pretend) : undefined;']);
});
