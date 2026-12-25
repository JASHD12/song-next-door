// On the start view: going on where the visitor stopped the last time. Only for those who have said yes to the question in keep.tsx.
import { useRef, useState } from "preact/hooks";
import { playText, queueAgain } from "./going-on.ts";
import type { Library } from "./library.ts";
import { type Own, rowsOf } from "./mine.ts";
import type { Page } from "./page.ts";
import { EMPTY, playing } from "./queue.ts";
import { FULL } from "./settings.ts";
import { Row } from "./song.tsx";
import { Letter } from "./start.tsx";
import { shortFacts } from "./words.ts";

/** Its room, until the songs are open: with words of the same length that nobody sees. Only for those who stopped somewhere: see theme.js */
export const Room = () => (
  <div class="going wait" aria-hidden="true">
    <h2>Where you stopped</h2>
    <div>
      <span class="line"><span class="number" /><span><span class="name">Go on with a song</span> <span class="facts">A film, a singer</span></span></span>
      <p>{FULL && <span class="button strong">Play it, and 2 more songs</span>}<span class="button">Not now</span></p>
    </div>
  </div>
);

/** Shows nothing if there is nothing to go on with. It comes after the first render, so it stands below what is there. */
export function GoingOn({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const { listening } = page;
  const box = useRef<HTMLElement>(null);
  // As it is when this view comes. What the visitor does here does not change it, so nothing moves until they say "Not now".
  const [left, set] = useState(() => {
    const queue = listening && page.stopped?.queue; // without full songs there is no word about a queue
    const visit = page.stopped?.visit;
    const first = queue && playing(queueAgain(queue, (id) => lib.shop.rowOf.get(id)) ?? EMPTY);
    const row = first?.row ?? (visit && !visit.quiet ? rowsOf(lib, visit.songs).at(-1) : undefined);
    const [song] = row === undefined ? [] : page.painted([row]);
    return song && { song, queue, visit };
  });
  if (!left || own.mine.may !== "yes") return null; // deleted, perhaps in another tab
  const { song, queue } = left;
  const { facts } = song;
  const link = page.link(song.page);
  /** With those songs that can play. Which ones have a video we only learn after the page is there, so until then the button is not to be seen. */
  const again = queue && queueAgain(queue, (id) => {
    const row = lib.shop.rowOf.get(id);
    return row !== undefined && (!listening?.videos || listening.videoOf(row)) ? row : undefined;
  });
  const off = !listening?.videos || !again;
  const notNow = () => {
    // The reading position goes to what stands there next.
    (box.current?.nextElementSibling ?? box.current?.previousElementSibling)?.querySelector("a")?.focus({ preventScroll: true });
    set(undefined);
    page.notNow();
  };
  return (
    <section class="going" aria-labelledby="going" ref={box}>
      <h2 id="going">Where you stopped</h2>
      <div>
        <a class="line" href={link.href} onClick={(e) => { page.resume(left.visit); link.onClick(e); }}>
          <Letter title={facts.title} colour={song.colour} />
          <span><span class="name">Go on with {facts.title}</span> <span class="facts"><Row facts={shortFacts(facts)} explicit={facts.explicit} /></span></span>
        </a>
        <p>
          {queue && (
            <button type="button" class={`button strong ${off ? "early" : ""}`} aria-disabled={listening?.open ? "true" : undefined} onClick={() => {
              if (!again || listening?.open) return;
              page.resume(left.visit);
              page.goOn(again);
            }}>{again ? playText(again, song.row) : "Play it"}</button>
          )}
          <button type="button" class="button" onClick={notNow}>Not now</button>
        </p>
      </div>
    </section>
  );
}
