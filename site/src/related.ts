// "Singers next door": the singers, or films, whose songs come next most often after the songs of one singer or film.
// Plain functions that nothing has to be loaded for. Without the lists of next songs, the clues of the songs themselves count.
// The website and the phone app draw it.
import { fold } from "./fold.ts";
import type { Library } from "./library.ts";
import { FANS, fromClues, type Next, PLAYED, type Song } from "./rank.ts";

/** A singer or a film, named the way the addresses of address.ts name them */
export type Whose = { singer: string } | { film: string; of: number };

export interface Neighbour {
  name: string;
  /** Apple number of its best known song: a film is named together with one of its songs, because different films may share a name */
  of: number;
  /** How many songs we have */
  songs: number;
  /** Why it is here, as something that is true of the two: "Together in Raabta". "" if only many small signs speak for it */
  because: string;
}

/** So many songs speak for a singer or a film. Each may need a file of next songs, of about 25 KB */
const SEEDS = 8;
/** So many neighbours at the most */
const MOST = 8;
/** Somebody who comes up everywhere needs more for a place. This much is added to how often, so that one song of somebody unknown is no reason */
const LEVEL = 0.002;
/** A second singer of a song counts half as much as its main singer */
const SECOND = 0.5;
/** So many singers still sing together. More are a mashup, or a whole choir */
const DUET = 3;

/** The place in lib.places.singers or lib.places.films. -1: there is none */
function placeOf(lib: Library, what: Whose): number {
  if ("singer" in what) return lib.places.singers.indexOf(what.singer);
  const row = lib.shop.rowOf.get(what.of);
  const film = row === undefined ? -1 : lib.shop.song(row).film;
  return film >= 0 && lib.places.films[film] === what.film ? film : -1;
}

/** The places that a song names, the main one first */
const placesIn = (what: Whose, song: Song): number[] => ("singer" in what ? song.singers : song.film < 0 ? [] : [song.film]);

/** Of every singer, or film: the rows of all songs, best known first, and how often they come up in general, as a share of all. The better known a song, the more it counts, as in fromClues() */
interface All { songs: number; rows: Map<number, number[]>; often: Map<number, number> }
const kept = new WeakMap<Library, { singer?: All; film?: All }>();

function allOf(lib: Library, what: Whose): All {
  const { songs, shipped } = lib.shop;
  const both = kept.get(lib) ?? {};
  kept.set(lib, both);
  const kind = "singer" in what ? "singer" : "film";
  const old = both[kind];
  if (old?.songs === songs.length) return old; // songs of the chart come later
  const all: All = (both[kind] = { songs: songs.length, rows: new Map(), often: new Map() });
  let sum = 0;
  for (let row = 0; row < shipped; row++) sum += 1 / (row + 20);
  songs.forEach((song, row) => {
    const places = placesIn(what, song);
    for (const place of places) {
      const rows = all.rows.get(place);
      if (rows) rows.push(row);
      else all.rows.set(place, [row]);
    }
    if (row < shipped) count(all.often, places, 1 / (row + 20) / sum);
  });
  return all;
}

const rowsOf = (lib: Library, what: Whose): number[] => allOf(lib, what).rows.get(placeOf(lib, what)) ?? [];

/** The songs that speak for it: load what stands next to these, then ask related(). None: we do not have it */
export const seedsOf = (lib: Library, what: Whose): number[] => rowsOf(lib, what).slice(0, SEEDS);

function count(points: Map<number, number>, places: number[], share: number): void {
  places.forEach((place, i) => points.set(place, (points.get(place) ?? 0) + (i ? SECOND : 1) * share));
}

/**
 * Up to eight singers, or for a film films, that belong to this one, the closest first. Never the same one in another spelling.
 * Composers come only for a composer: they stand in the credits of so many songs. And what may be an album comes only for an album.
 */
export function related(lib: Library, what: Whose): Neighbour[] {
  const { shop, places, file } = lib;
  const own = placeOf(lib, what);
  const seeds = seedsOf(lib, what);
  if (!seeds.length) return [];
  const { rows, often } = allOf(lib, what);
  const isFilm = (place: number) => file.films[place]?.[1] === 1;
  const composers = new Set(file.music);
  const fits = "singer" in what ? (place: number) => composers.has(own) || !composers.has(place) : (place: number) => !isFilm(own) || isFilm(place);
  const nextTo: NextTo = new Map(seeds.map((row) => [row, shop.next.get(row) ?? fromClues(shop, shop.song(row))]));

  const points = new Map<number, number>();
  for (const next of nextTo.values()) {
    const all = next.reduce((sum, [, score]) => sum + score, 0);
    for (const [row, score] of next) count(points, placesIn(what, shop.song(row)).filter(fits), score / all);
  }
  const best = [...points]
    .map(([place, sum]) => ({ place, worth: sum / Math.sqrt((often.get(place) ?? 0) + LEVEL) }))
    .sort((a, b) => b.worth - a.worth || a.place - b.place);

  const names = "singer" in what ? places.singers : places.films;
  const taken = new Set([fold(names[own] ?? "")]);
  const out: Neighbour[] = [];
  for (const { place } of best) {
    if (out.length === MOST) break;
    const name = names[place] ?? "";
    // "Sholay / Amar Akbar Anthony" is an album with the songs of two films
    if (!fold(name) || name.split(" / ").some((part) => taken.has(fold(part)))) continue;
    taken.add(fold(name));
    const theirs = rows.get(place) ?? [];
    const because = "singer" in what ? whySinger(lib, own, place, rows.get(own) ?? [], theirs, nextTo) : whyFilm(lib, place, rows.get(own) ?? [], theirs, nextTo);
    out.push({ name, of: shop.song(theirs[0] ?? 0).id, songs: theirs.length, because });
  }
  return out;
}

/** Row of a song that speaks -> its next songs */
type NextTo = Map<number, Next[]>;

/** The best known song that both sing, then a film that both sing in, then what people play together */
function whySinger(lib: Library, own: number, other: number, ours: number[], theirs: number[], nextTo: NextTo): string {
  const { shop, places, file } = lib;
  const both = theirs.filter((row) => shop.song(row).singers.includes(own));
  // Rather a duet than a mashup with ten names in its credits
  const together = both.find((row) => shop.song(row).singers.filter((place) => !file.music.includes(place)).length <= DUET) ?? both[0];
  if (together !== undefined) return `Together in ${shop.song(together).title}`;
  const films = new Set(theirs.map((row) => shop.song(row).film));
  const film = ours.map((row) => shop.song(row).film).find((place) => file.films[place]?.[1] === 1 && films.has(place));
  if (film !== undefined) return `Both in ${places.films[film] ?? ""}`;
  const played = playedWith(lib, (song) => song.singers.includes(other), nextTo);
  if (played) return played;
  const fans = [...nextTo].some(([from, next]) => shop.song(from).singers[0] === own && next.some(([row, , reason]) => reason === FANS && shop.song(row).singers[0] === other));
  return fans ? `Fans of ${places.singers[own] ?? ""} also play ${places.singers[other] ?? ""}` : "";
}

/** What people play together, then a singer whom both have */
function whyFilm(lib: Library, other: number, ours: number[], theirs: number[], nextTo: NextTo): string {
  const { shop, places, file } = lib;
  const played = playedWith(lib, (song) => song.film === other, nextTo);
  if (played) return played;
  const heard = new Set(theirs.flatMap((row) => shop.song(row).singers));
  const singer = ours.flatMap((row) => shop.song(row).singers).find((place) => heard.has(place) && !file.music.includes(place));
  return singer === undefined ? "" : `Also with ${places.singers[singer] ?? ""}`;
}

/** Only where the data behind the picks says so: see reasonText() in words.ts */
function playedWith(lib: Library, fits: (song: Song) => boolean, nextTo: NextTo): string {
  let best = { from: -1, score: 0 };
  for (const [from, next] of nextTo) for (const [row, score, reason] of next) if (reason === PLAYED && score > best.score && fits(lib.shop.song(row))) best = { from, score };
  return best.from < 0 ? "" : `Often played with ${lib.shop.song(best.from).title}`;
}
