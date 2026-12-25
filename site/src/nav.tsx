// The four ways through the site: a bar at the bottom on phones and tablets, a rail on the left on laptops. While the dock is open the last two
// stand at the top on small windows, beside the name and the search, so that nothing ever lies over YouTube's player: see "Menu" in style.css.
import type { ComponentChildren, JSX } from "preact";
import { myPage } from "./address.ts";
import { placed } from "./folder.ts";

type Link = { href: string; onClick?: (e: MouseEvent) => void };
export type Here = "home" | "mixes" | "yours" | "";

/** Drawn for this site: a door, a lens, doors that lie over each other, and a door with a heart. */
const SIGNS = {
  home: <><path d="M5 21V11a7 7 0 0 1 14 0v10z" /><path d="M10 13.500v4l3.500-2z" class="full" /></>,
  search: <><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5 5" /></>,
  mixes: <><path d="M3 20v-8.500a4.500 4.500 0 0 1 9 0V20z" /><path d="M12 8.800a4.500 4.500 0 0 1 9 2.700V20h-9" /><path d="M7.500 15v1M16.500 15v1" /></>,
  yours: <path d="M12 20.500S3.500 15.500 3.500 9.500a4.500 4.500 0 0 1 8.500-2 4.500 4.500 0 0 1 8.500 2c0 6-8.500 11-8.500 11z" />,
} satisfies Record<string, JSX.Element>;

/** "Light" is a switch: dark is the standard. The sign shows a knob on the left or on the right */
export const Light = ({ on, turn }: { on: boolean; turn: () => void }) => <button type="button" class="theme" aria-pressed={on} onClick={turn}>Light</button>;

/** link: page.link of a page with a script. The plain pages have none, and their links are plain links. children: what only a page with a script has */
export function Nav({ link, here = "", children }: { link?: (address: string) => Link; here?: Here; children?: ComponentChildren }) {
  const plain = (address: string): Link => (link ? link(address) : { href: placed(address) });
  // On a page with a script the box is already there. Without the script the browser itself goes to it.
  const search: Link = link ? { href: "#q", onClick: (e) => {
    e.preventDefault();
    const box = document.getElementById("q");
    box?.focus({ preventScroll: true });
    if (document.querySelector(".top.start")) scrollTo(0, 0);
  } } : { href: placed("/#q") };
  const item = (sign: keyof typeof SIGNS, name: string, to: Link, kind?: string) => (
    <li><a class={kind} {...to} aria-current={here === sign ? "page" : undefined}><svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true">{SIGNS[sign]}</svg><span>{name}</span></a></li>
  );
  return (
    <nav class="nav" aria-label="Song Next Door">
      <ul>
        {item("home", "Home", plain("/"))}
        {item("search", "Search", search)}
        {item("mixes", "Mixes", plain(myPage("mixes")))}
        {item("yours", "Your songs", plain(myPage("songs")), "yours")}
        {children && <li>{children}</li>}
      </ul>
    </nav>
  );
}
