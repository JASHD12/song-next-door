// "Share" sends the website's address of a song, in the phone's own share window.
import { Share } from "react-native";
import type { Kept, Songs } from "./contracts.ts";
import { songLink, songPage } from "./shared.ts";

/** A song of the chart came after the website was built, so it has no page of its own there */
export function addressOf(song: Kept, songs: Songs, site: string): string {
  const id = Number(song.key.slice(2));
  const row = songs.rowOf(song.key);
  const chart = songs.lib !== null && row !== undefined && row >= songs.lib.shop.shipped;
  return site + (chart ? songLink(id) : songPage(song.title, id));
}

export function shareSong(song: Kept, songs: Songs, site: string): void {
  if (!site || !song.key.startsWith("a:")) return; // artist songs have no page on the website
  Share.share({ message: addressOf(song, songs, site) }).catch(() => { /* the listener closed the window */ });
}
