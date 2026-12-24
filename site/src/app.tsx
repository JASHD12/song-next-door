// The whole page. The build draws it too, into every page of the site, so that something is there before this script is:
// see tools/song-pages.ts. What it draws first must therefore depend on nothing but page.view and page.cards.
import { Fragment } from "preact";
import { useLayoutEffect, useReducer } from "preact/hooks";
import { type My, myPage, numberOf } from "./address.ts";
import { Cards } from "./cards.tsx";
import { Dock } from "./dock.tsx";
import { Keep } from "./keep.tsx";
import { KeysHelp, useKeys } from "./keys.tsx";
import type { Library } from "./library.ts";
import { SongList } from "./list.tsx";
import type { Own } from "./mine.ts";
import { MixPage } from "./mix.tsx";
import { Numbers } from "./numbers.tsx";
import { OwnListPage } from "./own-list.tsx";
import type { Page } from "./page.ts";
import { Panel } from "./panel.tsx";
import { SavedSongs } from "./saved-songs.tsx";
import { Search } from "./search-box.tsx";
import { FULL, LINE, NAME } from "./settings.ts";
import { SharedList } from "./shared-list.tsx";
import { SongOnScreen } from "./song.tsx";
import { Start } from "./start.tsx";
import { UpNext } from "./up-next.tsx";
import { YourSongs } from "./your-songs.tsx";

export function App({ page }: { page: Page }) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => page.watch(() => draw(undefined)), [page]);

  const { lib, listening, own, playing, songs, view } = page;
  // The visitor's own pages change their heading by themselves, so the window takes its title from there.
  useLayoutEffect(() => {
    const title = view.at === "song" ? view.song.facts.title : view.at === "list" ? view.title : view.at === "my" || view.at === "shared" ? document.getElementById("title")?.textContent : "";
    document.title = title ? `${title} | ${NAME}` : NAME;
  });
  useKeys(page);

  // After a choice: up to the song or the new cards, and the reading position with it. Never without a choice.
  useLayoutEffect(() => {
    const { at, count } = page.look;
    if (!count) return;
    const place = document.getElementById(at === "cards" ? "next" : "title");
    if (at === "cards") place?.scrollIntoView();
    else scrollTo(0, at);
    place?.focus({ preventScroll: true });
  }, [page.look.count]);

  const start = view.at === "start";
  return (
    <>
      <header class={start ? "top start" : "top"}>
        <a class="brand" {...page.link("/")}><Brand /></a>
        {start && <h1 id="title" tabIndex={-1}><Sentences text={LINE} /></h1>}
        <Search page={page} />
        <Yours {...page.link(myPage("songs"))} here={view.at === "my"} />
      </header>
      <main>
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
        ) : view.at === "my" ? (
          lib && own && <MyPage page={page} lib={lib} own={own} what={view.what} />
        ) : view.at === "shared" ? (
          lib && own && <SharedList page={page} lib={lib} own={own} />
        ) : songs !== "failed" && <p class="notice" role="status">{view.chart ? "Looking for this song…" : "Loading songs…"}</p>}
      </main>
      <Foot apart={listening?.open} />
      {page.panel && <Panel key={page.panel.row} page={page} song={page.panel} />}
      {lib && listening?.listed && <UpNext page={page} lib={lib} listening={listening} />}
      {listening && playing && <Dock page={page} listening={listening} song={playing} />}
      {own?.asks && <Keep own={own} />}
      <KeysHelp />
    </>
  );
}

/** What the visitor keeps on this device. Each page has one <h1 id="title" tabIndex={-1}>: the reading position goes there, and the window is named after it. */
function MyPage({ what, ...all }: { page: Page; lib: Library; own: Own; what: My }) {
  if (what === "songs") return <YourSongs {...all} />;
  if (what === "likes" || what === "lately") return <SavedSongs key={what} {...all} what={what} />;
  if (what === "numbers") return <Numbers {...all} />;
  return what.startsWith("mix-") ? <MixPage key={what} {...all} number={numberOf(what)} /> : <OwnListPage key={what} {...all} id={numberOf(what)} />;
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

/** Quietly at the end of the top row, on every page: the way to what the visitor keeps on this device. In two lines on phones, like the name of the site. */
export const Yours = ({ here = false, ...link }: { href: string; onClick?: (e: MouseEvent) => void; here?: boolean }) => (
  <a class="yours" {...link} aria-current={here ? "page" : undefined}><span>Your</span> <span>songs</span></a>
);

/** apart: a song plays in the dock, and it would end if this page went. So our other pages open in a tab of their own. */
export const Foot = ({ apart = false }: { apart?: boolean | undefined }) => {
  const target = apart ? "_blank" : undefined;
  return (
    <footer class="foot">
      <nav aria-label="Pages of this site"><a href="/about" target={target}>About</a> <a href="/privacy" target={target}>Privacy</a> <a href="/terms" target={target}>Terms</a></nav>
      <p>{FULL ? "Free. No login, no adverts of our own." : "Free. No login, no adverts."}</p>
    </footer>
  );
};

/** Each sentence on lines of its own. */
const Sentences = ({ text }: { text: string }) => <>{text.match(/[^.]+\.?/g)?.map((s, i) => <Fragment key={s}>{i > 0 && " "}<span>{s.trim()}</span></Fragment>)}</>;
