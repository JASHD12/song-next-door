// A newer song list whose rows are all different, and a song that it does not have any more. Tests 10, 19 and 20 of HANDOVER-APP.md.
import { afterEach, beforeEach, expect, it, jest } from "@jest/globals";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { BUILT_IN } from "../data.ts";
import type { Next, SongFile } from "../shared.ts";
import { HOME, PLAYLIST, SONG, WORDS } from "../texts.ts";
import { Phone } from "./phone.ts";

jest.setTimeout(120_000);
let phone: Phone;
beforeEach(() => { phone = new Phone(); });
afterEach(async () => { await phone.end(); });

const NEWER = "0123456789";
const TUM = 1073359419;
const data = join(process.cwd(), "..", "site/public/data", BUILT_IN);
const read = <T>(path: string) => JSON.parse(readFileSync(join(data, path), "utf8")) as T;

/** The list from back to front, and without one song. So every number of a row means another song than before */
function newer(gone: number): { songs: string; next: (part: number) => string } {
  const old = read<SongFile>("songs.json");
  const kept = old.songs.map((song, row) => ({ song, row })).filter(({ song }) => song[0] !== gone).reverse();
  const rowOf = new Map(kept.map(({ row }, now) => [row, now]));
  expect(kept.filter(({ row }, now) => row === now).length).toBeLessThanOrEqual(1);
  return {
    songs: JSON.stringify({ ...old, version: NEWER, made: "2027-01-10", songs: kept.map(({ song }) => song) }),
    next: (part) => JSON.stringify(Object.fromEntries(Object.entries(read<Record<string, Next[]>>(`next/${part}.json`)).map(([id, list]) =>
      [id, list.flatMap(([row, score, kind]) => { const now = rowOf.get(row); return now === undefined ? [] : [[now, score, kind]]; })]))),
  };
}
const list = newer(TUM);
const listed = () => phone.names().flatMap((name) => /^More for (.+)$/.exec(name)?.[1] ?? []);
const library = async (name: string) => {
  await phone.tab(WORDS.library, "/library");
  await phone.tap(new RegExp(`^${name}, `));
};

it("a newer list loses nothing of the library, not even a song that it does not have any more", async () => {
  await phone.start();
  await phone.welcome({ app: "Spotify" });
  for (const [i, title] of ["Kesariya", "Tum Hi Ho", "Naatu Naatu"].entries()) {
    await phone.find(title.toLowerCase(), title);
    await phone.tap(`Like ${title}`);
    await phone.tap(`Add to playlist: ${title}`);
    if (!i) {
      await phone.type(/^Name of/, "Best of all");
      await phone.tap(PLAYLIST.save);
    } else await phone.tap(/^Best of all/);
    await phone.see(WORDS.songs(i + 1));
    await phone.back();
  }
  // Skipped songs stay away with the newer list too
  const skipped = phone.cards()[0]!;
  await phone.tap(`Skip ${skipped}`);

  // The website has a newer list. This start loads it, the next one uses it
  await phone.stop();
  phone.web.site.version = NEWER;
  phone.web.site.lists.set(NEWER, list);
  await phone.start();
  await phone.until(() => phone.web.paths().includes(`/data/${NEWER}/songs.json`), "the newer list was not loaded");
  await phone.find("tumhi ho", "Tum Hi Ho");
  expect(phone.web.paths().filter((path) => path.startsWith(`/data/${NEWER}/next/`))).toEqual([]);
  await phone.stop();
  await phone.start();
  await phone.see(HOME.nextAfter("Naatu Naatu")); // Tum Hi Ho was the newest song of the visit, and there is no page for it any more
  expect(phone.web.paths().some((path) => path.startsWith(`/data/${NEWER}/next/`))).toBe(true);
  expect(phone.web.paths().filter((path) => path === `/data/${NEWER}/songs.json`)).toHaveLength(1);

  for (const [name, titles] of [[WORDS.likedSongs, ["Naatu Naatu", "Tum Hi Ho", "Kesariya"]], ["Best of all", ["Kesariya", "Tum Hi Ho", "Naatu Naatu"]], [WORDS.history, ["Tum Hi Ho", "Naatu Naatu", "Kesariya"]]] as const) {
    await library(name);
    await phone.until(() => listed().length === 3, `not all songs in ${name}`);
    expect(listed()).toEqual(titles);
  }

  // Its page opens, says so, and still leads to the listener's music app
  await phone.tap(/^Tum Hi Ho, /);
  await phone.see(SONG.left);
  expect(phone.screen()).toEqual(expect.arrayContaining(["Tum Hi Ho", "Aashiqui 2", "Arijit Singh", "2013"]));
  await phone.tap("Open the full song: Tum Hi Ho");
  expect(phone.opened[0]).toMatch(/^https:\/\/open\.spotify\.com\/search\/Tum/);
  await phone.tap("Liked Tum Hi Ho");
  await phone.pass(200);
  expect(phone.has("Like Tum Hi Ho")).toBe(true);

  await library("Best of all");
  await phone.tap(PLAYLIST.edit);
  await phone.tap(PLAYLIST.down("Tum Hi Ho"));
  await phone.see(PLAYLIST.moved("Tum Hi Ho", 3, 3));
  await phone.tap(PLAYLIST.out("Tum Hi Ho"));
  await phone.tap(WORDS.done);
  expect(listed()).toEqual(["Kesariya", "Naatu Naatu"]);

  await phone.find("naatu naatu", "Naatu Naatu");
  for (let i = 0; i < 4; i++) {
    expect(await phone.dealt()).not.toContain(skipped);
    await phone.tap(SONG.fiveMore);
    await phone.pass(300);
  }
});

it("the website has thrown the old list away: the newer one takes over at once, and the song in sight stays", async () => {
  await phone.start();
  await phone.welcome();
  await phone.pass(1000); // this start has asked for the version already
  phone.web.site.old = false;
  phone.web.site.version = NEWER;
  phone.web.site.lists.set(NEWER, list);
  await phone.find("kesariya", "Kesariya");
  expect(phone.sees("Film: Brahmastra")).toBe(true);
  expect(phone.sees(/^Often played with Kesariya$/)).toBe(true);
  expect(phone.web.paths().some((path) => path.startsWith(`/data/${NEWER}/next/`))).toBe(true);
  const cards = phone.cards();
  await phone.tap(new RegExp(`^${cards[1]}, `), 0);
  await phone.see(cards[1]!);
  await phone.dealt();
  await phone.back();
  expect(phone.cards()).toEqual(cards);
});
