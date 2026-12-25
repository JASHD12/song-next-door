// Draws whole pages while the site is built, so that visitors, and WhatsApp, see something before any script runs: the start
// page, one page for every song with the song and the first of its next songs, and one for lists that somebody shares. Never part of the script in the browser.
import { renderToString } from "preact-render-to-string";
import { SHARED, songPage } from "./address.ts";
import { SongArt } from "./art.tsx";
import { App, Brand, Foot } from "./app.tsx";
import { explained } from "./explain.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import { dealt, Page, type Ready, shown, songView, startView } from "./page.ts";
import { five } from "./rank.ts";
import { Nav } from "./nav.tsx";
import { EXAMPLES, NAME } from "./settings.ts";
import { SongLine } from "./song.tsx";
import { Door } from "./start.tsx";
import { Paint } from "./wall.ts";

export { openLibrary } from "./library.ts";

/** Fills index.html. head: what stands in place of the lines between "about this page". */
function whole(shell: string, ready: Ready, head = ""): string {
  const drawn = renderToString(<App page={new Page(ready)} />);
  return (head ? shell.replace(/<!--about this page-->.*<!--\/about this page-->/s, () => head) : shell)
    .replace("<!--page-->", () => drawn)
    .replace("<!--ready-->", () => JSON.stringify(ready).replaceAll("<", "\\u003c"));
}

/** Old links and all lists stand behind the ? of this page's address. asked.js keeps the start page out of sight there, until the right one is drawn. */
export const drawStart = (shell: string, lib: Library): string =>
  whole(shell, { version: lib.file.version, view: startView(lib, new Paint()), cards: [] }).replace("</head>", () => `<script src="${placed("/asked.js")}"></script></head>`);

/** What stands in the head of a page of its own: its name in the window, and what WhatsApp shows. address: the full one, "" to say none */
const headOf = (name: string, about: { title: string; text: string }, address: string) => renderToString(
  <>
    <title>{`${name} | ${NAME}`}</title>
    <meta name="description" content={about.text} />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content={NAME} />
    <meta property="og:title" content={about.title} />
    <meta property="og:description" content={about.text} />
    {address && <meta property="og:url" content={address} />}
    {/* Not for search engines yet: see section 10 of HANDOVER.md */}
    <meta name="robots" content="noindex" />
  </>,
);

/**
 * The one page for all lists that somebody shares. The list stands behind the #, so neither this page nor a preview can name it. And it
 * tells no address of its own: that would be one without the list, and some apps pass on that one in place of the link.
 */
export function drawShared(shell: string, lib: Library): { address: string; html: string } {
  const head = headOf("A shared list", { title: "A list of songs for you", text: "Somebody shared a list of songs with you. Open the link to see them." }, "");
  return { address: SHARED, html: whole(shell, { version: lib.file.version, view: { at: "waiting", chart: false }, cards: [] }, head) };
}

/** On "not found": a song to begin with, the first of the start page */
function Instead({ lib }: { lib: Library }) {
  const [song] = shown(lib, new Paint(), [lib.shop.rowOf.get(EXAMPLES[0] ?? 0) ?? 0]);
  return song ? <><p>But there is one behind this:</p><a class={`line wall c${song.colour}`} href={placed(song.page)}><SongArt song={song} /><SongLine facts={song.facts} /></a></> : null;
}

/** What three people played, one song after the other. Each row: the places of the two songs that are close every time */
const HEARD = [[2, 3], [5, 3], [1, 4]] as const;
/** Two signs, so that the two songs are not told apart by their colour alone */
const Sign = ({ first }: { first: boolean }) => (first ? <circle class="sign" cx="14" cy="14" r="5.5" /> : <path class="sign" d="M10 7.500v13l10-6.500z" />);
const at = (x: number, y: number) => `translate(${x} ${y})`;

/** "How it picks" as a drawing: whoever plays the one plays the other soon after, so they become neighbours */
const How = () => (
  <figure class="how">
    <svg viewBox="0 0 320 236" aria-hidden="true">
      {HEARD.map((two, row) => (
        <g key={row} transform={at(0, 22 + row * 46)}>
          <circle class="who" cx="16" cy="7" r="6" /><path class="who" d="M4 28a12 12 0 0 1 24 0z" />
          <path class="bow" d={`M${58 + Math.min(...two) * 34} -3q${Math.abs(two[0] - two[1]) * 17} -${10 + Math.abs(two[0] - two[1]) * 3} ${Math.abs(two[0] - two[1]) * 34} 0`} />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} class={i === two[0] ? "c0" : i === two[1] ? "c4" : undefined} transform={at(44 + i * 34, 0)}>
              <rect width="28" height="28" rx="6" />{(i === two[0] || i === two[1]) && <Sign first={i === two[0]} />}
            </g>
          ))}
        </g>
      ))}
      {["c0", "c4"].map((colour, i) => (
        <g key={colour} class={colour} transform={at(106 + i * 56, 164)}>
          <path d="M0 72V18L26 0l26 18v54z" /><path class="sign" d="M15 72V46a11 11 0 0 1 22 0v26z" /><g transform={at(12, 10)}><Sign first={i === 0} /></g>
        </g>
      ))}
    </svg>
    <figcaption>Three people and what they played. The same two songs are close each time, so they become neighbours.</figcaption>
  </figure>
);

/** About, Privacy, Terms and "not found" have no script. They only get what every page has, and drawings. lib: for a song on "not found" */
export const drawText = (html: string, lib?: Library): string =>
  html
    .replace("<!--how it picks-->", () => renderToString(<How />))
    .replace("<!--a song-->", () => (lib ? renderToString(<Instead lib={lib} />) : ""))
    .replace("<!--top-->", () => renderToString(<><header class="top"><a class="brand" href={placed("/")}><Brand /></a></header><Nav /></>))
    .replace("<!--foot-->", () => renderToString(<Foot />))
    .replace("<!--door-->", () => renderToString(<Door />))
    .replace(/<!--(\d+) doors-->/g, (_, n) => '<svg viewBox="0 0 16 21"><path d="M0 21V8a8 8 0 0 1 16 0v13z"/></svg>'.repeat(Number(n)));

/** The page of the song in this row. site: the address of the site, "" if it is not known yet. */
export function drawSong(shell: string, lib: Library, row: number, site: string): { address: string; html: string } {
  const paint = new Paint();
  const view = songView(lib, paint, row);
  // The first card is always the best pick, and the next two of these five are always there too: see five() and deal().
  const picks = five(lib.shop, [row], [], [], 0);
  const cards = dealt(lib, paint, row, picks);
  const { title, singers } = view.song.facts;
  const [first] = cards;
  const next = cards.slice(0, 3).map((card) => card.song.facts.title);
  const about = {
    title: singers[0] ? `${title} by ${singers[0]}` : title,
    text: `Songs next door: ${next.join(", ")}`,
  };
  const head = headOf(title, about, site && site + placed(view.song.page));
  return { address: view.song.page, html: whole(shell, { version: lib.file.version, view, cards: first ? [{ ...first, about: explained(lib, first.card, row, () => false) }] : [] }, head) };
}

/** The addresses that pages of songs had while their number was wrong. The page of the song stands there too, so that old links work also where no server sends people on. */
export const oldPages = ({ file, shop }: Library): { address: string; row: number }[] =>
  (file.moved ?? []).flatMap(([old, now, title]) => {
    const row = shop.rowOf.get(now);
    return row === undefined ? [] : [{ address: songPage(title ?? shop.song(row).title, old), row }];
  });
