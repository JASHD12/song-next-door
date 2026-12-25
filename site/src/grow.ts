// The tile that was tapped grows into the stage of its page. Only where the browser can do that by itself (Chrome from 111, Safari from 18), and
// only for people who have not switched movement off. How long it takes stands in style.css.

/** What grows, on both pages: a cover or our own tile */
const TILE = ".cover, .art";

/** Does change, which must be done with the page when it returns, except for the drawing. */
export function grow(tapped: Element, change: () => void): void {
  // While it runs, the browser shows a picture of the old page over everything, also over YouTube's player, and nothing may ever lie there
  if (document.querySelector(".dock") || !("startViewTransition" in document) || !matchMedia("(prefers-reduced-motion: no-preference)").matches) return change();
  const name = (tile: Element | null | undefined, text: string) => { if (tile instanceof HTMLElement) tile.style.viewTransitionName = text; };
  const from = tapped.querySelector(TILE) ?? tapped.closest("li, .card")?.querySelector(TILE);
  let to: Element | null = null;
  name(from, "tile");
  const moving = document.startViewTransition(async () => {
    name(from, "");
    change();
    await new Promise((done) => setTimeout(done)); // until then the page is drawn
    to = document.querySelector(".song .cover");
    name(to, "tile");
  });
  // Whoever taps again does not wait for the end of it. The browser gives such a tap to the whole page, so it is passed on to what lies under the finger.
  const over = new AbortController();
  const { signal } = over;
  addEventListener("pointerdown", () => moving.skipTransition(), { signal });
  addEventListener("keydown", () => moving.skipTransition(), { signal });
  addEventListener("click", ({ target, clientX, clientY }) => {
    if (target === document.documentElement) document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("a, button, input")?.click();
  }, { signal });
  moving.finished.catch(() => { /* skipped */ }).finally(() => {
    name(to, "");
    setTimeout(() => over.abort(), 400); // the click comes after the finger has gone up
  });
}
