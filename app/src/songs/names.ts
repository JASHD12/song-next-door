// Films and singers for the search page: section 7.1 of HANDOVER-APP.md. "Arijit Singh" is found by "arij" and by "singh".
import { fold, type Library } from "../shared.ts";

/** place: in the song list. count: how many songs. first: row of the best known of them */
interface Name { name: string; whole: string; place: number; count: number; first: number }

/** So many films, and so many singers */
const MOST = 3;

/** The names of one kind: films and albums, or singers */
class Shelf {
  private readonly at = new Map<number, Name>();
  /** First folded letter -> every start of a name with it, from every word on */
  private readonly starts = new Map<string, [start: string, of: Name][]>();

  add(place: number, name: string, row: number): void {
    const known = this.at.get(place);
    if (known) {
      known.count++;
      return;
    }
    const words = name.split(/\s+/);
    const keys = words.map((_, i) => fold(i ? words.slice(i).join(" ") : name));
    const made: Name = { name, whole: keys[0] ?? "", place, count: 1, first: row };
    this.at.set(place, made);
    for (const start of new Set(keys)) {
      const letter = start.charAt(0);
      const same = this.starts.get(letter);
      if (same) same.push([start, made]);
      else if (letter) this.starts.set(letter, [[start, made]]);
    }
  }

  /** Most songs first, then the better known. Whoever types a whole name finds it, or the film "Don" would be lost among all that begins like it */
  find(typed: string, fits: (name: Name) => boolean): Name[] {
    const found = new Set<Name>();
    for (const [start, name] of this.starts.get(typed.charAt(0)) ?? []) if (start.startsWith(typed)) found.add(name);
    const all = [...found].sort((a, b) => b.count - a.count || a.first - b.first);
    const out: Name[] = [];
    for (const name of all) {
      if (out.length === MOST) break;
      if (fits(name)) out.push(name);
    }
    const whole = all.find((name) => name.whole === typed && fits(name));
    if (whole && !out.includes(whole)) out[MOST - 1] = whole;
    return out;
  }
}

export class Names {
  private readonly films = new Shelf();
  private readonly singers = new Shelf();

  constructor(private readonly lib: Library) {}

  /** Each row once, the best known first. Chart songs come later */
  add(row: number): void {
    const { shop, places } = this.lib;
    const song = shop.song(row);
    const film = places.films[song.film];
    if (film) this.films.add(song.film, film, row);
    for (const singer of song.singers) this.singers.add(singer, places.singers[singer] ?? "", row);
  }

  find(text: string): { films: { name: string; of: number }[]; singers: string[] } {
    const typed = fold(text);
    const { shop, file } = this.lib;
    // A single is named after its only song, which is among the five songs already. A film of that name has a list of its own, even with one song.
    const more = ({ place, count, whole, first }: Name) => count > 1 || file.films[place]?.[1] === 1 || shop.base(first) !== whole;
    return {
      films: this.films.find(typed, more).map(({ name, first }) => ({ name, of: shop.song(first).id })),
      singers: this.singers.find(typed, () => true).map(({ name }) => name),
    };
  }
}
