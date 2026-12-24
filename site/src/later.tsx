// The visitor's own pages are in a file of their own, own-pages.tsx, because most visits never open them. It comes with the first one that is opened.
import { useEffect, useRef, useState } from "preact/hooks";
import type { OwnPages as Pages } from "./own-pages.tsx";

let here: typeof Pages | null = null;
let coming: Promise<void> | null = null;

/** Loads the file once, unless loading failed. */
export function ownPages(): Promise<void> {
  coming ??= import("./own-pages.tsx").then((file) => { here = file.OwnPages; });
  coming.catch(() => { coming = null; });
  return coming;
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

export function OwnPages(all: Parameters<typeof Pages>[0]) {
  const { page, own } = all;
  const [failed, fail] = useState(false);
  const place = useRef<HTMLDivElement>(null);
  const load = (tapped: boolean) => {
    ownPages().then(
      // The visitor may have gone on meanwhile, to another page or into the search box.
      () => place.current && page.arrived(document.activeElement === place.current),
      async () => {
        const busy = page.listening?.open || (!own.stored && own.mine.likes.length + own.mine.lists.length > 0);
        if (place.current && !(await anew(busy, tapped))) fail(true);
      },
    );
  };
  // Also when the file came just after this was drawn: then nothing else would draw the page again.
  useEffect(() => { if (place.current) load(false); }, []);

  const Here = here;
  if (Here) return <Here {...all} />;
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
