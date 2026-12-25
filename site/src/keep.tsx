// The question that comes with the first like, list or other thing worth keeping: may it stay on this device? Whatever the answer is, what was
// tapped counts at once. The question stands at the bottom of the window, above the dock, and leaves the page in use. While a sheet is open it
// waits: see the style sheet.
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Own } from "./mine.ts";

const QUESTION = 'Your likes, lists and latest songs then stay in this browser, never reach us, and can be deleted under "Your songs".';
/** For browsers that let nobody store anything, or have no room left */
const REFUSED = ["Your browser does not let us keep this", "Everything works, but it is gone when you close this page."];

/** Shown while own.asks is true. */
export function Keep({ own }: { own: Own }) {
  const box = useRef<HTMLElement>(null);
  /** Where the visitor was when the question came */
  const from = useRef<Element | null>(null);

  // It does not take the reading position away from what was tapped. But it stands at the end of the page, and with the keyboard that is far.
  // So the first Tab leads to it, and the last one from there on goes on where the visitor was.
  // Only that once. Whoever comes to it later, at the end of the page, leaves it as every other part: Tab must lead out of the page too.
  useLayoutEffect(() => {
    from.current = document.activeElement;
    let been = false, led = false;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || document.querySelector("dialog[open]")) return;
      const { activeElement: at, body } = document;
      const buttons = [...(box.current?.querySelectorAll("button") ?? [])];
      if (!box.current?.contains(at)) {
        if (been || e.shiftKey) return;
        [from.current, been, led] = [at, true, true];
        buttons[0]?.focus();
        e.preventDefault();
      } else if (led && at === (e.shiftKey ? buttons[0] : buttons.at(-1)) && from.current?.isConnected && from.current !== body) {
        led = false;
        (from.current as HTMLElement).focus();
        if (e.shiftKey) e.preventDefault(); // otherwise the browser itself goes one further from there
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  // How high it is: the page keeps so much free for it, whatever the size of the letters.
  useLayoutEffect(() => {
    const { classList, style } = document.documentElement;
    classList.add("asked-to-keep"); // for the style sheet, as "docked" in dock.tsx
    const measure = () => style.setProperty("--keep", `${box.current?.offsetHeight ?? 0}px`);
    const watch = new ResizeObserver(measure);
    measure();
    if (box.current) watch.observe(box.current);
    return () => {
      watch.disconnect();
      classList.remove("asked-to-keep");
      style.removeProperty("--keep");
    };
  }, []);

  const answer = (yes: boolean) => {
    const inside = box.current?.contains(document.activeElement);
    own.answer(yes);
    if (own.asks || !inside) return; // asks: the browser has refused, and these words say so in the same place
    const place = from.current?.isConnected && from.current !== document.body ? (from.current as HTMLElement) : document.getElementById("title");
    place?.focus({ preventScroll: true });
  };

  const phone = matchMedia("(pointer: coarse) and (max-width: 43.99rem)").matches;
  const [heading, text] = own.refused ? REFUSED : [`Keep this on your ${phone ? "phone" : "device"}?`, QUESTION];
  const answers: [says: string, yes: boolean][] = own.refused ? [["OK", false]] : [["Yes, keep it", true], ["No, only for now", false]];
  return (
    <section class="keep" aria-labelledby="keep" ref={box}>
      {/* Read aloud when it comes, because the reading position stays where it was */}
      <div role="alert">
        <h2 id="keep">{heading}</h2>
        <p>{text}</p>
      </div>
      <div class="answers">
        {answers.map(([says, yes], i) => <button key={i} type="button" class="button" onClick={() => answer(yes)}>{says}</button>)}
      </div>
    </section>
  );
}
