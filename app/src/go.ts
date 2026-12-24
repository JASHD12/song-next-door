// The ways between the pages. A page opens in the tab that is in sight, so Back always leads to where the listener came from.
import { router } from "expo-router";
import type { From, Key } from "./contracts.ts";
import type { Asked } from "./shared.ts";

/** The page of a song. `from` tells the visit where it was opened: see From in contracts.ts */
export function openSong(key: Key, from: From): void {
  const id = key.slice(2);
  router.push(key.startsWith("o:") ? { pathname: "/artist-song/[id]", params: { id, from } } : { pathname: "/song/[id]", params: { id, from } });
}

/** The songs of a singer, a film or a language: openList({ singer: "Arijit Singh" }), openList({ film: "Aashiqui 2", of: 1073359419 }) */
export function openList(asked: Extract<Asked, { singer: string } | { film: string } | { language: string }>): void {
  router.push({ pathname: "/list", params: "of" in asked ? { film: asked.film, of: String(asked.of) } : asked });
}

/** The search box of Home: the tab Search, with an empty box and the keyboard open. Whatever lay over that page goes, so Back leads Home again */
export function openSearch(): void {
  router.dismissTo({ pathname: "/search", params: { type: "1" } });
}
