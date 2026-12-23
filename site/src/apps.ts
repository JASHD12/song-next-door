// Links to the other music apps: a search for the title and the main singer. Section 7.6 of HANDOVER.md.
import { CLIPS } from "./settings.ts";

/** Name and address, in the order of the panel. While clips are on, the panel does not mention Apple: its badge is on the card. */
export function appLinks(title: string, singer: string, clips: boolean = CLIPS): [name: string, address: string][] {
  const text = encodeURIComponent(`${title} ${singer}`.trim());
  const links: [string, string][] = [
    ["Spotify", `https://open.spotify.com/search/${text}`],
    ["YouTube Music", `https://music.youtube.com/search?q=${text}`],
    ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`],
  ];
  return clips ? links : [...links, ["Apple Music", `https://music.apple.com/in/search?term=${text}`]];
}
