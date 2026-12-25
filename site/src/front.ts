// What the start page shows below its first rows: songs with their covers, one real example, singers, films and international songs.
// Everything is chosen from songs.json alone, by how well known it is, so that the build and the browser choose the same.
import type { Library } from "./library.ts";
import { baseTitle, WORLD } from "./rank.ts";
import { EXAMPLES } from "./settings.ts";
import { buttonLanguages } from "./words.ts";

export interface Voice { name: string; colour: number }

/** Rows of songs. films: the best-known song of each film */
export interface Front { starters: number[]; world: number[]; films: number[]; singers: Voice[]; charts: number[] }

const SONGS = 12;
const SINGERS = 14;
const FILMS = 12;
/** So that one language with many songs does not fill the shelf of films */
const FILMS_EACH = 3;
/** One of the largest languages stands in for Apple's chart where nobody knows it: its songs of this decade */
const NOW = 2020;

const known = new WeakMap<Library, Front>();

/** One from each list in turn, until there are enough */
function inTurn<T>(lists: T[][], most: number): T[] {
  const all: T[] = [];
  for (let i = 0; all.length < most && lists.some((list) => i < list.length); i++) for (const list of lists) {
    const one = list[i];
    if (one !== undefined && !all.includes(one)) all.push(one);
  }
  return all.slice(0, most);
}

export function frontOf(lib: Library): Front {
  const before = known.get(lib);
  if (before) return before;
  const { shop } = lib;
  const languages = buttonLanguages(lib).map(([code]) => code);
  const indian = languages.filter((code) => code !== WORLD);
  const plain = (row: number) => {
    const { id, title, explicit } = shop.song(row);
    return !explicit && id > 1_000_000 && !/[([]| - /.test(title); // a number below is one of our own: Apple has no cover for it
  };

  // The best-known songs of each language, no singer twice
  const taken = new Set(EXAMPLES.flatMap((id) => shop.rowOf.get(id) ?? []));
  const voices = new Set<number>();
  const titles = new Set<string>();
  const some = (rows: number[], most: number) => rows.filter((row) => {
    const { singers: [singer], title } = shop.song(row);
    if (most <= 0 || taken.has(row) || !plain(row) || singer === undefined || voices.has(singer) || titles.has(baseTitle(title))) return false;
    most--;
    voices.add(singer);
    titles.add(baseTitle(title));
    return true;
  });
  const starters = inTurn(indian.map((code) => some(shop.popular(code).slice(0, 60), 2)), SONGS);
  const world = some(shop.popular(WORLD).slice(0, 80), SONGS);
  const charts = some(shop.popular(languages[0] ?? "").filter((row) => shop.song(row).year >= NOW).slice(0, 80), SONGS);

  // Well-known songs count more than many songs. The same measure as in rank.ts: 1 / (place + 20)
  const weights = new Map<string, Map<number, number>>();
  const count = new Map<number, number>();
  const films = new Map<number, { row: number; weight: number; language: string }>();
  for (let row = 0; row < shop.shipped; row++) {
    const { language, singers, film } = shop.song(row);
    for (const singer of singers) count.set(singer, (count.get(singer) ?? 0) + 1);
    const [singer] = singers;
    if (singer !== undefined && language !== WORLD) {
      const list = weights.get(language) ?? new Map<number, number>();
      list.set(singer, (list.get(singer) ?? 0) + 1 / (row + 20));
      weights.set(language, list);
    }
    if (lib.file.films[film]?.[1] === 1) {
      const one = films.get(film) ?? { row, weight: 0, language };
      one.weight += 1 / (row + 20);
      films.set(film, one);
    }
  }
  const singers = inTurn(indian.map((code) => [...weights.get(code) ?? []].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([singer]) => singer).filter((singer) => (count.get(singer) ?? 0) >= 5)), SINGERS);
  const each = new Map<string, number>();
  const best = [...films.values()].sort((a, b) => b.weight - a.weight).filter(({ language }) => {
    each.set(language, (each.get(language) ?? 0) + 1);
    return (each.get(language) ?? 0) <= FILMS_EACH;
  }).slice(0, FILMS).map(({ row }) => row);

  const front: Front = { starters, world, charts, films: best, singers: singers.map((singer, i) => ({ name: lib.places.singers[singer] ?? "", colour: i % 6 })) };
  known.set(lib, front);
  return front;
}
