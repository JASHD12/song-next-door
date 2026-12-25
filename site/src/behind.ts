// The addresses of "Mix songs" and "From song to song". A file of its own, because most visits never open them. panel.tsx writes such an address too.
import { myPage } from "./address.ts";

/** The pages for songs that somebody chooses. Which ones stands behind the #, by their Apple numbers, so our server never hears of them. 0: not chosen yet */
export const songsPage = (what: "blend" | "way", songs: number[]): string => `${myPage(what)}${songs.length ? `#${songs.join("-")}` : ""}`;
/** The numbers in such an address. Some programs write the # as %23 */
export const songsBehind = ({ search, hash }: { search: string; hash: string }, most: number): number[] =>
  (/#([\d-]+)/.exec((search + hash).replace("%23", "#"))?.[1] ?? "").split("-").filter(Boolean).map(Number).filter(Number.isSafeInteger).slice(0, most);
