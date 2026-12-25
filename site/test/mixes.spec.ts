// The mixes: named after what the visitor's likes really share, different from each other, the same all day and new tomorrow.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { type Library, openLibrary } from "../src/library.ts";
import type { Saved } from "../src/mine.ts";
import { type Mix, MIX_LIKES, MIX_SONGS, mixDay, mixes, mixReason, mixSongs } from "../src/mixes.ts";
import type { Next } from "../src/rank.ts";
import { sign } from "../src/sign.ts";
import { ROOM } from "../src/song.tsx";
import type { NextFile, SongFile } from "../src/types.ts";
import { small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop } = lib;
const next = new Map<number, Next[]>();
for (let n = 0; n < 256; n++) for (const [id, found] of Object.entries(read<NextFile>(`${version}/next/${n}.json`))) next.set(shop.rowOf.get(Number(id)) ?? -1, found as Next[]);

/** The songs of a mix, as the page gets them: only the lists of its seeds are there. */
function songsOf(mix: Mix, skipped: number[] = []) {
  shop.next.clear();
  for (const row of mix.seeds) shop.next.set(row, next.get(row) ?? []);
  return mixSongs(lib, mix, skipped);
}

const HOUR = 3_600_000;
const NOON = new Date(2026, 11, 24, 12).getTime();
const TODAY = "2026-12-24", TOMORROW = "2026-12-25";
/** The songs in these rows, the first one kept last: one an hour, so all on the days before if hours is large */
const kept = (rows: number[], hours = 24, songs: Library = lib): Saved[] =>
  rows.map((row, i) => ({ id: songs.shop.song(row).id, title: songs.shop.song(row).title, singer: "", at: NOON - (hours + i) * HOUR }));
const liking = (rows: number[], hours?: number) => ({ likes: kept(rows, hours), lately: [] as Saved[] });
/** The first songs of our list that are like this, best known first */
const like = (what: (song: { language: string; year: number; singers: number[] }) => boolean, count: number) =>
  Array.from({ length: shop.shipped }, (_, row) => row).filter((row) => what(shop.song(row))).slice(0, count);
const singer = (name: string) => lib.places.singers.indexOf(name);

/** The same numbers in every run (mulberry32) */
function dice(seed: number): () => number {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
/** Made-up visitors with 5 to 90 likes and one to four tastes. Each taste begins with a song and grows along the lists of next songs, as on the page. */
const visitors = Array.from({ length: 40 }, (_, n) => {
  const roll = dice(n * 7919 + 13);
  const tastes = Array.from({ length: 1 + Math.floor(roll() * 4) }, () => [Math.floor(roll() ** 3 * shop.shipped)]);
  const likes = new Set<number>();
  for (let i = 0; i < 5 + Math.floor(roll() * 85); i++) {
    const taste = tastes[Math.floor(roll() * tastes.length)]!;
    const row = next.get(taste[Math.floor(roll() * taste.length)]!)?.[Math.floor(roll() ** 2 * 60)]?.[0] ?? taste[0]!;
    likes.add(row);
    taste.push(row);
  }
  for (const row of like(() => true, 5)) if (likes.size < MIX_LIKES) likes.add(row);
  const lately = tastes.flatMap((taste) => taste.slice(-4));
  return { likes: kept([...likes], n % 5 ? 24 : 1), lately: kept([...new Set(lately)], 30) };
});

describe("the day", () => {
  it("begins at four in the morning", () => {
    expect(mixDay(new Date(2026, 11, 25, 3, 59))).toBe(TODAY);
    expect(mixDay(new Date(2026, 11, 25, 4))).toBe(TOMORROW);
    expect(mixDay(new Date(2027, 0, 1, 2))).toBe("2026-12-31");
  });
});

describe("what the mixes are called", () => {
  const titles = (rows: number[]) => mixes(lib, liking(rows), TODAY).map(({ title }) => title);
  it("a language and its years, a singer, and something new at the end", () => {
    const tamil = like((s) => s.language === "ta" && s.year >= 2000 && s.year < 2010 && s.singers.length < 3, 40).filter((_, i) => i % 5 === 0).slice(0, 5);
    const arijit = like((s) => s.language === "hi" && s.singers[0] === singer("Arijit Singh"), 5);
    expect(titles([...tamil, ...arijit])).toEqual(["Around Arijit Singh", "Tamil songs of the 2000s", "Something new"]);
  });
  it("the title keeps its word: every pick in a mix of a language and its years is in that language and from these years", () => {
    let seen = 0;
    for (const mine of visitors) for (const mix of mixes(lib, mine, TODAY)) {
      const [, language, from, to] = /^(\w+) songs(?: (?:of the|since|from) (\d+)s?)?(?: to (\d+))?$/.exec(mix.title) ?? [];
      if (!language) continue;
      seen++;
      const last = mix.title.includes("since") ? 9999 : to ? Number(to) : from ? Number(from) + 9 : 9999;
      for (const { row } of songsOf(mix)) {
        const song = shop.song(row);
        expect(lib.file.languages[song.language], mix.title).toBe(language);
        if (from) expect(song.year >= Number(from) && song.year <= last, `${song.year} in ${mix.title}`).toBe(true);
      }
    }
    expect(seen).toBeGreaterThan(40);
  });
  it("the style sheet can paint every name", () => {
    const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
    const names = ["Something new", ...lib.places.singers.map((name) => `Around ${name}`), ...Object.values(lib.file.languages).flatMap((name) => ["", " of the 2010s", " since 1990", " before 1990", " from 1950 to 1969"].map((years) => `${name} songs${years}`))];
    const missing = names.filter((name) => Object.values(ROOM).some((room) => sign(name, room).split(" ").some((c) => !css.includes(`.${c}{`) && !css.includes(`.${c} {`))));
    expect(missing).toEqual([]);
  });
});

describe("for made-up visitors", () => {
  it("they are different from each other, long enough, and need few files", () => {
    for (const [n, mine] of visitors.entries()) {
      const all = mixes(lib, mine, TODAY);
      expect(all.length, `visitor ${n}`).toBeLessThanOrEqual(6);
      expect(all.map(({ number }) => number)).toEqual(all.map((_, i) => i + 1));
      expect(new Set(all.map(({ title }) => title)).size, "two mixes with one name").toBe(all.length);
      const seen = new Set<number>();
      for (const mix of all) {
        expect(mix.seeds.length).toBeLessThanOrEqual(10);
        const songs = songsOf(mix);
        expect(songs.length, `${mix.title} of visitor ${n}`).toBeGreaterThanOrEqual(20);
        expect(songs.length).toBeLessThanOrEqual(MIX_SONGS);
        for (const song of songs) {
          expect(seen.has(song.row), "in two mixes, or twice in one").toBe(false);
          seen.add(song.row);
          expect(mix.known.includes(song.row), "a song that they know, as a pick of ours").toBe(song.own);
          expect(mixReason(lib, song)).toMatch(song.own ? /^You liked this$/ : /^(Often played with|Same (film|album):|Also by|Fans of|Popular in|Also in|Also from the|Only our guess$)/);
        }
        expect(songs.filter(({ own }) => own).length).toBeLessThanOrEqual(6);
      }
    }
  });
  it("two songs of one singer do not follow each other", () => {
    let [pairs, same] = [0, 0];
    for (const mine of visitors) for (const mix of mixes(lib, mine, TODAY)) songsOf(mix).reduce((a, b) => {
      const [x, y] = [shop.song(a.row).singers[0], shop.song(b.row).singers[0]];
      pairs++;
      if (x !== undefined && x === y) same++;
      return b;
    });
    expect(same / pairs).toBeLessThan(0.005); // only where a mix has hardly anybody else
  });
  it("Something new has only singers whom the visitor has not liked", () => {
    for (const mine of visitors) {
      const mix = mixes(lib, mine, TODAY).at(-1)!;
      expect(mix.title).toBe("Something new");
      const liked = new Set(mix.from.flatMap((row) => shop.song(row).singers));
      expect(songsOf(mix).filter(({ row }) => shop.song(row).singers.some((k) => liked.has(k)))).toEqual([]);
    }
  });
  it("the same all day long, and other songs tomorrow", () => {
    let [stay, all] = [0, 0];
    for (const mine of visitors) {
      const [one, two] = [mixes(lib, mine, TODAY), mixes(lib, mine, TODAY)].map((some) => some.map((mix) => ({ title: mix.title, songs: songsOf(mix) })));
      expect(one).toEqual(two);
      for (const mix of mixes(lib, mine, TOMORROW)) {
        const before = one!.find(({ title }) => title === mix.title)?.songs.map(({ row }) => row);
        if (!before) continue;
        const now = songsOf(mix).map(({ row }) => row);
        expect(now).not.toEqual(before);
        all += now.length;
        stay += now.filter((row) => before.includes(row)).length;
      }
    }
    expect(stay / all).toBeLessThan(0.5);
  });
});

describe("what a visitor does", () => {
  const twelve = like((s) => s.language === "hi" && s.year >= 2010, 12);
  it("there are none before five likes", () => {
    expect(mixes(lib, liking(twelve.slice(0, 4)), TODAY)).toEqual([]);
    expect(mixes(lib, liking([]), TODAY)).toEqual([]);
    expect(mixes(lib, liking(twelve.slice(0, 5)), TODAY).length).toBeGreaterThanOrEqual(2);
  });
  it("a like of today changes nothing before tomorrow", () => {
    const more = kept([like((s) => s.language === "ta", 1)[0]!], 1);
    const mine = { likes: [...more, ...kept(twelve)], lately: [] };
    const seeds = (all: Mix[]) => all.map(({ title, seeds }) => ({ title, seeds }));
    expect(seeds(mixes(lib, mine, TODAY))).toEqual(seeds(mixes(lib, liking(twelve), TODAY)));
    expect(seeds(mixes(lib, mine, TOMORROW))).not.toEqual(seeds(mixes(lib, liking(twelve), TOMORROW)));
  });
  it("on the first day the likes made so far count, and the sixth changes nothing", () => {
    const first = (count: number) => mixes(lib, liking(twelve.slice(-count), 1), TODAY).map(({ from }) => from);
    expect(first(5).length).toBeGreaterThan(0);
    expect(first(6)).toEqual(first(5));
    expect(first(10)).not.toEqual(first(5));
  });
  it("skipped songs stay out, a like among them too, and the other picks stay", () => {
    const [mix] = mixes(lib, liking(twelve), TODAY);
    const before = songsOf(mix!).map(({ row }) => row);
    const skipped = [before[0]!, before[3]!, before[7]!];
    const after = songsOf(mix!, skipped).map(({ row }) => row);
    expect(after.filter((row) => skipped.includes(row))).toEqual([]);
    expect(before.filter((row) => !after.includes(row)).length).toBeLessThanOrEqual(skipped.length + 1); // another version of a skipped song may go with it
  });
  it("songs lately played are no picks of ours", () => {
    const [mix] = mixes(lib, liking(twelve), TODAY);
    const played = songsOf(mix!).filter(({ own }) => !own).slice(0, 4).map(({ row }) => row);
    const [again] = mixes(lib, { ...liking(twelve), lately: kept(played) }, TODAY);
    expect(songsOf(again!).filter(({ row }) => played.includes(row))).toEqual([]);
  });
});

describe("with next to nothing to go by", () => {
  it("a list with nine songs, and likes that we do not have any more", async () => {
    const tiny = await small();
    const mine = { likes: kept([0, 1, 2, 3, 4], 24, tiny), lately: [] };
    for (const mix of mixes(tiny, mine, TODAY)) expect(mixSongs(tiny, mix).length).toBeGreaterThan(0);
    const gone = Array.from({ length: 9 }, (_, i) => ({ id: 5_000_000_000_000 + i, title: "Gone", singer: "", at: 1 }));
    expect(mixes(tiny, { likes: gone, lately: [] }, TODAY)).toEqual([]);
  });
  it("without the lists of next songs a mix still has songs", () => {
    const [mix] = mixes(lib, liking(like((s) => s.language === "hi", 8)), TODAY);
    shop.next.clear();
    expect(mixSongs(lib, mix!).length).toBe(MIX_SONGS);
  });
});
