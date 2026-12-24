// Which wall a song stands on. One Paint for the whole run of the app, so that a song keeps its colour from page to page.
import type { Kept, Key } from "../contracts.ts";
import { COLOURS, type Library, Paint } from "../shared.ts";

let paint = new Paint();
/** The list that `paint` and `houses` belong to: another one numbers its films in another way */
let painted: Library | null = null;
/** A number for Paint for every film, and for every song without one. What is left of it after dividing by six is the colour it begins with */
const houses = new Map<string, number>();
/** The colour of every song that was on screen. It outlives a change of the list */
const given = new Map<Key, number>();

/**
 * The walls of songs that stand together on a page, the song on screen first, or of a single one in a list. A number is a row.
 * Songs of one film share a colour, and two others on a page never do. A page keeps the answer (useMemo) as long as it shows the same songs.
 */
export function wallsOf(songs: (number | Key | Kept)[], lib: Library | null): number[] {
  if (lib !== painted) {
    [paint, painted] = [new Paint(), lib];
    houses.clear();
  }
  const page = songs.map((song) => {
    const key: Key = typeof song === "number" ? `a:${lib?.shop.song(song).id ?? song}` : typeof song === "string" ? song : song.key;
    const id = Number(key.slice(2));
    const row = lib?.shop.rowOf.get(id);
    const film = row === undefined ? -1 : (lib?.shop.song(row).film ?? -1);
    // Until the songs are open, and for a song that has left our list, the name of its film has to do
    const name = film < 0 && typeof song === "object" ? song.film : "";
    return { key, house: film >= 0 ? `film ${film}` : name ? `name ${name}` : key, like: film >= 0 ? film : id };
  });
  const walls = paint.page(page.filter(({ key }) => key.startsWith("a:")).map(({ key, house, like }) => {
    let film = houses.get(house);
    if (film === undefined) houses.set(house, (film = houses.size * COLOURS + (given.get(key) ?? like % COLOURS)));
    return { id: 0, film };
  }));
  return page.map(({ key }) => {
    if (key.startsWith("o:")) return [...key.slice(2)].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % COLOURS;
    const wall = walls.shift() ?? 0;
    given.set(key, wall);
    return wall;
  });
}
