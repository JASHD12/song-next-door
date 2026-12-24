// The whole page. index.html holds the same header and board as text, so that something is there before this script is.
import { useLayoutEffect, useReducer } from "preact/hooks";
import { Cards } from "./cards.tsx";
import { Dock } from "./dock.tsx";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { Panel } from "./panel.tsx";
import { Search } from "./search-box.tsx";
import { FULL, LINE, NAME } from "./settings.ts";
import { SongOnScreen } from "./song.tsx";
import { Start } from "./start.tsx";
import { UpNext } from "./up-next.tsx";
import { factsOf } from "./words.ts";

export function App({ page }: { page: Page }) {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => page.watch(() => draw(undefined)), [page]);

  const { lib, listening, songs, view } = page;
  const title = lib && view.at === "song" ? factsOf(lib, view.row).title : "";
  useLayoutEffect(() => { document.title = title ? `${title} | ${NAME}` : NAME; }, [title]);

  // After a choice: up to the song or the new cards, and the reading position with it. Never without a choice.
  useLayoutEffect(() => {
    const { at, count } = page.look;
    if (!count) return;
    const place = document.getElementById(at === "cards" ? "next" : "title");
    if (at === "cards") place?.scrollIntoView();
    else scrollTo(0, at === "list" ? page.startAt : 0);
    place?.focus({ preventScroll: true });
  }, [page.look.count]);

  // A link of this site in the same tab would end the song in the dock.
  const tab = listening?.open ? "_blank" : undefined;
  return (
    <>
      <header class="top">
        <a class="brand" href="/" onClick={(e) => { if (!e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); page.home(); } }}>{NAME}</a>
        <Search page={page} />
      </header>
      <main>
        {lib && view.at === "song" ? (
          <>
            <SongOnScreen key={view.row} page={page} lib={lib} row={view.row} />
            <Cards page={page} lib={lib} />
          </>
        ) : (
          <>
            <section class="board"><h1 id="title" class="poster line-of-site" tabIndex={-1}><Sentences text={LINE} /></h1></section>
            <Below page={page} songs={songs} lib={lib} waiting={view.at === "waiting"} gone={view.at === "start" && view.gone} />
          </>
        )}
      </main>
      <footer class="foot">
        <nav aria-label="Pages of this site"><a href="/about" target={tab}>About</a> <a href="/privacy" target={tab}>Privacy</a> <a href="/terms" target={tab}>Terms</a></nav>
        <p>{FULL ? "Free. No login, no adverts of our own." : "Free. No login, no adverts."}</p>
      </footer>
      {lib && page.panel !== null && <Panel key={page.panel} page={page} lib={lib} row={page.panel} />}
      {lib && listening?.listed && <UpNext page={page} lib={lib} listening={listening} />}
      {lib && listening && listening.row !== null && <Dock page={page} lib={lib} listening={listening} row={listening.row} />}
    </>
  );
}

/** Each sentence on lines of its own. */
const Sentences = ({ text }: { text: string }) => <>{text.match(/[^.]+\.?/g)?.map((s, i) => <>{i > 0 && " "}<span>{s.trim()}</span></>)}</>;

/** Under the board while no song is on screen. */
function Below({ page, songs, lib, waiting, gone }: { page: Page; songs: Page["songs"]; lib: Library | null; waiting: boolean; gone: boolean }) {
  if (songs === "failed") {
    return (
      <div class="notice" role="alert">
        <p>Could not load the songs. Check your connection.</p>
        <button type="button" class="button strong" onClick={() => void page.load(true)}>Try again</button>
      </div>
    );
  }
  if (!lib || songs === "loading") return <p class="notice" role="status">Loading songs…</p>;
  if (waiting) return <p class="notice" role="status">Looking for this song…</p>;
  return (
    <>
      {gone && <p class="notice" role="alert">We don't have this song any more.</p>}
      <Start page={page} lib={lib} />
    </>
  );
}
