// The addresses of the site: what stands in the address bar, and what it asks for. Section 7.3 of HANDOVER.md.
import { CHARTS } from "./charts.ts";

/** What an address asks for. Films are named together with one of their songs, because different films may share a name. */
export type Asked = { song: number; chart?: string } | { language: string } | { singer: string } | { film: string; of: number } | null;

const plain = (title: string) => title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** The page that the build made for this song. The number is what counts; the words are for people. */
export const songPage = (title: string, id: number): string => `/song/${plain(title) || "song"}-${id}`;
/** Songs from the chart came after the build, so they have no page of their own. Old links look like this too. chart: the language whose chart has the song. */
export const songLink = (id: number, chart = ""): string => `/?song=${id}${chart && `&chart=${chart}`}`;
const list = (what: Record<string, string>) => `/?${new URLSearchParams(what)}`;
export const languageList = (name: string): string => list({ language: name });
export const singerList = (name: string): string => list({ singer: name });
export const filmList = (name: string, song: number): string => list({ film: name, of: String(song) });

/** null: the start view. A number that is no number becomes NaN, which no song has. */
export function asked({ pathname, search }: { pathname: string; search: string }): Asked {
  const page = /^\/song\/(?:.*-)?(\d+)$/.exec(pathname);
  if (page) return { song: Number(page[1]) };
  const words = new URLSearchParams(search);
  const [song, language, singer, film] = ["song", "language", "singer", "film"].map((word) => words.get(word));
  const chart = words.get("chart");
  if (song) return { song: Number(song), ...(chart && CHARTS.has(chart) && { chart }) };
  if (language) return { language };
  if (singer) return { singer };
  if (film) return { film, of: Number(words.get("of")) };
  return null;
}
