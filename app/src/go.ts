// The ways between the pages. A page opens in the tab that is in sight, so Back always leads to where the listener came from.
import { router, useGlobalSearchParams, usePathname } from "expo-router";
import { useEffect } from "react";
import type { From, Key } from "./contracts.ts";
import type { Asked } from "./shared.ts";

/** What a list shows, as the address of the page has it */
type ListOf = { singer?: string; film?: string; of?: string; language?: string };

const nameOf = (path: string, { singer, film, of, language }: ListOf) => (path === "/list" ? JSON.stringify([singer, film, of, language]) : path);

/** These lie over the tabs. A page that opened from there would bring a second set of tabs with it, so they close first */
const OVER = ["/player", "/welcome"];
/** Where the listener is: the page of the tabs, and whether something lies over it */
let page = "";
let over = false;

/** Only the outermost layout calls it, so that the ways below know where the listener is */
export function useHere(): void {
  const path = usePathname();
  const name = nameOf(path, useGlobalSearchParams() as ListOf);
  useEffect(() => {
    over = OVER.includes(path);
    if (!over) page = name;
  }, [path, name]);
}

/** Two quick taps on a slow phone open one page, not two of the same */
function open(pathname: "/song/[id]" | "/artist-song/[id]" | "/list", params: ListOf & { id?: string; from?: From }): void {
  if (over) router.back();
  if (page !== nameOf(pathname.replace("[id]", params.id ?? ""), params)) router.push({ pathname, params });
}

/** The page of a song. `from` tells the visit where it was opened: see From in contracts.ts */
export function openSong(key: Key, from: From): void {
  open(key.startsWith("o:") ? "/artist-song/[id]" : "/song/[id]", { id: key.slice(2), from });
}

/** The songs of a singer, a film or a language: openList({ singer: "Arijit Singh" }), openList({ film: "Aashiqui 2", of: 1073359419 }) */
<<<<<<< HEAD
export function openList(asked: Exclude<Asked, { song: number } | null>): void {
  open("/list", "of" in asked ? { film: asked.film, of: String(asked.of) } : asked);
=======
export function openList(asked: Extract<Asked, { singer: string } | { film: string } | { language: string }>): void {
  router.push({ pathname: "/list", params: "of" in asked ? { film: asked.film, of: String(asked.of) } : asked });
>>>>>>> app-build
}

/** The search box of Home: the tab Search, with an empty box and the keyboard open. Whatever lay over that page goes, so Back leads Home again */
export function openSearch(): void {
  router.dismissTo({ pathname: "/search", params: { type: "1" } });
}
