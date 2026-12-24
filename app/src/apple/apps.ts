// Placeholder until the real part arrives. Its owner replaces the whole file. The addresses are those of section 7.6 of HANDOVER.md.
import type { Kept } from "../contracts.ts";

const SEARCHES: [name: string, address: string][] = [
  ["YouTube", "https://www.youtube.com/results?search_query="],
  ["Spotify", "https://open.spotify.com/search/"],
  ["YouTube Music", "https://music.youtube.com/search?q="],
  ["Amazon Music", "https://music.amazon.in/search/"],
  ["JioSaavn", "https://www.jiosaavn.com/search/song/"],
  ["Apple Music", "https://music.apple.com/in/search?term="],
];

export const APPS: readonly string[] = SEARCHES.map(([name]) => name);

export function appLinks({ title, singers }: Kept, clips: boolean): [name: string, address: string][] {
  const text = encodeURIComponent(`${title} ${singers[0] ?? ""}`.trim());
  return SEARCHES.filter(([name]) => !clips || name !== "Apple Music").map(([name, address]) => [name, address + text]);
}

export function usualLink(app: string, song: Kept, badge?: string): string {
  return (app === "Apple Music" && badge) || (appLinks(song, false).find(([name]) => name === app)?.[1] ?? "");
}
