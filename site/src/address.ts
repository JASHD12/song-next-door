// The addresses of the site: what stands in the address bar, and what it asks for. Section 7.3 of HANDOVER.md.
import { CHARTS } from "./charts.ts";

/** The pages of what the visitor keeps on this device. songs: the overview. history: every song that was open. mixes: all mixes. mix-2: the second mix. list-7: the own list with this number. bring: songs from another app. blend: a mix of chosen songs. way: from one song to another. Their songs stand behind the # */
export type My = "songs" | "blend" | "way" | "likes" | "lately" | "history" | "numbers" | "taste" | "bring" | "mixes" | `mix-${number}` | `list-${number}`;

/** What an address asks for. Films are named together with one of their songs, because different films may share a name. */
export type Asked =
  /** chart: the language whose chart has the song, for songs that came after the build */
  | { song: number; chart?: string }
  | { language: string }
  | { singer: string }
  | { film: string; of: number }
  /** Every song that a search finds */
  | { find: string }
  /** The best-known songs of a language, by its code in songs.json, from ten years: 1990 is 1990 to 1999 */
  | { best: { language: string; decade: number } }
  /** The songs of Apple's India chart that our own server knows */
  | { chart: true }
  | { my: My }
  /** A list that somebody shares. It stands behind the # of /list, which browsers never send, so it does not reach our server: see list-link.ts */
  | { shared: true }
  | null;

const plain = (title: string) => title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The page that the build made for this song. The number is what counts; the words are for people. */
export const songPage = (title: string, id: number): string => `/song/${plain(title) || "song"}-${id}`;
/** Songs from the chart came after the build, so they have no page of their own. Old links look like this too. chart: the language whose chart has the song. */
export const songLink = (id: number, chart = ""): string => `/?song=${id}${chart && `&chart=${chart}`}`;
const list = (what: Record<string, string>) => `/?${new URLSearchParams(what)}`;
export const languageList = (name: string): string => list({ language: name });
export const singerList = (name: string): string => list({ singer: name });
export const filmList = (name: string, song: number): string => list({ film: name, of: String(song) });
/** Longer than any title that people type. A search takes longer with every word, and a link may bring any text */
export const LONGEST = 100;
export const findList = (text: string): string => list({ find: text.trim().slice(0, LONGEST) });
/** language: its code in songs.json. decade: its first year */
export const bestList = (language: string, decade: number): string => list({ best: `${language}-${decade}` });
export const chartList = list({ chart: "india" });
export const myPage = (what: My): string => list({ my: what });
/** Before the # of a shared list: list-link.ts puts the songs behind it. A path of its own, because a phone gives whole paths to the app, and the start page stays in the browser */
export const SHARED = "/list";
/** Some programs write the # of a link as %23, and then the list is a part of the path. pathname: of such a link. The address as it was meant, "" for any other path */
export function mended(pathname: string): string {
  const [, list] = /^\/list\/?%23([0-9A-Za-z]+)/.exec(pathname) ?? [];
  return list ? `${SHARED}#${list}` : "";
}

/** What the visitor's own pages are called in an address. Anything else is the overview. */
const mine = (word: string): My => (/^(likes|lately|history|numbers|taste|bring|mixes|blend|way|(mix|list)-\d{1,9})$/.test(word) ? (word as My) : "songs");
/** The pages for songs that somebody chooses. Which ones stands behind the #, by their Apple numbers, so our server never hears of them. 0: not chosen yet */
export const songsPage = (what: "blend" | "way", songs: number[]): string => `${myPage(what)}${songs.length ? `#${songs.join("-")}` : ""}`;
/** The numbers in such an address. Some programs write the # as %23 */
export const songsBehind = ({ search, hash }: { search: string; hash: string }, most: number): number[] =>
  (/#([\d-]+)/.exec((search + hash).replace("%23", "#"))?.[1] ?? "").split("-").filter(Boolean).map(Number).filter(Number.isSafeInteger).slice(0, most);

/** The number at the end of mix-2 or list-7. NaN for the other pages */
export const numberOf = (what: My): number => Number(what.split("-")[1]);

/** null: the start view. A number that is no number becomes NaN, which no song and no list has. */
export function asked({ pathname, search }: { pathname: string; search: string }): Asked {
  const page = /^\/song\/(?:.*-)?(\d+)$/.exec(pathname);
  if (page) return { song: Number(page[1]) };
  if (pathname === SHARED || pathname === `${SHARED}/`) return { shared: true };
  const words = new URLSearchParams(search);
  const [song, language, singer, film, find, best, chart, my] = ["song", "language", "singer", "film", "find", "best", "chart", "my"].map((word) => words.get(word));
  if (song) return { song: Number(song), ...(chart && CHARTS.has(chart) && { chart }) };
  if (language) return { language };
  if (singer) return { singer };
  if (film) return { film, of: Number(words.get("of")) };
  if (find) return { find: find.slice(0, LONGEST) };
  if (best) {
    const [, code = "", decade] = /^([a-z]+)-(\d{4})$/.exec(best) ?? [];
    return { best: { language: code, decade: Number(decade) } };
  }
  if (chart === "india") return { chart: true };
  if (my) return { my: mine(my.replace(/#.*/, "")) };
  return null;
}
