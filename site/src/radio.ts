// A radio: songs without end that stay near one song, a singer or a film. They are our picks (rank.ts), but weighed with the songs of
// the seed however long it plays. Plain functions: page.ts loads the lists that they need, and listening.ts plays what they choose.
import type { Asked } from "./address.ts";
import type { Library } from "./library.ts";
import { listOf } from "./lists.ts";
import { FILM, NEWEST, type Pick, picks, POPULAR, type Shop, SINGER } from "./rank.ts";

/** Where a radio begins, written as in an address: songs by Apple's number, films together with one of their songs */
export type Seed = Extract<Asked, { song: number } | { singer: string } | { film: string }>;

export interface Radio {
  /** The song, the singer or the film, as "Up next" calls it */
  name: string;
  /** The rows of the seed: the one song, or all songs by the singer or from the film, best known first */
  songs: number[];
  /** Place of the singer in the list of singers, -1 if the seed is something else */
  singer: number;
  /** Place of the film in the list of films, -1 if the seed is something else */
  film: number;
}

/** What has happened since the radio began. Rows, newest last */
export interface Course {
  /** The queue since then: songs that were heard, the one that plays, and those to come */
  songs: number[];
  liked: number[];
  /** Passed over soon after they had begun, or skipped on a card */
  skipped: number[];
  /** Must not come: heard or skipped before the radio began, or taken out of "Up next" */
  gone: number[];
}

/** A radio that is on */
export interface OnAir extends Radio, Omit<Course, "songs"> {
  /** Place of its first song in the queue */
  from: number;
  /** When it began, in milliseconds */
  since: number;
}

/** Near means: in the language of a seed song, and at most so many years from it */
const YEARS = 15;
/** So many songs of the ranking are looked at. Many, because only those that are near and have a video count */
const FAR = 200;
/** Chance decides among so many of the best. Otherwise a radio would be the same every time */
const DRAWN = 3;
/** Of so many songs in a row at most two are by one main singer, and at most two from one film */
const ROW = 5;
const MOST = 2;
/** The songs that lead on move so many times slower than the radio plays */
const SLOW = 5;
/** One song in so many comes from what the listener has liked: the first and the fourth of five */
const LIKED = 3;

/** null: we do not have this song, singer or film. */
export function radioOf(lib: Library, seed: Seed): Radio | null {
  const { places, shop } = lib;
  if ("song" in seed) {
    const row = shop.rowOf.get(seed.song);
    return row === undefined ? null : { name: shop.song(row).title, songs: [row], singer: -1, film: -1 };
  }
  const songs = listOf(lib, seed)?.rows;
  if (!songs) return null;
  if ("singer" in seed) return { name: seed.singer, songs, singer: places.singers.indexOf(seed.singer), film: -1 };
  return { name: seed.film, songs, singer: -1, film: songs[0] === undefined ? -1 : shop.song(songs[0]).film };
}

/** One of the first few, which are the best. */
export const drawn = <T>(best: readonly T[], random: () => number = Math.random): T | undefined => best[Math.floor(random() * Math.min(DRAWN, best.length))];

/** The seed songs that count now, newest first: those that the listener has heard here, because the reasons name them. */
function seedsNow({ songs }: Radio, course: Course): number[] {
  const own = new Set(songs);
  const heard = course.songs.filter((row) => own.has(row) && !course.skipped.includes(row));
  return (heard.length ? heard : songs.slice(0, 1)).slice(-3).reverse();
}
/** The newest likes, newest first */
const likesNow = (course: Course): number[] => course.liked.slice(-2).reverse();

/**
 * The songs with which the next picks are weighed, in the order that picks() wants: the one that counts most stands last. Their lists
 * of next songs must be there. The seed counts most, then what the listener has liked. Then come the songs that the radio began with,
 * because they are the nearest to the seed: with the newest ones it would wander off.
 */
export function weighed(radio: Radio, course: Course): number[] {
  const [seed, ...seeds] = seedsNow(radio, course);
  const [like, ...likes] = likesNow(course);
  const heard = course.songs.filter((row) => !course.skipped.includes(row));
  const first = Math.floor(heard.length / SLOW);
  const all = [seed, like, seeds[0], ...likes, seeds[1], ...heard.slice(first, first + 2)].filter((row) => row !== undefined);
  return [...new Set(all)].slice(0, NEWEST).reverse();
}

/** The next songs of the radio, `most` at most. plays: does this song have a video? */
export function nextSongs(shop: Shop, radio: Radio, course: Course, plays: (row: number) => boolean, most: number, random?: () => number): Pick[] {
  const own = new Set(radio.songs);
  const around = [...seedsNow(radio, course), ...likesNow(course)].map((row) => shop.song(row));
  const spoken = ({ row }: Pick) => around.some((s) => s.language === shop.song(row).language);
  const near = ({ row }: Pick) => around.some((s) => s.language === shop.song(row).language && (!s.year || Math.abs(s.year - shop.song(row).year) <= YEARS));

  const ranked = picks(shop, weighed(radio, course), course.skipped, [...course.songs, ...course.gone], FAR).filter(({ row }) => !own.has(row));
  /** The best-known songs of that language and time, for when the ranking has no more of them. Only as many as somebody asks for */
  function* known(): Generator<Pick> {
    for (const language of new Set(around.map((s) => s.language))) {
      for (const row of shop.popular(language)) {
        const pick: Pick = { row, reason: POPULAR, because: -1 };
        if (!own.has(row) && near(pick)) yield pick;
      }
    }
  }
  /** The other songs of the singer or the film. The reason names one that was heard here, and shares this singer with it */
  function* seeds(): Generator<Pick> {
    const heard = before.filter((row) => own.has(row));
    for (const row of radio.songs) {
      const { singers } = shop.song(row);
      const because = heard.find((r) => shop.song(r).singers.find((k) => singers.includes(k)) === radio.singer) ?? heard[0];
      if (because !== undefined) yield { row, reason: radio.film < 0 ? SINGER : FILM, because };
    }
  }
  const likes = likesNow(course);
  const liked = () => ranked.filter((pick) => likes.includes(pick.because) && near(pick));
  const others = [() => ranked.filter(near), known, () => ranked.filter(spoken), () => ranked];

  /** What stands before the next song */
  const before = [...course.songs];
  const titles = new Set([...before, ...course.skipped, ...course.gone].map((row) => shop.base(row)));
  /** Were there enough of these lately? A song that was skipped counts twice, so that its singer and its film have a rest. */
  const enough = (same: (row: number) => boolean) => before.slice(1 - ROW).filter(same).flatMap((row) => (course.skipped.includes(row) ? [row, row] : row)).length >= MOST;
  const fits = (row: number) => {
    const { film, singers: [singer = -1] } = shop.song(row);
    return plays(row) && !titles.has(shop.base(row))
      && (singer < 0 || singer === radio.singer || !enough((r) => shop.song(r).singers[0] === singer))
      && (film < 0 || film === radio.film || !enough((r) => shop.song(r).film === film));
  };
  const best = (songs: Iterable<Pick>): Pick[] => {
    const found: Pick[] = [];
    for (const pick of songs) if (fits(pick.row) && found.push(pick) === DRAWN) break;
    return found;
  };

  const out: Pick[] = [];
  while (out.length < most) {
    // The songs of the singer or the film take every second turn, as long as there are any.
    const turns = [...(own.has(before.at(-1) ?? -1) ? [] : [seeds]), ...(out.length % LIKED ? [] : [liked]), ...others, seeds];
    let next: Pick | undefined;
    for (const songs of turns) if ((next = drawn(best(songs()), random))) break;
    if (!next) break;
    out.push(next);
    before.push(next.row);
    titles.add(shop.base(next.row));
  }
  return out;
}
