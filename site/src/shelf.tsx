// A row of tiles that scrolls sideways, with the next one peeking in. The page itself never does. With a finger, a touchpad, the keyboard
// (Tab brings the next tile in sight) and two arrows, for people with a mouse.
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

interface Props {
  /** For the heading. Each shelf of a page needs its own */
  id: string;
  title: ComponentChildren;
  /** The list that the shelf is taken from: page.link(address). Then the heading leads there */
  to?: { href: string; onClick: (e: MouseEvent) => void } | undefined;
  /** One quiet line below the heading */
  says?: ComponentChildren;
  /** What kind of tiles: a class for the row, see "Shelf" in style.css */
  kind?: string;
  /** The <li> of the tiles */
  children: ComponentChildren;
}

export function Shelf({ id, title, to, says, kind = "", children }: Props) {
  const row = useRef<HTMLUListElement>(null);
  /** Is there more to the left, and to the right? Nothing before the first look, because the build knows no widths */
  const [[left, right], set] = useState([false, false]);
  useEffect(() => {
    const ul = row.current;
    if (!ul) return;
    const look = () => set((was) => {
      const now: [boolean, boolean] = [ul.scrollLeft > 4, ul.scrollLeft + ul.clientWidth < ul.scrollWidth - 4];
      return was[0] === now[0] && was[1] === now[1] ? was : now;
    });
    look();
    const watch = new ResizeObserver(look);
    watch.observe(ul);
    ul.addEventListener("scroll", look, { passive: true });
    return () => {
      watch.disconnect();
      ul.removeEventListener("scroll", look);
    };
  }, []);
  const go = (way: 1 | -1) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: matchMedia("(prefers-reduced-motion: no-preference)").matches ? "smooth" : "auto" });
  const arrow = (way: 1 | -1, more: boolean, name: string) => (
    <button type="button" class={way < 0 ? "back" : ""} aria-label={name} aria-describedby={id} aria-disabled={more ? undefined : "true"} onClick={() => { if (more) go(way); }}><Chevron /></button>
  );
  return (
    <section class="shelf" aria-labelledby={id}>
      <div class="head">
        <div>
          <h2 id={id}>{to ? <a {...to}>{title}<Chevron /></a> : title}</h2>
          {says && <p>{says}</p>}
        </div>
        {(left || right) && <div class="arrows">{arrow(-1, left, "Back")}{arrow(1, right, "Further")}</div>}
      </div>
      <ul class={`row ${kind}`} ref={row}>{children}</ul>
    </section>
  );
}

export const Chevron = () => <svg class="chevron" viewBox="0 0 24 24" width={20} height={20} aria-hidden="true"><path d="M9 4.500 16.500 12 9 19.500" /></svg>;
