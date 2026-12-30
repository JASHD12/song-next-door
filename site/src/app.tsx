// The whole page. The build draws it too, into every page of the site, so that something is there before this script is:
// see tools/song-pages.ts. What it draws first must therefore depend on nothing but page.view and page.cards.
import { type ComponentChildren, Fragment } from "preact";
import { useLayoutEffect, useReducer, useRef } from "preact/hooks";
import { myPage } from "./address.ts";
import { Cards } from "./cards.tsx";
import { placed } from "./folder.ts";
import { Keep } from "./keep.tsx";
import { KeysLink, useKeys } from "./keys.tsx";
import { Late, useLate } from "./late.tsx";
import { OwnPages } from "./later.tsx";
import { SongList } from "./list.tsx";
import { Light, Nav } from "./nav.tsx";
import type { Own } from "./mine.ts";
import type { Page } from "./page.ts";
import { ASK_NAME, Search } from "./search-box.tsx";
import { ASK_ON, FULL, LINE, NAME, PITCH, SERVER } from "./settings.ts";
import { SongOnScreen } from "./song.tsx";
import { Doors, Start } from "./start.tsx";

export function App({ page }: { page: Page }) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => page.watch(() => draw(undefined)), [page]);

  const { lib, listening, own, songs, view } = page;
  // The visitor's own pages change their heading by themselves, so the window takes its title from there.
  useLayoutEffect(() => {
    const title = view.at === "song" ? view.song.facts.title : view.at === "list" ? view.title : view.at === "my" || view.at === "shared" ? document.querySelector("h1")?.textContent : "";
    document.title = title ? `${title} | ${NAME}` : NAME;
  });
  const light = useLight(page.awake ? own : null);
  useKeys(page);
  useLate(page);

  // After a choice: up to the song or the new cards, and the reading position with it. Never without a choice.
  useLayoutEffect(() => {
    const { at, count, quiet } = page.look;
    if (!count) return;
    const place = document.getElementById(at === "cards" ? "next" : "title");
    if (at === "cards") place?.scrollIntoView();
    else scrollTo(0, at);
    if (!quiet) place?.focus({ preventScroll: true });
  }, [page.look.count]);

  const start = view.at === "start";
  return (
    <>
      {start && !SERVER && <aside class="copy" aria-label="About this copy"><p><b>Test copy.</b> The newest songs from Apple's charts are missing here. Full songs open in other apps.</p></aside>}
      <header class={start ? "top start" : "top"}>
        <a class="brand" {...page.link("/")}><Brand /></a>
        {start && <h1 id="title" tabIndex={-1}><Sentences text={LINE} /></h1>}
        {start && <p class="pitch">{PITCH}</p>}
        {start && <Doors />}
        <Search key={page.forgotten} page={page} />
        {/* Always there, so that nothing moves and the server is not asked for it. If there is no answer today, the page behind it says so */}
        {start && ASK_ON && <p class="asks"><a class="button" {...page.link(myPage("ask"))}>{ASK_NAME}</a> <span>In your own words. An AI reads them</span></p>}
        {start && <p class="free">Free. No login.</p>}
      </header>
      <Nav link={(address) => page.link(address)} here={start ? "home" : view.at !== "my" || (ASK_ON && view.what === "ask") ? "" : /^(mix|finder|today|blend|way)/.test(view.what) ? "mixes" : "yours"}>{light}</Nav>
      <main class={view.at === "waiting" && songs !== "failed" ? "has-notice" : undefined}>
        {songs === "failed" && view.at !== "song" && <NoSongs page={page} />}
        {view.at === "song" ? (
          <>
            <SongOnScreen key={view.song.id} page={page} song={view.song} more={view.more} />
            <Cards page={page} here={view.song} />
          </>
        ) : view.at === "list" ? (
          <SongList key={view.title} page={page} list={view} />
        ) : view.at === "start" ? (
          <Start page={page} view={view} />
        ) : view.at === "my" || view.at === "shared" ? (
          lib && own && <OwnPages page={page} lib={lib} own={own} view={view} />
        ) : songs !== "failed" && <p class="notice" role="status">{view.chart ? "Looking for this song…" : "Loading songs…"}</p>}
      </main>
      <Foot apart={listening?.open || own?.asks || own?.mine.may === "no"} light={page.awake && own?.mine.light}><KeysLink page={page} />{light}</Foot>
      <Late page={page} />
      {own?.asks && <Keep own={own} />}
    </>
  );
}

export const NoSongs = ({ page }: { page: Page }) => (
  <div class="notice" role="alert">
    <p>Could not load the songs. Check your connection.</p>
    <button type="button" class="button strong" onClick={() => void page.load(true)}>Try again</button>
  </div>
);

/** The site's sign: an open door with a song behind it. The same as in public/icon.svg */
export const Brand = () => (
  <>
    <svg viewBox="10 8 45 54" width={33} height={40} aria-hidden="true">
      <path d="M10 56V25a17 17 0 0 1 34 0v31z" /><path class="room" d="M15 56V25a12 12 0 0 1 24 0v31z" /><path class="play" d="M21 26v17l14-8.500z" />
      <path d="M39 25c0-3 0-6-2-9 9 1 18 5 18 15v31l-16-6z" /><path class="leaf" d="M42 26c0-2 0-4-.6-6 6 1.500 10 5 10 11v25.500L42 53z" /><circle class="play" cx="46" cy="42" r="1.800" />
    </svg>
    <span><span>Song</span> <span>Next Door</span></span>
  </>
);

/**
 * Dark is the standard. The class is what style.css goes by; public/theme.js sets it before the first drawing. Returns the switch. It stands in the
 * menu, and on small windows at the end of the page while a full song plays, because the menu has no room for it then: style.css shows one of them.
 */
function useLight(own: Own | null) {
  const light = own?.mine.light === true;
  const was = useRef<boolean | undefined>(undefined);
  useLayoutEffect(() => {
    if (!own) return; // while it is the page that the build has drawn
    const before = was.current;
    was.current = light;
    if (before === undefined || before === light) return; // public/theme.js has seen to the first one
    document.documentElement.classList.toggle("light", light);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#fbf8f3" : "#100d1f");
  }, [own, light]);
  return <Light on={light} turn={() => own?.setLight(!light)} />;
}

/** apart: a song plays in the dock, or likes are not stored (yet), and they would be gone with this page. So our other pages open in a tab of their own. light: they have no script, and learn from the link that the visitor wants light colours. children: what only a page with a script has. */
export const Foot = ({ apart = false, light = false, children }: { apart?: boolean | undefined; light?: boolean | undefined; children?: ComponentChildren }) => {
  const target = apart ? "_blank" : undefined;
  const to = (page: string) => placed(page) + (light ? "?light" : "");
  return (
    <footer class="foot">
      <nav aria-label="Pages of this site"><a href={to("/about")} target={target}>About</a> <a href={to("/privacy")} target={target}>Privacy</a> <a href={to("/terms")} target={target}>Terms</a></nav>
      {children}
      <p>{FULL ? "Free. No login, no adverts of our own." : "Free. No login, no adverts."}</p>
    </footer>
  );
};

/** Each sentence on lines of its own. */
const Sentences = ({ text }: { text: string }) => <>{text.match(/[^.]+\.?/g)?.map((s, i) => <Fragment key={s}>{i > 0 && " "}<span>{s.trim()}</span></Fragment>)}</>;
