// The ways between the pages. A page opens in the tab that is in sight, so Back always leads to where the listener came from.
import { router, useGlobalSearchParams, usePathname } from "expo-router";
import { useEffect } from "react";
import type { From, Key } from "./contracts.ts";
import type { Asked } from "./shared.ts";

/** What a list shows, as the address of the page has it */
type ListOf = { singer?: string; film?: string; of?: string; language?: string; best?: string; chart?: string; /** Of a mix */ number?: string };

const nameOf = (path: string, { singer, film, of, language, best, chart, number }: ListOf) =>
  (path === "/list" ? JSON.stringify([singer, film, of, language, best, chart]) : path === "/mix" ? `mix ${number}` : path);

/** These lie over the tabs. A page that opened from there would bring a second set of tabs with it, so they close first */
const OVER = ["/player", "/welcome"];
/** Where the listener is: the page of the tabs, and whether something lies over it */
let page = "";
let over = false;
const NOTHING = { name: "", at: 0 };
/** The page that was asked for last, and when. "" as soon as it is drawn: then `page` knows it */
let coming = NOTHING;
/** Milliseconds in which a second tap on the same thing means nothing new */
const TWICE = 400;

/** Only the outermost layout calls it, so that the ways below know where the listener is */
export function useHere(): void {
  const path = usePathname();
  const name = nameOf(path, useGlobalSearchParams() as ListOf);
  // A layout that is drawn anew begins with a pile of its own: Android may close the pages while this file lives on
  useEffect(() => { page = ""; coming = NOTHING; }, []);
  useEffect(() => {
    over = OVER.includes(path);
    if (over) return;
    page = name;
    if (name === coming.name) coming = NOTHING;
  }, [path, name]);
}

/** Two quick taps on a slow phone open one page, not two of the same, also when both land before the page is drawn */
function open(pathname: "/song/[id]" | "/artist-song/[id]" | "/list" | "/mix", params: ListOf & { id?: string; from?: From }): void {
  if (over) router.back();
  over = false; // known at once, or a second tap would go back once more
  const name = nameOf(pathname.replace("[id]", params.id ?? ""), params);
  const at = Date.now();
  if (name === page || (name === coming.name && at - coming.at < TWICE)) return;
  coming = { name, at };
  router.push({ pathname, params });
}

/** The page of a song. `from` tells the visit where it was opened: see From in contracts.ts */
export function openSong(key: Key, from: From): void {
  open(key.startsWith("o:") ? "/artist-song/[id]" : "/song/[id]", { id: key.slice(2), from });
}

/** A decade as the addresses have it, "hi-1990", so that links of the website open it too */
export const bestOf = (language: string, decade: number): string => `${language}-${decade}`;

/**
 * The songs of a singer, a film, a language, a decade, or of Apple's chart: openList({ singer: "Arijit Singh" }), openList({ film: "Aashiqui 2", of: 1073359419 }),
 * openList({ best: { language: "hi", decade: 1990 } }), openList({ chart: true })
 */
export function openList(asked: Extract<Asked, { singer: string } | { film: string } | { language: string } | { best: object } | { chart: true }>): void {
  if ("of" in asked) open("/list", { film: asked.film, of: String(asked.of) });
  else if ("best" in asked) open("/list", { best: bestOf(asked.best.language, asked.best.decade) });
  else open("/list", "chart" in asked ? { chart: "india" } : asked);
}

/** One of the mixes of today, from 1 */
export function openMix(number: number): void {
  open("/mix", { number: String(number) });
}

/** The search box of Home: the tab Search, with an empty box and the keyboard open. Whatever lay over that page goes, so Back leads Home again */
export function openSearch(): void {
  router.dismissTo({ pathname: "/search", params: { type: "1" } });
}
