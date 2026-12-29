// What the page says about a song, and why it is on a card.
import type { Library } from "./library.ts";
import { type Card, FANS, FILM, PLAYED, POPULAR, SINGER, type Song, WORLD } from "./rank.ts";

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

/**
 * The singers in the order in which a line names them: the main one, and beside it the one whom the reason names, if that is another one.
 * Otherwise nobody could see why "Also by Alka Yagnik" stands at a song that shows only Sonu Nigam.
 */
export function heardIn({ singers }: Facts, reason: string): string[] {
  const [main, ...others] = singers;
  const other = others.find((name) => /[Bb]y (.+?)(, like .+)?$/.exec(reason)?.[1] === name);
  return main && other ? [`${main}, ${other}`] : singers;
}

/** What stands under a title in every list: film or album, main singer, year. An album that is only named after its song says nothing new. */
export function shortFacts(f: Facts): string[] {
  const film = f.filmKind === "Film" || f.film !== f.title ? f.film : "";
  return [film, f.singers[0] ?? "", f.year].filter(Boolean);
}

/**
 * The same under the title of a next song. here: the song on screen. A shared film is named as such, because both have the
 * same colour, unless the reason says it already. The language is only named when it is another one.
 */
export function nextFacts(f: Facts, here: Facts | undefined, reason: string): string[] {
  const facts = { ...f, singers: heardIn(f, reason) };
  if (here && f.film && f.film === here.film && f.filmKind === here.filmKind) {
    const others = shortFacts({ ...facts, film: "" });
    return reason === sameFilm(f) ? others : [sameFilm(f), ...others];
  }
  return f.language && f.language !== here?.language ? [...shortFacts(facts), f.language] : shortFacts(facts);
}

const sameFilm = (f: Facts) => `Same ${f.filmKind.toLowerCase()}: ${f.film}`;

/** What a tap on Like or Skip does to the next five: section 7.3 of HANDOVER.md. A skip halves songs by the same main singer or from the same film. */
export function answer(mark: "liked" | "skipped", f: Facts): string {
  if (mark === "liked") return "More like this next.";
  const less = [f.singers[0], f.film].filter(Boolean).join(" and ");
  return less ? `Less of ${less} next.` : "It will not come again.";
}

/** Languages whose picks no native speaker has judged yet (docs/ML-PLAN.md, step 3). Search finds their songs, but they have no button. */
const NOT_JUDGED = new Set(["bh", "gu"]);

/** Languages with enough songs for a button of their own. songs.json has them in order: most songs first. */
export const buttonLanguages = (lib: Library, least = 20): [code: string, name: string][] =>
  Object.entries(lib.file.languages).filter(([code]) => {
    const rows = lib.shop.popular(code); // of all languages, if this one has no song
    return code && !NOT_JUDGED.has(code) && rows.length >= least && rows.every((row) => lib.shop.song(row).language === code);
  });

/** Apple's chart that a new song is from. Its chart for Hindi is of Bollywood songs only. */
export const latelyOn = (lib: Library, chart?: string) =>
  chart ? `Lately on Apple's chart of ${chart === "hi" ? "Bollywood" : languageName(lib, chart)} songs` : "Lately on Apple's India chart";

/** What two songs have in common when nothing else is known: "" where it is not the same, or where we do not know it. */
export function common(lib: Library, a: Song, b: Song): { language: string; decade: string } {
  const decade = (s: Song) => Math.floor(s.year / 10) * 10;
  return { language: a.language === b.language ? languageName(lib, a.language) : "", decade: a.year && b.year && decade(a) === decade(b) ? `${decade(a)}s` : "" };
}
/** For a song that is there because it may fit, while nobody that we count has played both often enough */
export const GUESSED = "Only our guess";

/** Why a song is on a card: exactly the reason that the ranking gave, in the words of section 7.4 of HANDOVER.md. */
export function reasonText(lib: Library, card: Card): string {
  const here = lib.shop.song(card.row);
  const because = card.because < 0 ? null : lib.shop.song(card.because);
  const singer = (k: number | undefined) => (k === undefined ? "" : (lib.places.singers[k] ?? ""));
  const shared = singer(because?.singers.find((k) => here.singers.includes(k)));
  if (card.src === "new") return latelyOn(lib, lib.charts.get(card.row)) + (card.reason === SINGER && shared ? `, also by ${shared}` : "");
  if (because) {
    if (card.reason === PLAYED) return `Often played with ${because.title}`;
    const facts = factsOf(lib, card.row);
    if (card.reason === FILM && facts.film) return sameFilm(facts);
    if (card.reason === SINGER && shared) return `Also by ${shared}`;
    const [theirs, mine] = [singer(because.singers[0]), singer(here.singers[0])];
    if (card.reason === FANS && theirs && mine) return `Fans of ${theirs} also play ${mine}`;
  }
  const language = languageName(lib, here.language);
  if (card.reason === POPULAR && here.language === WORLD) return "Popular international song";
  if (card.reason === POPULAR) return language ? `Popular in ${language}` : "Popular";
  const both = because ? common(lib, because, here) : { language: "", decade: "" };
  const same = [both.language && (here.language === WORLD ? "international" : `in ${both.language}`), both.decade && `from the ${both.decade}`].filter(Boolean);
  return same.length ? `Also ${same.join(", also ")}` : GUESSED;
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
