// Turns songs of Apple's chart into rows. The same rules as engine/nextsong/incoming.py; check/next.json keeps both equal.
import { fold } from "./fold.ts";
import { baseTitle, type Shop, type Song, WORLD } from "./rank.ts";
import type { ChartSong } from "./types.ts";

// Apple's genre names -> our language codes. Any other genre means "" (Other). "Indian Pop" holds many languages.
const GENRES: Record<string, string> = {
  "Bollywood": "hi", "Tamil": "ta", "Telugu": "te", "Malayalam": "ml", "Kannada": "kn", "Bengali": "bn", "Marathi": "mr",
  "Punjabi": "pa", "Punjabi Pop": "pa", "Gujarati": "gu", "Urdu": "ur", "Haryanvi": "hr", "Bhojpuri": "bh", "Odia": "or",
  "Assamese": "as", "Rajasthani": "ra", "Indian Classical": "cl", "Carnatic Classical": "cl", "Hindustani Classical": "cl",
};
const TITLE = / *[([](?:from|feat\.|with) [^)\]]*[)\]]/gi;
const FROM = /[([]from ["“]([^"”]+)["”]/i;
const ALBUM = / *[([](?:original|music from|from) [^)\]]*[)\]].*$| - (?:single|ep)$/gi;

/** Names already on the site, by their folded form. New names are added at the end of the lists. */
export class Places {
  private readonly filmAt = new Map<string, number>();
  private readonly singerAt = new Map<string, number>();
  private readonly music: Set<number>;

  /** music: places of composers, who are named after the singers. */
  constructor(readonly films: string[], readonly singers: string[], music: number[]) {
    this.music = new Set(music);
    for (const [names, at] of [[films, this.filmAt], [singers, this.singerAt]] as const) {
      names.forEach((name, i) => { const key = fold(name); if (!at.has(key)) at.set(key, i); });
    }
  }

  private place(name: string, names: string[], at: Map<string, number>): number {
    const key = fold(name);
    let i = at.get(key);
    if (i === undefined) {
      i = names.push(name) - 1;
      at.set(key, i);
    }
    return i;
  }

  read(song: ChartSong): Song {
    const title = song.title.replace(TITLE, "").trim() || song.title;
    const named = FROM.exec(song.title) ?? FROM.exec(song.album);
    const film = (named?.[1] ?? song.album.replace(ALBUM, "")).trim();
    // A single is named after its song and says nothing about a film.
    const place = !fold(film) || fold(film) === fold(title) ? -1 : this.place(film, this.films, this.filmAt);
    const found = [...new Set(song.credit.split(/, | & /).filter((n) => fold(n)).map((n) => this.place(n, this.singers, this.singerAt)))];
    const singers = [...found.filter((p) => !this.music.has(p)), ...found.filter((p) => this.music.has(p))];
    return { id: song.id, title, film: place, singers, year: song.year, language: GENRES[song.genre] ?? "", explicit: song.explicit };
  }
}

/**
 * Adds the chart songs that the site does not have yet, in the order of the chart. The same song can have several Apple
 * numbers, so a song with the same title and a shared singer is not new either. A number that one of our songs had by mistake
 * belongs to another song, but links to it mean ours. So that other song stays out.
 *
 * Apple files a foreign song under "Pop" or "Dance", but many Indian ones too. It is only foreign for us if we know one of its
 * singers from foreign songs and none from Indian ones.
 */
export function addAll(shop: Shop, places: Places, rows: ChartSong[]): number[] {
  const titled = new Map<string, number[]>();
  shop.songs.forEach((_, row) => {
    const same = titled.get(shop.base(row));
    if (same) same.push(row);
    else titled.set(shop.base(row), [row]);
  });
  const [foreign, ours] = [new Set<number>(), new Set<number>()];
  for (const { language, singers } of shop.songs) for (const singer of singers) (language === WORLD ? foreign : ours).add(singer);
  const out: number[] = [];
  for (const chart of rows) {
    if (shop.rowOf.has(chart.id)) continue;
    const song = places.read(chart);
    const same = titled.get(baseTitle(song.title)) ?? [];
    if (same.some((row) => shop.song(row).singers.some((s) => song.singers.includes(s)))) continue;
    const world = !song.language && song.singers.some((s) => foreign.has(s)) && !song.singers.some((s) => ours.has(s));
    const row = shop.addNew(world ? { ...song, language: WORLD } : song);
    out.push(row);
    titled.set(shop.base(row), [...same, row]);
  }
  return out;
}
