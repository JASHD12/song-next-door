// "Mix songs": 30 songs that fit two to five songs at once. The weakest fit counts, not the sum, so that no start song is forgotten.
// Nothing here knows the page. The lists of next songs must be there for asks(), and those of helpers() make it better.
import type { Library } from "./library.ts";
import { FILM, type Pick, POPULAR, PLAYED, FANS, GUESS, type Shop, SINGER, WORLD } from "./rank.ts";

export const LEAST_SONGS = 2, MOST_SONGS = 5;
/** So many songs in a mix */
export const BLEND = 30;
/** So many lists of next songs are asked for in all. Each may be in a pack of its own, of about 25 KB */
const LISTS = 10;
/** Of ten songs that follow each other, so many come from the start songs in turns. The rest are the best of all, whoever brings them */
const BLOCK = 10, TURNS = 9;
/** So many songs by one main singer or from one film: at first, and if there are too few */
const EACH = [2, 4, BLEND];
/** So many while a start song looks for songs in its own language: one that only has songs in another one would tip the mix over */
const HOME = 6;
/** So many songs of a language are called popular, as in mixes.ts */
const KNOWN = 500;

/** How well a song fits a start song, from 0 to 1. What people played counts most; what only stands in songs.json counts less */
const SAME_FILM = 0.2, SAME_SINGER = 0.15, SAME_LANGUAGE = 0.05, SAME_TIME = 0.03;
/** Songs whose years are closer than this are of one time */
const YEARS = 8;
/** A song next to a neighbour of the start song fits it too, but less than one next to the song itself */
const FURTHER = 0.4;

const REAL = new Set<number>([PLAYED, FILM, SINGER, FANS]);

/** The best neighbours of each start song. Their lists show which songs are near to it at second hand. */
export function helpers({ next, shipped }: Shop, from: number[]): number[] {
  const each = Math.max(0, Math.floor(LISTS / from.length) - 1);
  return [...new Set(from.flatMap((row) => (next.get(row) ?? []).filter(([other, , reason]) => reason === PLAYED && other < shipped && !from.includes(other)).slice(0, each).map(([other]) => other)))];
}

interface Fit extends Pick { weakest: number; sum: number; /** For each start song: why this one follows it, and how well. null: for no reason that we could name */ ties: ({ reason: Pick["reason"]; fit: number } | null)[] }

/** All songs with a reason to follow one of the start songs, best fit first. */
function fits({ shop }: Library, from: number[]): Fit[] {
  const seeds = from.map((row) => shop.song(row));
  const titles = new Set(from.map((row) => shop.base(row)));
  /** The points of a list as parts of its best ones, so that a song which everybody plays does not count more than a rare one */
  const parts = (row: number) => {
    const list = shop.next.get(row) ?? [];
    const top = list[0]?.[1] || 1;
    return list.map(([other, points, reason]) => ({ other, reason, part: Math.sqrt(points / top) }));
  };
  const direct = from.map((row) => new Map(parts(row).filter(({ reason }) => REAL.has(reason)).map(({ other, reason, part }) => [other, { reason, fit: 0.2 + 0.8 * part }])));
  const further = direct.map((near) => {
    const all = new Map<number, number>();
    for (const [row, { fit }] of near) if (shop.next.has(row) && !from.includes(row)) for (const { other, reason, part } of parts(row)) if (reason === PLAYED) all.set(other, Math.max(all.get(other) ?? 0, FURTHER * fit * part));
    return all;
  });
  const found: Fit[] = [];
  shop.songs.forEach((song, row) => {
    const ties: Fit["ties"] = seeds.map((seed, i) => {
      const near = direct[i]?.get(row);
      if (near) return near;
      if (song.language === WORLD && seed.language !== WORLD) return null; // no foreign song follows an Indian one
      if (seed.film >= 0 && seed.film === song.film) return { reason: FILM, fit: SAME_FILM };
      return song.singers.some((k) => seed.singers.includes(k)) ? { reason: SINGER, fit: SAME_SINGER } : null;
    });
    if (!ties.some(Boolean) || from.includes(row) || titles.has(shop.base(row))) return;
    const all = seeds.map((seed, i) => Math.max(ties[i]?.fit ?? 0, further[i]?.get(row) ?? 0)
      + (seed.language === song.language ? SAME_LANGUAGE : 0) + (seed.year && song.year && Math.abs(seed.year - song.year) < YEARS ? SAME_TIME : 0));
    found.push({ row, reason: GUESS, because: -1, ties, weakest: Math.min(...all), sum: all.reduce((a, b) => a + b) });
  });
  return found.sort((a, b) => b.weakest - a.weakest || b.sum - a.sum || a.row - b.row);
}

/**
 * The songs of the mix of these start songs, each with the start song that brings it. Fewer than BLEND only if there are no more.
 * If the start songs have different languages, each brings songs in its own. People who play Hindi songs beside a Tamil one are many, so by
 * the fit alone "Kabira" and "Munbe Vaa" gave 29 Hindi songs and one Tamil one.
 */
export function blend(lib: Library, from: number[]): Pick[] {
  const { shop } = lib;
  const all = fits(lib, from);
  const out: Pick[] = [];
  const titles = new Set(from.map((row) => shop.base(row)));
  const films = new Map<number, number>();
  const singers = new Map<number, number>();
  const spoken = from.map((row) => shop.song(row).language);
  /** Their languages, if there are several, and how many songs of the mix each has for one start song. A song without a language belongs nowhere */
  const homes = new Set(spoken.filter(Boolean)).size > 1 ? [...new Set(spoken.filter(Boolean))] : [];
  const share = (code: string) => out.filter(({ row }) => shop.song(row).language === code).length / spoken.filter((other) => other === code).length;
  let each = 0;
  const may = (row: number, most = each) => {
    const { film, singers: [singer = -1] } = shop.song(row);
    return !titles.has(shop.base(row)) && (film < 0 || (films.get(film) ?? 0) < most) && (singer < 0 || (singers.get(singer) ?? 0) < most);
  };
  const add = (pick: Pick) => {
    const { film, singers: [singer = -1] } = shop.song(pick.row);
    titles.add(shop.base(pick.row));
    films.set(film, (films.get(film) ?? 0) + 1);
    singers.set(singer, (singers.get(singer) ?? 0) + 1);
    out.push(pick);
  };
  const known = new Map([...new Set(spoken)].map((code) => [code, shop.popular(code)]));
  /** The best-known song of a language that may still come */
  const popular = (code: string, most?: number): Pick | null => {
    const row = known.get(code)?.slice(0, KNOWN).find((row) => may(row, most));
    return row === undefined ? null : { row, reason: POPULAR, because: -1 };
  };
  for (each of EACH) {
    for (let more = true; more && out.length < BLEND;) {
      more = false;
      // First what each start song brings, then the best of all. They stand in the order of their fit again. Of several languages: in turns.
      const block: { pick: Pick; at: number }[] = [];
      const begin = out.length;
      const room = Math.min(BLOCK, BLEND - begin);
      const put = (pick: Pick, at: number): boolean => {
        add(pick);
        block.push({ pick, at });
        return (more = true);
      };
      const take = (i: number | null): boolean => {
        /** The language in which this song has to be: that of the start song, or the one that has too few so far. "": any */
        const home = !homes.length ? "" : i === null ? homes.reduce((least, code) => (share(code) < share(least) ? code : least)) : spoken[i]!;
        const find = (code: string, most?: number) => all.findIndex(({ row, ties }) => (i === null || ties[i]) && (!code || shop.song(row).language === code) && may(row, most));
        let at = find(home);
        if (at < 0 && home) {
          at = find(home, HOME);
          const pick = at < 0 && popular(home, HOME);
          if (pick) return put(pick, all.length);
          if (at < 0) at = find("");
        }
        const fit = all[at];
        if (!fit) return false;
        const by = i ?? fit.ties.reduce((best, tie, k) => ((tie?.fit ?? 0) > (fit.ties[best]?.fit ?? 0) ? k : best), 0);
        return put({ row: fit.row, reason: fit.ties[by]!.reason, because: from[by]! }, at);
      };
      for (let turn = 0; turn < Math.max(2, Math.floor(TURNS / from.length)); turn++) from.forEach((_, i) => { if (block.length < room) take(i); });
      while (block.length < room && take(null));
      out.splice(begin, block.length, ...(homes.length ? block : block.sort((a, b) => a.at - b.at)).map(({ pick }) => pick));
    }
  }
  each = BLEND;
  for (let more = true; more && out.length < BLEND;) {
    more = false;
    for (const code of known.keys()) {
      const pick = out.length < BLEND && popular(code);
      if (pick) more = (add(pick), true);
    }
  }
  return out;
}

/** What a mix is made up of: how many songs in which language, most first. "" for those of which we do not know it */
export function madeOf({ shop }: Library, songs: Pick[]): [code: string, songs: number][] {
  const all = new Map<string, number>();
  for (const { row } of songs) all.set(shop.song(row).language, (all.get(shop.song(row).language) ?? 0) + 1);
  return [...all].sort((a, b) => b[1] - a[1]);
}
