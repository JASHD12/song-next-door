// "Singers next door", under the songs of a singer, and "Films next door" under those of a film: a row of tiles that leads on.
// Which ones belong together, and why, says related.ts.
import type { RefObject } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Art, letterOf } from "./art.tsx";
import { filmList, singerList } from "./address.ts";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { related, seedsOf, type Whose } from "./related.ts";
import { Shelf } from "./shelf.tsx";

/** So many tiles have their room before we know them. Hardly any singer or film has fewer */
const HOUSES = [0, 1, 2, 3, 4, 5, 6, 7];
/** So far below the window is near enough, in pixels */
const NEAR = 600;
/** After so many milliseconds what the songs themselves say has to do */
const PATIENCE = 5000;

/**
 * what: whose list this is, for as long as it is on screen. Its files, up to eight of about 30 KB, are loaded when the visitor comes near the end
 * of the list. Until then, and until they are here, the tiles stand empty, so that nothing moves when their names come, nor on the way back.
 */
export function Related({ page, lib, what }: { page: Page; lib: Library; what: Whose }) {
  const place = useRef<HTMLDivElement>(null);
  const near = useNear(place);
  const seeds = useMemo(() => seedsOf(lib, what), []);
  // On the way back the files are here already. Then the houses are there at once.
  const [here, come] = useState(() => seeds.every((row) => lib.shop.next.has(row)));
  useEffect(() => {
    if (near && !here) void Promise.race([page.fetched(seeds), new Promise((done) => setTimeout(done, PATIENCE))]).then(() => come(true));
  }, [near]);
  // Worked out once: a song of the chart that comes later does not change the houses.
  const found = useMemo(() => {
    const all = here ? related(lib, what) : null;
    // Each in the colour and with the pattern of its best-known song, as on its own page
    const songs = page.painted(all?.map(({ of }) => lib.shop.rowOf.get(of) ?? 0) ?? []);
    return all?.map((one, i) => ({ ...one, colour: songs[i]?.colour ?? 0, year: songs[i]?.facts.year ?? 0, id: one.of }));
  }, [here]);

  if (found?.length === 0) return null;
  const singer = "singer" in what;
  const title = singer ? "Singers next door" : lib.file.films[lib.shop.song(seeds[0] ?? 0).film]?.[1] === 1 ? "Films next door" : "Films and albums next door";
  return (
    <div class="nearby" ref={place}>
      <Shelf id="nearby" title={title} kind="kin">
        {found?.map(({ name, of, songs, because, colour, year, id }) => (
          <li key={name}>
            <a {...page.link(singer ? singerList(name) : filmList(name, of))}>
              <Art colour={colour} year={year} id={id} form={singer ? "round" : ""}>{letterOf(name)}</Art>
              <span><span class="name">{name}</span>{" "}
                {because && <span class="why">{because}</span>}{" "}
                <span class="many">{songs === 1 ? "1 song" : `${songs} songs`}</span></span>
            </a>
          </li>
        )) ?? HOUSES.map((n) => <li key={n} class="empty" aria-hidden="true">{n === 0 && near && "Looking next door…"}</li>)}
      </Shelf>
    </div>
  );
}

/** Is this part of the page in the window, or will it be soon? Once true it stays true. */
function useNear(place: RefObject<HTMLElement | null>): boolean {
  const [near, come] = useState(false);
  useEffect(() => {
    const part = place.current;
    if (!part || near) return;
    if (typeof IntersectionObserver === "function") {
      const eye = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) come(true); }, { rootMargin: `${NEAR}px 0px` });
      eye.observe(part);
      return () => eye.disconnect();
    }
    const look = () => { if (part.getBoundingClientRect().top < innerHeight + NEAR) come(true); };
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, [near]);
  return near;
}
