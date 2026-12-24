// "Share" opens the phone's own share window with the website's address of a song. We never get to know who shares what.
import { Share } from "react-native";
import type { Kept, Songs } from "./contracts.ts";
import { songLink, songPage } from "./shared.ts";
import { SHARE } from "./texts.ts";

/**
 * Songs of the chart came after the website was built, so they have no page of their own there. The same is true for a song that has left
 * our list. For both there is the short address, which the start page of the website knows. It names the language whose chart has the song.
 */
export function addressOf(song: Kept, songs: Songs, site: string): string {
  const id = Number(song.key.slice(2));
  const { lib } = songs;
  const row = songs.rowOf(song.key);
  return site + (lib && (row === undefined || row >= lib.shop.shipped) ? songLink(id, lib.charts.get(row ?? -1)) : songPage(song.title, id));
}

/** Nothing happens while the website has no address: then no page has a button for it either. The website has no pages for artist songs, so title and artist have to do */
export function shareSong(song: Kept, songs: Songs, site: string): void {
  if (!site) return;
  open(song.key.startsWith("a:") ? addressOf(song, songs, site) : SHARE.by(song.title, song.singers.join(", ")));
}

/** Milliseconds. Two quick taps open one window, not two of them */
const QUICK = 1000;
let opened = 0;

/** The phone's share window with this text */
export function open(message: string): void {
  if (Math.abs(Date.now() - opened) < QUICK) return;
  opened = Date.now();
  Share.share({ message }).catch(() => { /* the phone could not open it */ });
}
