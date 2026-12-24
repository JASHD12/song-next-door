// Test 13 of HANDOVER-APP.md, and the visit's part of tests 10, 11, 19 and 32: which songs count, how long, and what is left after a restart.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import type { From } from "./contracts.ts";
import { BUILT_IN, builtIn } from "./data.ts";
import { addChart, type Library, type Next, type NextFile, openLibrary, type SongFile } from "./shared.ts";
import { CHART_SONG, FILE, PretendSongs, PretendStore, ROW } from "./test/pretend.tsx";
import { PhoneVisit } from "./visit.ts";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
let time = 0;
let sids = 0;
beforeEach(() => { time = 1_800_000_000_000; sids = 0; });

/** The pretend songs, and what was asked of them */
class TestSongs extends PretendSongs {
  asked: number[][] = [];
  /** Answers wait until the test lets them go: go[0]() is the first one */
  hold = false;
  go: (() => void)[] = [];
  override async next(rows: number[]) {
    this.asked.push(rows);
    if (this.hold) await new Promise<void>((done) => this.go.push(done));
    await super.next(rows);
  }
}

const open = async (file: SongFile = FILE) => new TestSongs(await openLibrary(structuredClone(file)));
/** With the same store again, it is the app after a restart */
const start = (songs: TestSongs, store = new PretendStore(), random = () => 0) => new PhoneVisit({ songs, store, now: () => time, random, uuid: () => `sid-${++sids}` });
const lib = (songs: TestSongs) => songs.lib as Library;
/** Everything that is under way gets its turn */
const settle = () => new Promise((done) => setTimeout(done, 5));

/** A newer list: every song in another row, and the last one is gone */
const NEWER: SongFile = { ...FILE, version: "9876543210", songs: FILE.songs.slice(0, -1).reverse() };
const [EIGHTH, NINTH] = [7, 8];

describe("which songs count", () => {
  it("the five newest, and a song that is opened again is the newest", async () => {
    const songs = await open();
    const visit = start(songs);
    for (const row of [ROW.otherSinger, ROW.first, ROW.sameFilm, ROW.sameAlbum, ROW.duet, EIGHTH]) visit.opened(row, "card");
    expect(visit.rows).toEqual([ROW.otherSinger, ROW.first, ROW.sameFilm, ROW.sameAlbum, ROW.duet, EIGHTH]);
    // The oldest of the six has the strongest pick of all, but it does not count any more
    for (const row of visit.rows) lib(songs).shop.next.set(row, [[ROW.tamil, 10, 0]]);
    lib(songs).shop.next.set(ROW.otherSinger, [[NINTH, 999_999, 0]]);
    const { cards } = await visit.deal();
    expect(songs.asked).toEqual([[ROW.first, ROW.sameFilm, ROW.sameAlbum, ROW.duet, EIGHTH]]);
    expect(cards[0]).toEqual({ row: ROW.tamil, reason: 0, because: EIGHTH, src: "engine" });
    expect(cards.map((card) => card.because)).not.toContain(ROW.otherSinger);

    visit.opened(ROW.otherSinger, "card");
    expect(visit.rows).toEqual([ROW.first, ROW.sameFilm, ROW.sameAlbum, ROW.duet, EIGHTH, ROW.otherSinger]);
    expect((await visit.deal()).cards[0]).toMatchObject({ row: NINTH, because: ROW.otherSinger });
  });

  it("a liked card goes to the end, its next songs are asked for at once, and the store hears of likes, skips and opened songs", async () => {
    const songs = await open();
    const store = new PretendStore();
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    visit.liked(ROW.duet);
    expect([visit.rows, songs.asked]).toEqual([[ROW.first, ROW.duet], [[ROW.duet]]]);
    visit.skipped(ROW.tamil);
    expect(visit.rows).toEqual([ROW.first, ROW.duet]);
    const titles = (kept: { title: string }[]) => kept.map((song) => song.title);
    expect([titles(store.opened), titles(store.liked), titles(store.skipped)]).toEqual([["First Song"], ["Duet"], ["Tamil Song"]]);
    expect(store.liked[0]).toEqual(songs.kept(ROW.duet));
  });

  it("a store that cannot write stops nothing", async () => {
    const songs = await open();
    const store = new PretendStore();
    const fail = () => Promise.reject(new Error("the phone is full"));
    Object.assign(store, { set: fail, like: fail, skip: fail, heard: fail, skips: fail });
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    visit.liked(ROW.duet);
    visit.skipped(ROW.tamil);
    expect((await visit.deal()).cards.length).toBeGreaterThan(0);
    expect(visit.rows).toEqual([ROW.first, ROW.duet]);
  });

  it("whoever watches is told after a change, and only then", async () => {
    const visit = start(await open());
    const seen: number[][] = [];
    const stop = visit.watch(() => seen.push(visit.rows));
    visit.opened(ROW.first, "search");
    visit.liked(ROW.duet);
    visit.tap();
    await visit.deal();
    expect(seen).toEqual([[ROW.first], [ROW.first, ROW.duet]]);
    expect(visit.rows).toBe(visit.rows);
    stop();
    visit.opened(ROW.tamil, "search");
    expect(seen).toHaveLength(2);
  });
});

describe("a new visit", () => {
  const after = async (pause: number, from: From, before?: (visit: PhoneVisit) => void) => {
    const visit = start(await open());
    visit.opened(ROW.first, "search");
    const { sid } = visit;
    time += pause;
    before?.(visit);
    visit.opened(ROW.duet, from);
    return { visit, fresh: visit.sid !== sid };
  };

  it("starts after more than four hours without a tap, but never with a song from a card or from Home", async () => {
    for (const from of ["search", "list", "playlist", "link"] as const) {
      const { visit, fresh } = await after(4 * HOUR + 1, from);
      expect([from, visit.rows, fresh]).toEqual([from, [ROW.duet], true]);
      expect((await after(4 * HOUR, from)).visit.rows).toEqual([ROW.first, ROW.duet]);
    }
    for (const from of ["card", "home"] as const) {
      const { visit, fresh } = await after(100 * HOUR, from);
      expect([from, visit.rows, fresh]).toEqual([from, [ROW.first, ROW.duet], false]);
    }
  });

  it("any tap keeps the visit alive", async () => {
    const taps = (visit: PhoneVisit) => { for (let i = 0; i < 5; i++) { time += 3 * HOUR; visit.tap(); } };
    const { visit, fresh } = await after(HOUR, "search", taps);
    expect([visit.rows, fresh]).toEqual([[ROW.first, ROW.duet], false]);
  });

  it("the taps on the way to the song do not hide the pause before them, also over a restart", async () => {
    const { visit, fresh } = await after(5 * HOUR, "search", (v) => { v.tap(); time += MINUTE; v.tap(); });
    expect([visit.rows, fresh]).toEqual([[ROW.duet], true]);

    const [songs, store] = [await open(), new PretendStore()];
    start(songs, store).opened(ROW.first, "search");
    time += 5 * HOUR;
    start(songs, store).tap();
    const again = start(songs, store);
    again.opened(ROW.duet, "list");
    expect(again.rows).toEqual([ROW.duet]);
  });

  it("a song from Home, a like, a skip or five more songs wake the visit up again", async () => {
    const wake: ((visit: PhoneVisit) => unknown)[] = [(v) => v.opened(ROW.tamil, "home"), (v) => v.liked(ROW.tamil), (v) => v.skipped(ROW.tamil), (v) => v.deal()];
    for (const [i, before] of wake.entries()) {
      const { visit, fresh } = await after(5 * HOUR, "search", before);
      expect([i, visit.rows, fresh]).toEqual([i, i < 2 ? [ROW.first, ROW.tamil, ROW.duet] : [ROW.first, ROW.duet], false]);
    }
  });

  it("the first song of all ends no visit, and a clock that was set back by a day does", async () => {
    const visit = start(await open());
    const { sid } = visit;
    visit.opened(ROW.first, "search");
    expect(visit.sid).toBe(sid);
    time -= 24 * HOUR;
    visit.opened(ROW.duet, "search");
    expect([visit.rows, visit.sid === sid]).toEqual([[ROW.duet], false]);
  });

  it("brings songs back that were on a card, but the skips of this run still count", async () => {
    const songs = await open();
    const visit = start(songs);
    visit.opened(ROW.first, "search");
    // Second Song and Duet have the same main singer. Without a skip, Duet comes before Other Song
    lib(songs).shop.next.set(ROW.first, [[ROW.sameFilm, 100, 0], [ROW.duet, 90, 0], [ROW.otherSinger, 60, 0]]);
    const first = (await visit.deal()).cards;
    expect(first[0]?.row).toBe(ROW.sameFilm);
    visit.skipped(ROW.sameFilm);
    time += 5 * HOUR;
    visit.opened(ROW.first, "search");
    const { cards } = await visit.deal();
    expect(cards[0]?.row).toBe(ROW.otherSinger);
    expect(cards.map((card) => card.row)).toContain(ROW.duet);
    expect(cards.map((card) => card.row)).not.toContain(ROW.sameFilm);
  });
});

describe("after a restart", () => {
  it("the visit is there again, as section 5 stores it, with a new sid that is stored nowhere", async () => {
    const [songs, store] = [await open(), new PretendStore()];
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    visit.liked(ROW.tamil);
    expect(JSON.parse(store.setting("visit") ?? "")).toEqual({ songs: [1001, 1007], tap: time });
    const again = start(await open(), store);
    expect([again.rows, again.sid === visit.sid]).toEqual([[ROW.first, ROW.tamil], false]);
    expect(JSON.stringify([...store.settings])).not.toContain("sid");
    again.opened(ROW.duet, "search");
    expect(again.rows).toEqual([ROW.first, ROW.tamil, ROW.duet]);
  });

  it("the time of the last tap is saved, once a minute at most", async () => {
    const [songs, store] = [await open(), new PretendStore()];
    const visit = start(songs, store);
    visit.tap();
    expect(store.setting("visit")).toBeUndefined();
    visit.opened(ROW.first, "search");
    const saved = () => (JSON.parse(store.setting("visit") ?? "") as { tap: number }).tap;
    const began = time;
    time += MINUTE;
    visit.tap();
    expect(saved()).toBe(began);
    time += 1;
    visit.tap();
    expect(saved()).toBe(time);
    time += 4 * HOUR;
    const again = start(songs, store);
    again.opened(ROW.duet, "search");
    expect(again.rows).toEqual([ROW.first, ROW.duet]);
  });

  it("a newer list with all songs in other rows changes nothing but the rows, and a song that it does not have is left out", async () => {
    const store = new PretendStore();
    const visit = start(await open(), store);
    for (const row of [ROW.first, NINTH, ROW.duet]) visit.opened(row, "search");
    const songs = await open(NEWER);
    const again = start(songs, store);
    expect(again.rows.map((row) => songs.kept(row).title)).toEqual(["First Song", "Duet"]);
    expect(again.rows).toEqual([7, 4]);
  });

  it("a chart song of the visit is back as soon as the chart is, and until then the others are there", async () => {
    const store = new PretendStore();
    const songs = await open();
    const [chart = -1] = addChart(lib(songs), [CHART_SONG]);
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    visit.opened(chart, "search");
    const later = await open();
    const again = start(later, store);
    let told = 0;
    again.watch(() => told++);
    expect(again.rows).toEqual([ROW.first]);
    later.tell(); // nothing has changed for the visit
    expect(told).toBe(0);
    addChart(lib(later), [CHART_SONG]);
    later.tell();
    expect([again.rows, told]).toEqual([[ROW.first, chart], 1]);
  });

  it("a skipped song does not come back for 30 days, but it no longer pulls others down", async () => {
    const [songs, store] = [await open(), new PretendStore()];
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    visit.skipped(ROW.sameFilm);
    const list: Next[] = [[ROW.sameFilm, 100, 0], [ROW.duet, 90, 0], [ROW.otherSinger, 60, 0]];
    lib(songs).shop.next.set(ROW.first, list);
    expect((await visit.deal()).cards[0]?.row).toBe(ROW.otherSinger); // Duet has the same main singer as the skipped song
    const { cards } = await start(songs, store).deal();
    expect(cards.slice(0, 2).map((card) => card.row)).toContain(ROW.duet);
    expect(cards[0]?.row).toBe(ROW.duet);
    expect(cards.map((card) => card.row)).not.toContain(ROW.sameFilm);
    store.skipped = []; // the store counts the 30 days
    expect((await start(songs, store).deal()).cards[0]?.row).toBe(ROW.sameFilm);
  });

  it("anything else in the setting is no visit", async () => {
    const songs = await open();
    for (const text of ["", "x", "null", "[]", "{}", '{"songs":[1001]}', '{"songs":["1001"],"tap":5}', '{"songs":{"length":1},"tap":5}', '{"songs":[1.5],"tap":5}']) {
      const store = new PretendStore();
      store.settings.set("visit", text);
      expect([text, start(songs, store).rows]).toEqual([text, []]);
    }
  });

  it("\"Clear history\" forgets it, now and for the next start", async () => {
    const [songs, store] = [await open(), new PretendStore()];
    const visit = start(songs, store);
    visit.opened(ROW.first, "search");
    await visit.deal();
    const { sid } = visit;
    let told = 0;
    visit.watch(() => told++);
    visit.forget();
    expect([visit.rows, visit.sid === sid, told, store.setting("visit")]).toEqual([[], false, 1, undefined]);
    expect(await visit.home()).toEqual([]);
    time += 2 * MINUTE;
    visit.tap();
    expect([store.setting("visit"), start(songs, store).rows]).toEqual([undefined, []]);
    // The page of the song is still open, and its button still works
    expect((await visit.deal()).cards).toHaveLength(5);
    expect(visit.rows).toEqual([ROW.first]);
  });
});

describe("cards", () => {
  it("before the songs are open, everybody waits, and then the cards come", async () => {
    const store = new PretendStore();
    store.settings.set("visit", JSON.stringify({ songs: [1001], tap: time }));
    const songs = await open();
    const { lib: there } = songs;
    songs.lib = null;
    const visit = start(songs, store);
    expect(visit.rows).toEqual([]);
    visit.opened(ROW.duet, "search"); // no row means anything yet
    const [home, dealt] = [visit.home(), visit.deal()];
    let told = 0;
    visit.watch(() => told++);
    await settle();
    songs.tell(); // something else has changed
    songs.lib = there;
    songs.tell();
    expect([visit.rows, told]).toEqual([[ROW.first], 1]);
    expect((await dealt).cards).toHaveLength(5);
    expect(await home).toHaveLength(5);
  });

  it("votes count only on cards without a stand-in list behind them", async () => {
    const songs = await open();
    const visit = start(songs);
    for (const row of [ROW.tamil, ROW.first, ROW.sameFilm, ROW.sameAlbum, ROW.duet]) visit.opened(row, "card");
    expect((await visit.deal()).real).toBe(true);
    songs.standIns.add(ROW.tamil);
    expect((await visit.deal()).real).toBe(false);
    visit.opened(EIGHTH, "card"); // the sixth, so the stand-in is not behind the cards any more
    expect((await visit.deal()).real).toBe(true);
    songs.next = async () => {}; // no list at all: popular songs in place of our picks
    visit.opened(NINTH, "card");
    lib(songs).shop.next.delete(NINTH);
    expect((await visit.deal()).real).toBe(false);
  });

  it("an answer that comes late never replaces a newer one of the same page", async () => {
    for (const order of [[0, 1], [1, 0]]) {
      const songs = await open();
      let throws = 0;
      const visit = start(songs, new PretendStore(), () => (throws++ % 7) / 7);
      visit.opened(ROW.first, "search");
      songs.hold = true;
      const answers = [visit.deal(), visit.deal()];
      await settle();
      const came: unknown[] = [];
      for (const answer of answers) void answer.then((dealt) => came.push(dealt));
      for (const n of order) { songs.go[n]?.(); await settle(); }
      expect(came).toHaveLength(2);
      expect(came[0]).toBe(came[1]);
      // Only what was on screen counts as shown: three songs are left, and not fewer
      songs.hold = false;
      const { cards } = await answers[1]!;
      const shown = new Set(cards.map((card) => card.row));
      expect(shown.size).toBe(5);
    }
  });

  it("a page that the listener has left still gets its own cards, and those of the newer page stay as they are", async () => {
    const songs = await open();
    const visit = start(songs);
    visit.opened(ROW.first, "search");
    songs.hold = true;
    const left = visit.deal();
    await settle();
    visit.opened(ROW.tamil, "search");
    const here = visit.deal();
    await settle();
    songs.go[1]?.();
    const newer = await here;
    expect(newer.cards.length).toBeGreaterThan(0);
    const before = structuredClone(newer);
    songs.go[0]?.();
    const { cards } = await left;
    expect(newer).toEqual(before);
    expect(cards.length).toBeGreaterThan(0);
    for (const card of cards) {
      expect([-1, ROW.first]).toContain(card.because); // never "Often played with" a song that was opened later
      expect([ROW.first, ROW.tamil]).not.toContain(card.row);
    }
    // Back on the first page: "Five more" makes its song the newest again, and a late answer there counts as one of that page
    const [late, newest] = [visit.deal(), (visit.opened(ROW.first, "card"), visit.deal())];
    await settle();
    songs.go[3]?.();
    const { cards: more } = await newest;
    songs.go[2]?.();
    expect((await late).cards).not.toBe(more);
    expect(visit.rows).toEqual([ROW.tamil, ROW.first]);
  });

  it("when a missing list brings a newer song list, all rows are those of the new one", async () => {
    const songs = await open();
    const newer = await openLibrary(structuredClone(NEWER));
    const visit = start(songs);
    for (const row of [ROW.first, ROW.duet]) visit.opened(row, "card");
    let told = 0;
    visit.watch(() => told++);
    const next = songs.next.bind(songs);
    songs.next = async (rows) => {
      if (songs.lib !== newer) { songs.lib = newer; songs.tell(); return; } // the site has no such file any more
      await next(rows);
    };
    const [dealt, home] = [await visit.deal(), await visit.home()];
    expect([visit.rows, told]).toEqual([[7, 4], 1]);
    expect(songs.asked).toEqual([[7, 4], [7, 4]]);
    for (const cards of [dealt.cards, home]) {
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) {
        expect(newer.shop.songs[card.row]).toBeDefined();
        expect([-1, 7, 4]).toContain(card.because);
        expect([7, 4]).not.toContain(card.row);
      }
    }
    expect(dealt.real).toBe(true);
  });

  it("a site that is broken for good does not make the app load without end", async () => {
    const songs = await open();
    const visit = start(songs);
    visit.opened(ROW.first, "search");
    let asked = 0;
    songs.next = async () => { asked++; songs.lib = await openLibrary(structuredClone(FILE)); songs.tell(); };
    const { cards, real } = await visit.deal();
    expect([cards.length > 0, real, asked]).toEqual([true, false, 3]);
  });
});

describe("Home's five songs", () => {
  it("stay the same until the newest song changes, and do not count as shown", async () => {
    const songs = await open();
    let throws = 0;
    const visit = start(songs, new PretendStore(), () => (throws++ % 7) / 7);
    expect(await visit.home()).toEqual([]);
    visit.opened(ROW.first, "search");
    const home = await visit.home();
    expect(home).toHaveLength(5);
    expect((await visit.deal()).cards[0]).toEqual(home[0]); // the best one, as if Home had never had it
    await visit.deal();
    visit.opened(ROW.first, "card");
    expect(await visit.home()).toBe(home);
    visit.liked(ROW.duet);
    const other = await visit.home();
    expect(other).not.toBe(home);
    expect(other.map((card) => card.row)).not.toContain(ROW.duet);
    expect(other.some((card) => card.because === ROW.duet)).toBe(true);
  });

  it("a late answer is always the one for the newest song", async () => {
    const songs = await open();
    const visit = start(songs);
    visit.opened(ROW.first, "search");
    songs.hold = true;
    const early = visit.home();
    await settle();
    visit.opened(ROW.tamil, "search");
    const late = visit.home();
    await settle();
    songs.go[1]?.();
    const cards = await late;
    songs.go[0]?.();
    expect(await early).toBe(cards);

    // The same, when nobody has asked again
    songs.go = [];
    visit.opened(ROW.duet, "search");
    const asked = visit.home();
    await settle();
    visit.opened(EIGHTH, "search");
    songs.hold = false;
    songs.go[0]?.();
    expect(await asked).toBe(await visit.home());
    expect((await asked).map((card) => card.row)).not.toContain(EIGHTH);
  });

  it("a song that is skipped on a page leaves Home too", async () => {
    const visit = start(await open());
    visit.opened(ROW.first, "search");
    const home = await visit.home();
    visit.skipped(ROW.tamil); // not among them
    expect(await visit.home()).toBe(home);
    const [, second] = home;
    visit.skipped(second?.row ?? -1);
    const other = await visit.home();
    expect(other.length).toBeGreaterThan(0);
    expect(other.map((card) => card.row)).not.toContain(second?.row);
  });
});

describe("with the real list", () => {
  const [KESARIYA, TUM_HI_HO] = [1635014240, 1073359419];
  let real: Library;
  /** The real files of next songs, as the site has them */
  class RealSongs extends TestSongs {
    override async next(rows: number[]) {
      for (const row of rows) {
        const { id } = real.shop.song(row);
        const file = path.join(__dirname, `../../site/public/data/${BUILT_IN}/next/${id % 256}.json`);
        real.shop.next.set(row, (JSON.parse(readFileSync(file, "utf8")) as NextFile)[id] ?? []);
      }
    }
  }
  const row = (id: number) => real.shop.rowOf.get(id) ?? -1;
  const visitTo = (store = new PretendStore()) => start(new RealSongs(real), store, Math.random);
  beforeAll(async () => { real = await openLibrary(builtIn()); }, 60_000);

  it("after fifty times \"Five more\" there are still five cards. In a language with few songs there can be fewer, but never none", async () => {
    // Two that everybody knows, and the best known song of every language, down to those with hardly any
    const languages = Object.keys(real.file.languages).map((code) => real.shop.popular(code)[0] ?? 0);
    const few: string[] = [];
    for (const song of new Set([row(KESARIYA), row(TUM_HI_HO), ...languages])) {
      const visit = visitTo();
      visit.opened(song, "search");
      const seen = new Set<number>();
      for (let i = 0; i < 50; i++) {
        const { cards } = await visit.deal();
        const rows = cards.map((card) => card.row);
        const { title, language } = real.shop.song(song);
        const all = real.shop.popular(language).length > 50 ? 5 : Math.max(1, rows.length);
        expect([title, i, rows.length, new Set(rows).size, rows.includes(song)]).toEqual([title, i, all, all, false]);
        if (rows.length < 5) few.push(language);
        if (i < 3 && song === row(TUM_HI_HO)) for (const one of rows) expect(seen.has(one)).toBe(false);
        for (const one of rows) seen.add(one);
      }
    }
    expect(new Set(few).size).toBeLessThan(3);
  }, 60_000);

  it("fifty songs are kept, the newest ones", () => {
    const store = new PretendStore();
    const visit = visitTo(store);
    for (let i = 0; i < 60; i++) visit.opened(i, "list");
    const newest = Array.from({ length: 50 }, (_, i) => i + 10);
    expect(visit.rows).toEqual(newest);
    expect(visitTo(store).rows).toEqual(newest);
    expect((JSON.parse(store.setting("visit") ?? "") as { songs: number[] }).songs.at(-1)).toBe(real.shop.song(59).id);
  });

  it("a month of skips does not bury the picks", async () => {
    const store = new PretendStore();
    const visit = visitTo(store);
    visit.opened(row(TUM_HI_HO), "search");
    const { cards } = await visit.deal();
    // Yesterday the listener skipped forty of the best known Hindi songs, many by the same singers as the picks
    const songs = new RealSongs(real);
    store.skipped = real.shop.popular("hi").filter((one) => one !== row(TUM_HI_HO)).slice(0, 40).map((one) => songs.kept(one));
    const skipped = new Set(store.skipped.map((song) => Number(song.key.slice(2))));
    const again = (await visitTo(store).deal()).cards;
    expect(again).toHaveLength(5);
    for (const card of again) expect(skipped.has(real.shop.song(card.row).id)).toBe(false);
    // The best pick that was not skipped is still the first
    const best = cards.find((card) => !skipped.has(real.shop.song(card.row).id));
    if (best && best === cards[0]) expect(again[0]?.row).toBe(best.row);
  });
});

it("nothing is asked of the network by the visit itself", () => {
  const code = readFileSync(path.join(__dirname, "visit.ts"), "utf8");
  expect(code).not.toMatch(/fetch|https?:/);
});
