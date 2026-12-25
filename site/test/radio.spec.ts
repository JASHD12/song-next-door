// A radio on the real songs: that it stays near its seed, and what it never does. The list of videos is made up.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openLibrary } from "../src/library.ts";
import { type Course, radioOf, type Seed } from "../src/radio.ts";
import { nextSongs, weighed } from "../src/radio-next.ts";
import { FANS, FILM, GUESS, type Next, NEWEST, type Pick, PLAYED, POPULAR, SINGER } from "../src/rank.ts";
import type { NextFile, SongFile } from "../src/types.ts";
import { ROW, small } from "./small.ts";

const data = path.join(import.meta.dirname, "../public/data");
const read = <T>(name: string): T => JSON.parse(readFileSync(path.join(data, name), "utf8")) as T;
const { version } = read<{ version: string }>("version.json");
const lib = await openLibrary(read<SongFile>(`${version}/songs.json`));
const { shop, places } = lib;
for (let n = 0; n < 256; n++) for (const [id, found] of Object.entries(read<NextFile>(`${version}/next/${n}.json`))) shop.next.set(shop.rowOf.get(Number(id)) ?? -1, found as Next[]);

const NONE: Course = { songs: [], liked: [], skipped: [], gone: [] };
/** Four of five songs have a video */
const plays = (row: number) => row % 5 !== 4;
/** Chance that is the same in every run */
const dice = (n: number) => () => { n = (n * 1103515245 + 12345) % 2147483648; return n / 2147483648; };
const song = (row: number) => shop.song(row);
const named = (title: string) => shop.songs.findIndex((s) => s.title === title);

/** Plays a radio for so many songs, five picks at a time, as listening.ts does. The first pick is null: the radio's own song. */
function listen(seed: Seed, count: number, random = dice(7)) {
  const radio = radioOf(lib, seed)!;
  const heard: (Pick | null)[] = [null];
  const songs = [radio.songs.find(plays)!];
  while (songs.length <= count) {
    const picks = nextSongs(shop, radio, { ...NONE, songs }, plays, 5, random);
    if (!picks.length) break;
    songs.push(...picks.map((p) => p.row));
    heard.push(...picks);
  }
  return { radio, songs, picks: heard };
}
/** The best-known song with a video of each language and decade, those with the most songs first */
function seeds(most: number): number[] {
  const groups = new Map<string, number[]>();
  shop.songs.forEach((s, row) => {
    const name = `${s.language} ${Math.floor(s.year / 10)}`;
    if (s.language && s.year) groups.set(name, [...(groups.get(name) ?? []), row]);
  });
  return [...groups.values()].sort((a, b) => b.length - a.length).map((rows) => rows.find(plays)).filter((row) => row !== undefined).slice(0, most);
}

describe("where it begins", () => {
  it("knows a song, a singer and a film, and says how they are called", () => {
    const tum = named("Tum Hi Ho");
    expect(radioOf(lib, { song: song(tum).id })).toEqual({ name: "Tum Hi Ho", songs: [tum], singer: -1, film: -1 });
    const singer = radioOf(lib, { singer: "Arijit Singh" })!;
    expect([singer.name, places.singers[singer.singer], singer.film, singer.songs.every((row) => song(row).singers.includes(singer.singer))]).toEqual(["Arijit Singh", "Arijit Singh", -1, true]);
    const film = radioOf(lib, { film: "Aashiqui 2", of: song(tum).id })!;
    expect([film.name, film.film, film.singer, film.songs.includes(tum)]).toEqual(["Aashiqui 2", song(tum).film, -1, true]);
  });
  it("is nothing for a song, a singer or a film that we do not have", () => {
    expect([radioOf(lib, { song: 1 }), radioOf(lib, { singer: "Nobody at all" }), radioOf(lib, { film: "No such film", of: 1 })]).toEqual([null, null, null]);
  });
});

describe("how it goes on", () => {
  it("after 40 songs it is still in the language and the time of its song, for 30 seeds from many languages and decades", () => {
    const all = seeds(30);
    expect(new Set(all.map((row) => song(row).language)).size).toBeGreaterThan(5);
    for (const seed of all) {
      const { songs } = listen({ song: song(seed).id }, 40);
      const far = songs.slice(1, 41).filter((row) => song(row).language !== song(seed).language || Math.abs(song(row).year - song(seed).year) > 15);
      expect([song(seed).title, songs.length > 40, far.map((row) => song(row).title)]).toEqual([song(seed).title, true, []]);
    }
  });

  it("no song or version twice, two of five at most by one singer or from one film, always with a video and with a true reason", () => {
    const from: Seed[] = [...seeds(12).map((row) => ({ song: song(row).id })), { singer: "Arijit Singh" }, { singer: "Lata Mangeshkar" }, { singer: "Sid Sriram" }, { film: "Aashiqui 2", of: song(named("Tum Hi Ho")).id }];
    for (const seed of from) {
      const { radio, songs, picks } = listen(seed, 80, dice(3));
      expect(new Set(songs.map((row) => shop.base(row))).size).toBe(songs.length);
      expect(songs.every(plays)).toBe(true);
      for (let i = 0; i + 5 <= songs.length; i++) {
        const five = songs.slice(i, i + 5).map(song);
        for (const { film, singers: [singer] } of five) {
          if (singer !== undefined && singer !== radio.singer) expect(five.filter((s) => s.singers[0] === singer).length).toBeLessThan(3);
          if (film >= 0 && film !== radio.film) expect(five.filter((s) => s.film === film).length).toBeLessThan(3);
        }
      }
      picks.forEach((pick, i) => {
        if (!pick || pick.reason === POPULAR || pick.reason === GUESS) return;
        expect(songs.slice(0, i)).toContain(pick.because); // it names a song that was heard here
        const [now, then] = [song(pick.row), song(pick.because)];
        if (pick.reason === FILM) expect(now.film).toBe(then.film);
        if (pick.reason === SINGER) expect(now.singers.some((k) => then.singers.includes(k))).toBe(true);
        if (pick.reason === PLAYED || pick.reason === FANS) expect(shop.next.get(pick.because)?.some(([row, , reason]) => row === pick.row && reason === pick.reason)).toBe(true);
      });
    }
  });

  it("a singer's or a film's own songs take every second turn, as long as there are any", () => {
    const { radio, songs } = listen({ singer: "Arijit Singh" }, 20);
    expect(songs.slice(0, 20).map((row) => radio.songs.includes(row))).toEqual(songs.slice(0, 20).map((_, i) => i % 2 === 0));
    const film = listen({ film: "Aashiqui 2", of: song(named("Tum Hi Ho")).id }, 40);
    const own = film.radio.songs.filter(plays);
    expect(new Set(film.songs.filter((row) => own.includes(row)).map((row) => shop.base(row))).size).toBe(new Set(own.map((row) => shop.base(row))).size);
  });

  it("is not the same every time", () => {
    const seed = { song: song(named("Tum Hi Ho")).id };
    expect(listen(seed, 10, dice(1)).songs).not.toEqual(listen(seed, 10, dice(2)).songs);
  });

  it("ends when a small library has nothing more, instead of a song twice", async () => {
    const few = await small();
    const radio = radioOf(few, { song: 1001 })!;
    const picks = nextSongs(few.shop, radio, { ...NONE, songs: [ROW.first] }, () => true, 50);
    expect(new Set(picks.map((p) => p.row)).size).toBe(picks.length);
    expect(picks.map((p) => p.row)).not.toContain(ROW.first);
    expect(nextSongs(few.shop, radio, { ...NONE, songs: [ROW.first, ...picks.map((p) => p.row)] }, () => true, 5)).toEqual([]);
    expect(nextSongs(few.shop, radio, { ...NONE, songs: [ROW.first] }, () => false, 5)).toEqual([]);
  });
});

describe("what the listener does while it is on", () => {
  const tum = named("Tum Hi Ho");
  const radio = radioOf(lib, { song: song(tum).id })!;
  const next = (course: Partial<Course>, most = 8) => nextSongs(shop, radio, { ...NONE, songs: [tum], ...course }, plays, most, dice(5)).map((p) => p.row);

  it("a skip gives the singer and the film of that song a rest for four songs, and it names no reason any more", () => {
    for (const skipped of next({})) {
      const course = { ...NONE, songs: [tum, skipped], skipped: [skipped] };
      const picks = nextSongs(shop, radio, course, plays, 8, dice(5));
      const four = picks.slice(0, 4).map((p) => song(p.row));
      expect(four.filter((s) => s.singers[0] === song(skipped).singers[0] || (s.film >= 0 && s.film === song(skipped).film))).toEqual([]);
      expect(picks.map((p) => p.because)).not.toContain(skipped);
      expect(weighed(radio, course)).toEqual([tum]);
    }
  });

  it("a like brings songs that go with it, also from another language, and the radio stays with its seed", () => {
    for (const like of [named("Bekhayali"), shop.songs.findIndex((s) => s.language === "ta")]) {
      const picks = nextSongs(shop, radio, { ...NONE, songs: [tum], liked: [like] }, plays, 9, dice(5));
      expect(picks[0]?.because).toBe(like);
      expect(picks.filter((p) => p.because === like).length).toBeGreaterThan(1);
      expect(picks.filter((p) => p.because === tum).length).toBeGreaterThan(2);
    }
  });

  it("songs heard before, and those taken out of the queue, do not come", () => {
    const gone = next({});
    expect(next({ gone }, 20).filter((row) => gone.includes(row))).toEqual([]);
  });

  it("is weighed with at most five songs, and the seed counts most however long it plays", () => {
    const songs = [tum, ...next({}, 60)];
    const rows = weighed(radio, { ...NONE, songs, liked: [named("Kesariya"), named("Kabira"), named("Bekhayali")] });
    expect([rows.length, rows.at(-1), rows.at(-2)]).toEqual([NEWEST, tum, named("Bekhayali")]);
  });
});
