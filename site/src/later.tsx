// Pages in files of their own, because most visits never open them: own-pages.tsx with the visitor's own ones, and one file for each larger feature.
// A file comes with the first of its pages that is opened.
import { useEffect, useRef, useState } from "preact/hooks";
import type { OwnPages as Pages } from "./own-pages.tsx";

type Draws = typeof Pages;
const pair = () => import("./pair.tsx").then((file) => file.Pair);
/** The files, by the page that needs them: see My in address.ts. All others are in "own" */
const FILES: Record<string, () => Promise<Draws>> = {
  own: () => import("./own-pages.tsx").then((file) => file.OwnPages),
  blend: pair,
  way: pair,
};
const fileOf = (what: string) => (what in FILES ? what : "own");
const here = new Map<string, Draws>();
const coming = new Map<string, Promise<void>>();

/** Loads the file of a page once, unless loading failed. */
export function ownPages(what = ""): Promise<void> {
  const name = fileOf(what);
  let file = coming.get(name);
  if (!file) {
    coming.set(name, (file = FILES[name]!().then((draws) => { here.set(name, draws); })));
    file.catch(() => coming.delete(name));
  }
  return file;
}

/** Is this script itself still on our server? 200: yes. 404: no, so the site has a new version since the page was opened. 0: the server does not answer */
const online = (): Promise<number> => fetch(import.meta.url, { method: "HEAD", cache: "no-store" }).then(({ status }) => status, () => 0);

/**
 * The file did not come. If a new version of the site has taken its place, the page loads itself anew, but only once.
 * busy: a song plays, or there are likes and lists that nobody has allowed us to keep. They would be gone, so the visitor decides.
 * tapped: "Try again" did not help either. Then that is right in any case, because some browsers remember that a file was not there.
 * Returns false if it stays.
 */
async function anew(busy: boolean, tapped: boolean): Promise<boolean> {
  const status = await online();
  const step = history.state as { anew?: boolean } | null; // stays when the page is loaded anew
  if (tapped ? status !== 200 && status !== 404 : status !== 404 || busy || step?.anew) return false;
  history.replaceState({ ...step, anew: true }, "");
  location.reload();
  return true;
}

export function OwnPages(all: Parameters<Draws>[0]) {
  const { page, own, view } = all;
  const what = view.at === "my" ? view.what : "";
  const [failed, fail] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  const load = (tapped: boolean) => {
    ownPages(what).then(
      // The visitor may have gone on meanwhile, to another page or into the search box.
      () => place.current && page.arrived(document.activeElement === place.current),
      async () => {
        const busy = page.listening?.open || (!own.stored && own.mine.likes.length + own.mine.lists.length > 0);
        if (place.current && !(await anew(busy, tapped))) fail(true);
      },
    );
  };
  // Also when the file came just after this was drawn: then nothing else would draw the page again. And once more when the next page needs another file.
  useEffect(() => { if (place.current) load(false); }, [fileOf(what)]);

  const Here = here.get(fileOf(what));
  // Pages with a file of their own read what stands in the address when they begin. So they begin anew with every step to them
  if (Here) return <Here key={fileOf(what) === "own" ? 0 : page.look.count} {...all} />;
  return (
    <div class="notice" id="title" tabIndex={-1} role="status" ref={place}>
      {failed ? (
        <>
          <p>Could not load this page. Check your connection.</p>
          <button type="button" class="button strong" onClick={() => { place.current?.focus(); fail(false); load(true); }}>Try again</button>
        </>
      ) : <p>One moment…</p>}
    </div>
  );
}
