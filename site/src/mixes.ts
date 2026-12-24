// Mixes for the visitor: up to six lists of songs, made on this device from what they like and play. Nothing is sent.
// mixes() says which there are, and reads nothing but songs.json for that. mixSongs() fills one of them, once the lists of next songs are
// there for its seeds: page.fetched(mix.seeds). The phone app uses this file too, so it knows neither the page nor the browser.
import type { Library } from "./library.ts";
import { rowsOf, type Saved } from "./mine.ts";
import { NEWEST, type Pick, picks, POPULAR, type Song } from "./rank.ts";
import { languageName, reasonText } from "./words.ts";

export interface Mix {
  /** From 1. The address of its page is myPage(`mix-${number}`) */
  number: number;
  /** "Tamil songs of the 2000s", "Around Arijit Singh" or "Something new" */
  title: string;
  /** One sentence that says which likes it comes from */
  about: string;
  /** Rows of all likes that belong to it, newest first */
  from: number[];
  /** Rows of the likes whose next songs we take today. Ten at most, because each may need a file of its own, of about 25 KB */
  seeds: number[];
  /** Rows of the likes that come in between our picks today */
  own: number[];
  /** Rows of songs that the visitor knows, so they are no picks of ours: liked, or lately played */
  known: number[];
  /** May this song be a pick for this mix? 2: yes. 1: only if there are too few, because it rests today. 0: no, or it belongs to another mix */
  fits: (row: number) => 0 | 1 | 2;
}
/** own: one of the visitor's likes, not a pick of ours */
export interface MixSong extends Pick { own: boolean }

/** So many songs in a mix, and at most so many of the visitor's own among them */
export const MIX_SONGS = 30;
const OWN = 6;
/** So many likes before there are mixes */
export const MIX_LIKES = 5;
/** So many likes make a group. So many groups get a mix each, and "Something new" comes after them */
const GROUP = 3;
const GROUPS = 5;
/** So many likes are asked for their next songs, NEWEST at a time */
const SEEDS = 2 * NEWEST;
/** A mix that is named after a language or its years needs so many songs to choose from. With fewer than PLENTY it need not share them */
const CHOICE = 100;
const PLENTY = 500;
/** So many picks are asked for at a time, because many of them belong to another mix */
const FAR = 120;
/** So many picks by one main singer in a mix */
const EACH = 2;
/** A day begins at four in the morning: nobody's mix changes while they still listen at midnight */
const DAWN = 4;
/** The last year of a mix without years in its name */
const ALWAYS = 9999;

/** The day for mixes(), as 2026-12-24 */
export function mixDay(now: Date): string {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - DAWN);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
}

/** A random number from 0 up to 1 that is always the same for the same words. The day is one of them, so it lasts for a day. */
function luck(...words: (string | number)[]): number {
  let n = 2166136261;
  for (const letter of words.join(" ")) n = Math.imul(n ^ (letter.codePointAt(0) ?? 0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  n = Math.imul(n ^ (n >>> 13), 3266489909);
  return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32;
}

/** One of each list in turn, until all are used up */
const inTurns = <T>(lists: T[][]): T[] => Array.from({ length: Math.max(0, ...lists.map((list) => list.length)) }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1))).flat();

/** The rows that have something in common, by what that is */
function together<K>(rows: number[], keys: (row: number) => K[]): Map<K, number[]> {
  const found = new Map<K, number[]>();
  for (const row of rows) for (const key of keys(row)) {
    const same = found.get(key);
    if (same) same.push(row);
    else found.set(key, [row]);
  }
  return found;
}

/** Likes in one language that share more than that: a singer (-1 for none), or their years, the last one included. choice: so many songs we have like that */
interface Group { language: string; singer: number; from: number; to: number; likes: number[]; choice: number }

const allYears = ({ from, to }: Group) => from === 0 && to === ALWAYS;
const decadeOf = (year: number) => year - (year % 10);

/** Does the song keep what the name of this mix promises? A song whose year we do not know is in none that names years. */
const named = (g: Group, s: Song) =>
  g.singer >= 0 ? s.singers.includes(g.singer) : s.language === g.language && (allYears(g) || (s.year > 0 && s.year >= g.from && s.year <= g.to));

/**
 * Divides the likes into groups that really share something. In the engine's lists of next songs, 33 of 100 songs by the same singer stand
 * together, 15 by the same composer, 5 in the same language and from the same decade, 1 in the same language only, and next to none that
 * share only the decade. So a group is always in one language, and it is worth the more the narrower it is.
 */
function groupsOf({ shop }: Library, likes: number[]): Group[] {
  const song = (row: number) => shop.song(row);
  // So many songs there are to choose from
  const decades = new Map<string, Map<number, number>>();
  const singers = new Map<string, number>();
  for (let row = 0; row < shop.shipped; row++) {
    const s = song(row);
    const years = decades.get(s.language) ?? new Map<number, number>();
    decades.set(s.language, years.set(decadeOf(s.year), (years.get(decadeOf(s.year)) ?? 0) + 1));
    for (const k of s.singers) singers.set(`${k} ${s.language}`, (singers.get(`${k} ${s.language}`) ?? 0) + 1);
  }
  const between = (language: string, from: number, to: number) => {
    let songs = 0;
    for (const [d, n] of decades.get(language) ?? []) if (d >= from && d <= to) songs += n;
    return songs;
  };
  const choice = (g: Group) => (g.singer < 0 ? between(g.language, g.from, g.to) : (singers.get(`${g.singer} ${g.language}`) ?? 0));
  const worth = (g: Group) => g.likes.length * Math.log2(shop.shipped / Math.max(MIX_SONGS, choice(g)));
  const all = (groups: Group[]) => groups.reduce((sum, g) => sum + worth(g), 0);
  const best = (groups: Group[]) => groups.sort((a, b) => worth(b) - worth(a)).slice(0, GROUPS);

  /** The years of these likes: as few decades as they need, or more if there are too few songs. All stay between from and to. */
  const byYears = (language: string, likes: number[], from: number, to: number): Group => {
    const there = [...(decades.get(language)?.keys() ?? [])].filter((d) => d > 0 && d >= from && d <= to).sort((a, b) => a - b);
    const places = likes.map((row) => there.indexOf(decadeOf(song(row).year))).filter((i) => i >= 0);
    const group = { language, singer: -1, from, to, likes };
    if (!places.length) return group;
    let [first, last] = [Math.min(...places), Math.max(...places)];
    const songs = (i: number) => between(language, there[i] ?? -1, there[i] ?? -1);
    const few = () => between(language, there[first] ?? 0, there[last] ?? 0) < CHOICE;
    while (last - first < 2 && few() && last - first < there.length - 1) {
      if (songs(first - 1) > songs(last + 1)) first--;
      else last++;
    }
    // A name with three decades or more would say little, so then it is all years that there are.
    if (last - first >= 2) return group;
    return { ...group, from: there[first] ?? from, to: last > first && last === there.length - 1 ? to : (there[last] ?? to) + 9 };
  };

  /** The ways to make two groups of one, or a narrower one that leaves out a like or two. */
  const ways = (g: Group, groups: Group[]): Group[][] => {
    if (g.singer >= 0) return [];
    const room = (groups.filter((o) => o.language === g.language).length + 1) * CHOICE <= between(g.language, 0, ALWAYS);
    const found: Group[][] = [];
    for (const [singer, his] of together(g.likes, (row) => song(row).singers)) {
      if (his.length < GROUP || groups.some((o) => o.singer === singer)) continue;
      const taken = new Set(his);
      const others = g.likes.filter((row) => !taken.has(row));
      const around = { language: g.language, singer, from: 0, to: ALWAYS, likes: his };
      if (others.length < GROUP) found.push([around]);
      else if (room) found.push([around, byYears(g.language, others, g.from, g.to)]);
    }
    for (const d of room ? together(g.likes, (row) => [decadeOf(song(row).year)]).keys() : []) {
      const [before, since] = [g.likes.filter((row) => song(row).year < d), g.likes.filter((row) => song(row).year >= d)];
      if (d <= g.from || before.length < GROUP || since.length < GROUP) continue;
      const two = [byYears(g.language, before, g.from, d - 1), byYears(g.language, since, d, g.to)];
      if (two.every((part) => choice(part) >= CHOICE)) found.push(two);
    }
    return found;
  };

  const languages = [...together(likes, (row) => [song(row).language])].filter(([code, rows]) => code && rows.length >= GROUP && between(code, 0, ALWAYS) >= MIX_SONGS);
  let groups = best(languages.map(([code, rows]) => byYears(code, rows, 0, ALWAYS)));
  for (;;) {
    let better = groups;
    for (const g of groups) for (const parts of ways(g, groups)) {
      const next = best([...groups.filter((o) => o !== g), ...parts]);
      if (all(next) > all(better) + 1e-6) better = next; // so it ends: the sum goes up each time
    }
    if (better === groups) return groups;
    groups = better;
  }
}

function titleOf(lib: Library, g: Group): string {
  if (g.singer >= 0) return `Around ${lib.places.singers[g.singer]}`;
  const songs = `${languageName(lib, g.language)} songs`;
  if (allYears(g)) return songs;
  if (g.from === 0) return `${songs} before ${g.to + 1}`;
  if (g.to === ALWAYS) return `${songs} since ${g.from}`;
  return g.to - g.from < 10 ? `${songs} of the ${g.from}s` : `${songs} from ${g.from} to ${g.to}`;
}

/** "Kesariya, Tum Hi Ho and 8 more" */
function some({ shop }: Library, rows: number[]): string {
  const names = rows.slice(0, 3).map((row) => shop.song(row).title);
  const last = rows.length > names.length ? `${rows.length - names.length} more` : names.pop();
  return names.length ? `${names.join(", ")} and ${last}` : `${last}`;
}

/**
 * The likes that count today, newest first: those from before today, so that a mix stays the same while the visitor likes songs in it.
 * On the first day the first 5, 10, 20, 40 … count. The songs of the chart come later than the page, so they do not count.
 */
function counted(lib: Library, likes: Saved[], from: number): number[] {
  const rows = (songs: Saved[]) => rowsOf(lib, songs).filter((row) => row < lib.shop.shipped);
  const before = rows(likes.filter((song) => song.at < from));
  if (before.length >= MIX_LIKES) return before;
  const all = rows(likes);
  let most = MIX_LIKES;
  while (2 * most <= all.length) most *= 2;
  return all.slice(-most);
}

/**
 * The mixes of a day: one for each group of likes, and "Something new" with singers whom the visitor has not liked yet. No song is in two
 * of them. mine: both lists newest first. day: from mixDay(). There are none before MIX_LIKES likes.
 */
export function mixes(lib: Library, mine: { likes: Saved[]; lately: Saved[] }, day: string): Mix[] {
  const { shop } = lib;
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  const from = new Date(year, month - 1, date, DAWN).getTime();
  const likes = counted(lib, mine.likes, from);
  if (mine.likes.length < MIX_LIKES || !likes.length) return [];
  const played = rowsOf(lib, mine.lately.filter((song) => song.at < from));
  const known = [...new Set([...likes, ...played])];

  // First the one that the visitor played most lately.
  const love = new Map(groupsOf(lib, likes).map((g) => [g, g.likes.length + played.filter((row) => named(g, shop.song(row))).length]));
  const groups = [...love.keys()].sort((a, b) => (love.get(b) ?? 0) - (love.get(a) ?? 0));
  const liked = new Set(likes.flatMap((row) => shop.song(row).singers));

  /** The mixes that may have this song, by their places. The one after all groups is "Something new" */
  const homes = (s: Song): number[] => {
    const here = groups.flatMap((g, i) => (g.language === s.language ? [i] : []));
    const by = here.filter((i) => groups[i]!.singer >= 0 && named(groups[i]!, s));
    if (by.length) return by; // a song by the singer of a mix belongs there
    const years = here.filter((i) => groups[i]!.singer < 0 && named(groups[i]!, s));
    const around = groups.flatMap((g, i) => (g.singer >= 0 && (g.language === s.language || !here.length) ? [i] : []));
    return [...years, ...around, ...(s.singers.some((k) => liked.has(k)) ? [] : [groups.length])];
  };
  /**
   * They draw lots for it. All songs of a singer go to the same mix that day, so that the mixes differ in their singers as well. One lot in
   * two is for nobody: then the song rests, and tomorrow's mix is another one.
   */
  const fits = (place: number) => (row: number) => {
    if (row >= shop.shipped) return 0;
    const s = shop.song(row);
    const all = homes(s);
    const at = all.indexOf(place);
    if (at < 0) return 0;
    const lot = Math.floor(luck(day, all.length > 1 ? (s.singers[0] ?? s.id) : s.id) * Math.max(2, all.length));
    return lot === at ? 2 : lot < all.length ? 0 : 1;
  };

  const shuffled = (rows: number[], why = "") => rows.map((row) => ({ row, luck: luck(day, why, shop.song(row).id) })).sort((a, b) => a.luck - b.luck).map(({ row }) => row);
  /** Of many likes one half are among the newest ones, the other half are older */
  const drawn = (rows: number[]) => {
    const older = shuffled(rows.slice(SEEDS)).slice(0, NEWEST);
    return [...shuffled(rows.slice(0, SEEDS)).slice(0, SEEDS - older.length), ...older];
  };
  const inGroups = new Set(groups.flatMap((g) => g.likes));
  const everywhere = inTurns([...groups.map((g) => g.likes), likes.filter((row) => !inGroups.has(row))].map((rows) => shuffled(rows, "new"))).slice(0, SEEDS);

  return [
    ...groups.map((g) => {
      const seeds = drawn(g.likes);
      return { title: titleOf(lib, g), about: `From songs that you liked: ${some(lib, seeds)}.`, from: g.likes, seeds, own: shuffled(seeds, "own").slice(0, OWN) };
    }),
    { title: "Something new", about: `By singers you have not liked yet, found next to ${some(lib, everywhere)}.`, from: likes, seeds: everywhere, own: [] },
  ].map((mix, i) => ({ ...mix, number: i + 1, known, fits: fits(i) }));
}

/** Do they share a singer? Composers do not count, unless a song names nobody else first. */
function alike({ file, shop }: Library, a: number, b: number): boolean {
  const [x, y] = [shop.song(a).singers, shop.song(b).singers];
  return x.length > 0 && (x[0] === y[0] || x.some((k) => y.includes(k) && !file.music.includes(k)));
}

/** Moves songs so that no two of one singer follow each other, as far as that can be avoided. */
function apart(lib: Library, songs: MixSong[]): MixSong[] {
  const left = [...songs];
  const out: MixSong[] = [];
  while (left.length) {
    const last = out.at(-1);
    out.push(...left.splice(Math.max(0, left.findIndex((s) => !last || !alike(lib, last.row, s.row))), 1));
  }
  // Those that are left over at the end go between two others further up.
  for (let i = out.length - 1; i > 0; i--) {
    const [before, song] = [out[i - 1], out[i]];
    if (!before || !song || !alike(lib, before.row, song.row)) continue;
    const at = out.findIndex((s, k) => k > 0 && k < i && !alike(lib, out[k - 1]!.row, song.row) && !alike(lib, song.row, s.row));
    if (at > 0) out.splice(at, 0, ...out.splice(i, 1));
  }
  return out;
}

/**
 * The songs of a mix: our best next songs after the visitor's likes, with some of these likes in between. The lists of next songs must be
 * there for its seeds. skipped: rows of songs that stay out.
 */
export function mixSongs(lib: Library, mix: Mix, skipped: number[] = []): MixSong[] {
  const { shop } = lib;
  const { seeds } = mix;
  const own = mix.own.filter((row) => !skipped.includes(row));
  const size = Math.ceil(seeds.length / Math.ceil(seeds.length / NEWEST));
  const visits = Array.from({ length: Math.ceil(seeds.length / size) }, (_, i) => seeds.slice(i * size, (i + 1) * size));
  const out = [...mix.known, ...skipped];
  const found = inTurns(visits.map((visit) => picks(shop, visit, [], out, FAR).filter(({ row }) => mix.fits(row))));

  const ours: Pick[] = [];
  const titles = new Set(out.map((row) => shop.base(row)));
  const times = new Map<number, number>();
  /** least: what fits() must say. most: so many by one main singer */
  const take = (songs: Pick[], least: number, most = EACH) => {
    for (const pick of songs) {
      if (ours.length + own.length >= MIX_SONGS) return;
      const singer = shop.song(pick.row).singers[0] ?? -1;
      if (mix.fits(pick.row) < least || titles.has(shop.base(pick.row)) || (times.get(singer) ?? 0) >= most) continue;
      titles.add(shop.base(pick.row));
      times.set(singer, (times.get(singer) ?? 0) + 1);
      ours.push(pick);
    }
  };
  take(found, 2);
  take(found, 1);
  if (ours.length + own.length < MIX_SONGS) {
    // Too few: the best-known songs that fit.
    const popular = [...new Set(seeds.map((row) => shop.song(row).language))].flatMap((code) => shop.popular(code)).map((row) => ({ row, reason: POPULAR, because: -1 }) as const);
    for (const songs of [popular, found, popular]) take(songs, 1, songs === popular ? EACH : MIX_SONGS);
  }

  const songs = ours.map((pick): MixSong => ({ ...pick, own: false }));
  const all = songs.length + own.length;
  own.forEach((row, i) => songs.splice(Math.round((i * all) / own.length), 0, { row, reason: POPULAR, because: -1, own: true }));
  return apart(lib, songs);
}

/** Why a song is in a mix */
export const mixReason = (lib: Library, song: MixSong): string => (song.own ? "You liked this" : reasonText(lib, { ...song, src: "engine" }));
