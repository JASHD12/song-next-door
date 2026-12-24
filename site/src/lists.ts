// Songs that belong together: in one language, by one singer, from one film. Best known first, as in the library.
import { type Asked, filmList, type My, singerList } from "./address.ts";
import type { Library } from "./library.ts";

/** order: what the list says about its order, if it is not "best known first" */
export interface List { title: string; rows: number[]; order?: string }

const rowsWith = (lib: Library, fits: (row: number) => boolean) => lib.shop.songs.map((_, row) => row).filter(fits);
const by = (lib: Library, singer: number) => rowsWith(lib, (row) => lib.shop.song(row).singers.includes(singer));
const from = (lib: Library, film: number) => rowsWith(lib, (row) => lib.shop.song(row).film === film);

/** The list that an address asks for. null: there is none. */
export function listOf(lib: Library, asked: Exclude<Asked, { song: number } | { find: string } | { my: My } | { shared: true } | null>): List | null {
  let list: List;
  if ("language" in asked) {
    const [code] = Object.entries(lib.file.languages).find(([code, name]) => code && name === asked.language) ?? [""];
    list = { title: `${asked.language} songs`, rows: rowsWith(lib, (row) => code !== "" && lib.shop.song(row).language === code) };
  } else if ("singer" in asked) {
    list = { title: `Songs by ${asked.singer}`, rows: by(lib, lib.places.singers.indexOf(asked.singer)) };
  // <wdecades> stand-ins until the real ones come
  } else if ("best" in asked) {
    const { language, decade } = asked.best;
    const name = language && lib.file.languages[language];
    list = { title: `${name} songs of the ${decade}s`, rows: rowsWith(lib, (row) => { const s = lib.shop.song(row); return Boolean(name) && s.language === language && s.year >= decade && s.year < decade + 10; }) };
  } else if ("chart" in asked) {
    list = { title: "Lately on Apple's India chart", rows: rowsWith(lib, (row) => row >= lib.shop.shipped), order: "newest first" };
  // </wdecades>
  } else {
    const row = lib.shop.rowOf.get(asked.of);
    const film = row === undefined ? -1 : lib.shop.song(row).film;
    list = { title: `Songs from ${asked.film}`, rows: film >= 0 && lib.places.films[film] === asked.film ? from(lib, film) : [] };
  }
  return list.rows.length ? list : null;
}

/** Where the names under the title of a song lead: to more songs from its film and by its singers. "" where there are no others. */
export interface More { film: string; singers: string[] }

export function moreOf(lib: Library, row: number): More {
  const { songs } = lib.shop;
  const song = lib.shop.song(row);
  const { films, singers } = lib.places;
  return {
    film: song.film >= 0 && songs.some((s) => s !== song && s.film === song.film) ? filmList(films[song.film] ?? "", song.id) : "",
    singers: song.singers.map((k) => (songs.some((s) => s !== song && s.singers.includes(k)) ? singerList(singers[k] ?? "") : "")),
  };
}
