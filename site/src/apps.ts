// Links to the other music apps: a search for the title and the main singer. Section 7.6 of HANDOVER.md.
import { CLIPS } from "./settings.ts";

/** Name and address, in the order of the panel. While clips are on, the panel does not mention Apple: its badge is on the card. */
export function appLinks(title: string, singer: string, clips: boolean = CLIPS): [name: string, address: string][] {
  // Half a letter can be left over where a long title was cut. encodeURIComponent would throw on it, and a card needs this while it is drawn.
  const text = encodeURIComponent(`${title} ${singer}`.replace(/[\ud800-\udfff]/gu, "").trim());
  const links: [string, string][] = [
    ["YouTube", `https://www.youtube.com/results?search_query=${text}`],
    ["Spotify", `https://open.spotify.com/search/${text}`],
    ["YouTube Music", `https://music.youtube.com/search?q=${text}`],
    ["Amazon Music", `https://music.amazon.in/search/${text}`],
    ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`],
  ];
  return clips ? links : [...links, ["Apple Music", `https://music.apple.com/in/search?term=${text}`]];
}

/** Where one tap on "Full song" leads. "": there is no usual app, or the panel may not name it, so the panel asks */
export const usualLink = (app: string | undefined, title: string, singer: string, clips: boolean = CLIPS): string =>
  appLinks(title, singer, clips).find(([name]) => name === app)?.[1] ?? "";
