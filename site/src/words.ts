// What the page says about a song, and why it is on a card.
import type { Library } from "./library.ts";
import { type Card, FANS, FILM, PLAYED, POPULAR, SINGER } from "./rank.ts";

export interface Facts {
  title: string;
  /** Name of the film or album, "" if there is none */
  film: string;
  /** "Film" only when that is sure */
  filmKind: "Film" | "Album";
  /** Main singer first */
  singers: string[];
  /** "" if unknown */
  year: string;
  /** "" for songs whose language we do not know: the page never says "Other" */
  language: string;
  explicit: boolean;
}

export function factsOf(lib: Library, row: number): Facts {
  const song = lib.shop.song(row);
  return {
    title: song.title,
    film: lib.places.films[song.film] ?? "",
    filmKind: lib.file.films[song.film]?.[1] === 1 ? "Film" : "Album",
    singers: song.singers.map((k) => lib.places.singers[k] ?? "").filter(Boolean),
    year: song.year ? String(song.year) : "",
    language: languageName(lib, song.language),
    explicit: song.explicit,
  };
}

export const languageName = (lib: Library, code: string): string => (code ? (lib.file.languages[code] ?? "") : "");

/** What stands under a title in every list: film or album, main singer, year. In two parts, so that a line breaks between them. */
export function shortFacts(f: Facts): string[] {
  const who = [f.singers[0], f.year].filter(Boolean).join(" · ");
  return f.film && who ? [`${f.film} ·`, who] : [f.film || who];
}

/** Languages with enough songs for a button of their own. songs.json has them in order: most songs first. */
export const buttonLanguages = (lib: Library, least = 20): [code: string, name: string][] =>
  Object.entries(lib.file.languages).filter(([code]) => {
    const rows = lib.shop.popular(code); // of all languages, if this one has no song
    return code && rows.length >= least && rows.every((row) => lib.shop.song(row).language === code);
  });

/** Why a song is on a card: exactly the reason that the ranking gave, in the words of section 7.4 of HANDOVER.md. */
export function reasonText(lib: Library, card: Card): string {
  const here = lib.shop.song(card.row);
  const because = card.because < 0 ? null : lib.shop.song(card.because);
  const singer = (k: number | undefined) => (k === undefined ? "" : (lib.places.singers[k] ?? ""));
  const shared = singer(because?.singers.find((k) => here.singers.includes(k)));
  if (card.src === "new") return "Lately on Apple's India chart" + (card.reason === SINGER && shared ? `, also by ${shared}` : "");
  if (because) {
    if (card.reason === PLAYED) return `Often played with ${because.title}`;
    const { film, filmKind } = factsOf(lib, card.row);
    if (card.reason === FILM && film) return `Same ${filmKind.toLowerCase()}: ${film}`;
    if (card.reason === SINGER && shared) return `Also by ${shared}`;
    const [theirs, mine] = [singer(because.singers[0]), singer(here.singers[0])];
    if (card.reason === FANS && theirs && mine) return `Fans of ${theirs} also play ${mine}`;
  }
  const language = languageName(lib, here.language);
  if (card.reason === POPULAR) return language ? `Popular in ${language}` : "Popular";
  return "You might like this";
}

/**
 * What to say when search finds nothing. "" while there is too little to go by: "aa" is one letter for the search, which
 * makes one letter of a double one, and somebody typing "aashiqui" should not read on the way that we do not have it.
 */
export function nothingFound(text: string, folded: string): string {
  const letters = text.match(/[\p{L}\p{N}]/gu) ?? [];
  const strange = !folded || letters.some((c) => !/[\p{Script=Latin}\p{Script=Devanagari}\p{N}]/u.test(c));
  if (letters.length < 2 || (folded.length < 2 && !strange)) return "";
  return "We don't have this song yet. Try the film or singer." + (strange ? " Search works with English and Hindi letters." : "");
}
