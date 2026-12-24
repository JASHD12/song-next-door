// Links to the other music apps: a search for the title and the main singer. Section 7.6 of HANDOVER-APP.md, with the addresses of site/src/apps.ts.
import type { Kept } from "../contracts.ts";

const APPLE = "Apple Music";
const SEARCHES: [name: string, address: string][] = [
  ["YouTube", "https://www.youtube.com/results?search_query="],
  ["Spotify", "https://open.spotify.com/search/"],
  ["YouTube Music", "https://music.youtube.com/search?q="],
  ["Amazon Music", "https://music.amazon.in/search/"],
  ["JioSaavn", "https://www.jiosaavn.com/search/song/"],
  [APPLE, "https://music.apple.com/in/search?term="],
];

/** The names on Welcome and in Settings, in this order. The setting `usual_app` holds one of them */
export const APPS: readonly string[] = SEARCHES.map(([name]) => name);

/** Name and address of each, for the panel. While clips are on, the panel does not name Apple: its badge is on the page below */
export function appLinks({ title, singers }: Kept, clips: boolean): [name: string, address: string][] {
  // Half a letter can be left over where a long title was cut. encodeURIComponent would throw on it
  const text = encodeURIComponent(`${title} ${singers[0] ?? ""}`.replace(/[\ud800-\udfff]/gu, "").trim());
  return SEARCHES.filter(([name]) => !clips || name !== APPLE).map(([name, address]) => [name, address + text]);
}

/** Where one tap leads. For Apple Music that is the link of the badge, and its search if there is no badge. "": there is no such app, so the panel asks */
export function usualLink(app: string, song: Kept, badge?: string): string {
  return (app === APPLE && badge) || (appLinks(song, false).find(([name]) => name === app)?.[1] ?? "");
}
