// The colour of the wall on which a song stands. Songs from one film or album share a colour, and two different ones on the
// same page never do. A house keeps its colour when the visitor goes there.
import type { Song } from "./rank.ts";

/** So many colours are in style.css, as .c0 to .c5: one for each of the six songs on a page */
export const COLOURS = 6;

/** Songs from one film live in one house. */
const house = (id: number, film: number) => (film >= 0 ? `film ${film}` : `song ${id}`);

export class Paint {
  /** The last colour of every film, and of every song without one */
  private readonly last = new Map<string, number>();

  /** The colour that a song has, or would like to have, without changing any other. */
  of({ id, film }: Pick<Song, "id" | "film">): number {
    return this.last.get(house(id, film)) ?? (film >= 0 ? film : id) % COLOURS;
  }

  /** A colour for every song of a page. The first ones choose first. */
  page(songs: Pick<Song, "id" | "film">[]): number[] {
    const here = new Map<string, number>();
    const taken = new Set<number>();
    return songs.map((song) => {
      const name = house(song.id, song.film);
      let colour = here.get(name);
      if (colour === undefined) {
        colour = this.of(song);
        while (taken.has(colour) && taken.size < COLOURS) colour = (colour + 1) % COLOURS;
        taken.add(colour);
        here.set(name, colour);
        this.last.set(name, colour);
      }
      return colour;
    });
  }
}
