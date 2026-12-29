// A page of ours as a tile with a drawn sign: on the visitor's own pages, and on the start page, which leads to them.
import type { ComponentChildren, JSX } from "preact";
import { type My, myPage } from "./address.ts";
import type { Page } from "./page.ts";

/** Drawn for this site, 24 by 24 */
const SIGNS = {
  play: <><path d="M5 21V11a7 7 0 0 1 14 0v10z" /><path d="M10 12.500v5l4.500-2.500z" class="full" /></>,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
  bars: <path d="M4 20.500h16M6.500 17v-5M12 17V4.500M17.500 17V8.500" />,
  singer: <><circle cx="12" cy="8" r="4.500" /><path d="M4 20.500a8 8 0 0 1 16 0" /></>,
  sun: <><circle cx="12" cy="12" r="4.500" /><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2 2M17.400 17.400l2 2M4.600 19.400l2-2M17.400 6.600l2-2" /></>,
  find: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="M15.500 15.500 21 21" /></>,
  blend: <><circle cx="8.500" cy="12" r="6" /><circle cx="15.500" cy="12" r="6" /></>,
  way: <><circle cx="5" cy="18.500" r="2.500" /><circle cx="19" cy="5.500" r="2.500" /><path d="M7.500 18.500H14a3.250 3.250 0 0 0 0-6.500h-4a3.250 3.250 0 0 1 0-6.500h6.500" /></>,
  bring: <path d="M12 3.500V15M7 10.500l5 5 5-5M4 20.500h16" />,
} satisfies Record<string, JSX.Element>;
export type Sign = keyof typeof SIGNS;

/** A sign on a small tile in one of the six colours */
export const Mark = ({ sign, colour }: { sign: Sign; colour: number }) => (
  <span class={`mark-tile c${colour}`} aria-hidden="true"><svg viewBox="0 0 24 24">{SIGNS[sign]}</svg></span>
);

/** A page or list as a tile: its picture, its name, and a quiet line */
export const Thing = ({ page, what, name, says, picture, kind = "" }: { page: Page; what: My; name: string; says: string; picture: ComponentChildren; kind?: string }) => (
  <a class={`thing ${kind}`} {...page.link(myPage(what))}>
    {picture}
    <span><span class="name"><bdi>{name}</bdi></span>{" "}<span class="says">{says}</span></span>
  </a>
);

/** The larger ways to songs, each with a page of its own. The start page and the page of the mixes show them */
export const WAYS: [what: My, name: string, says: string, sign: Sign, colour: number][] = [
  ["today", "Ten for today", "Ten songs a day that go with what you like", "sun", 1],
  ["finder", "Song finder", "Choose language, years, singer and how well known", "find", 3],
  ["blend", "Mix songs", "Choose 2 to 5 songs, get 30 that go with them", "blend", 4],
  ["way", "From song to song", "Choose two songs, see how one leads to the other", "way", 2],
];

/** Not a way to one song but to a list. "Your songs" shows it too */
export const BRING: (typeof WAYS)[number] = ["bring", "Bring your songs", "A list from another app, as text or as a screenshot", "bring", 2];
