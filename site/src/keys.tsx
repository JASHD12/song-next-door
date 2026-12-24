// Keys for people with a keyboard, the panel that explains them, and the way to that panel at the end of the page.
// Keys that work without Ctrl need a switch (WCAG 2.1.4): people who speak to their computer, or whose hand slips, set them off by mistake.
import { useEffect, useLayoutEffect, useRef } from "preact/hooks";
import type { Page } from "./page.ts";
import { FULL } from "./settings.ts";
import { Sheet } from "./sheet.tsx";

interface Key {
  /** As keyOf() names them. All of them do the same */
  keys: string[];
  /** What the help says about it */
  says: string;
  /** Can it do anything now? If not, the browser may have the key */
  now(page: Page): boolean;
  does(page: Page): void;
  /** For the song in the dock: a site without full songs does not have this key */
  dock?: true;
  /** About the page behind a panel, so it makes no sense in one */
  behind?: true;
}

const always = () => true;
/** A full song plays, or waits. Not while the visitor still reads the notice */
const plays = ({ listening }: Page) => Boolean(listening?.open && !listening.asks);

/**
 * Closes the panel that is open in the browser's own way, which gives the reading position back to where it was. The browser tells the
 * panel a moment later. By then the next one may be open, and would be closed in its place: so the panel hears it at once.
 */
function shut(): void {
  const panel = document.querySelector<HTMLDialogElement>("dialog.panel[open]");
  panel?.close();
  panel?.dispatchEvent(new Event("close"));
}

/** In the order of the help, which is made from this list. So it cannot promise anything else than what happens. */
const KEYS: Key[] = [
  {
    keys: ["/"], says: "Search", now: always,
    does() {
      shut();
      const box = document.getElementById("q") as HTMLInputElement | null;
      box?.focus();
      box?.select();
    },
  },
  {
    keys: ["l"], says: "Like the song on screen, or undo that", behind: true, now: ({ own, view }) => Boolean(own) && view.at === "song",
    does(page) {
      if (page.view.at === "song") page.keyed = page.view.song.id;
      page.likeHere();
    },
  },
  {
    // As long as the button "Five more" is there, or "Try again" in its place
    keys: ["f"], says: "Five more songs", behind: true, now: ({ cards, lib, street, view }) => Boolean(lib) && view.at === "song" && (street === "failed" || (street === "open" && cards.length > 0)),
    does: (page) => page.more(),
  },
  { keys: ["k", " "], says: "Pause the full song, or go on", dock: true, now: plays, does: ({ listening }) => listening?.toggle() },
  { keys: ["n"], says: "Next full song", dock: true, now: plays, does: ({ listening }) => listening?.next() },
  { keys: ["p"], says: "Back to the start, or to the song before", dock: true, now: plays, does: ({ listening }) => listening?.back() },
  {
    keys: ["q"], says: "Open or close “Up next”", dock: true, now: plays,
    does(page) {
      const open = !page.listening?.listed;
      shut();
      page.upNext(open);
    },
  },
  {
    keys: ["?"], says: "Open or close this list", now: always,
    does(page) {
      const open = !page.helps;
      shut();
      page.help(open);
    },
  },
];

/** The keys that make sense on a site with or without full songs */
export const keysOf = (full: boolean): Key[] => KEYS.filter(({ dock }) => full || !dock);

/** Where letters are typed, or lead to an entry of a list */
const TYPES = "input, textarea, select, [contenteditable]";
/**
 * What the space bar presses or scrolls, once the visitor has gone there with the keyboard. Not a button that was only clicked with the mouse:
 * it shows no frame, so nobody expects the next song when they want to pause this one. Safari does not even give it the focus.
 */
const PRESSED = ":is(a, button, summary, audio, video, [tabindex='0']):focus-visible";

type Press = Pick<KeyboardEvent, "altKey" | "code" | "ctrlKey" | "defaultPrevented" | "getModifierState" | "isComposing" | "key" | "metaKey" | "shiftKey" | "target">;

/**
 * Which key was pressed: a small letter, "/", "?" or " ". "" for none that may do anything: while somebody types, together with
 * Ctrl, Alt or Meta, or when another part of the page has used it already. While YouTube's player has the focus, its own page gets
 * every key, and none comes here.
 */
export function keyOf(e: Press): string {
  const within = (parts: string) => Boolean((e.target as Element | null)?.closest?.(parts));
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.getModifierState("AltGraph") || within(`${TYPES}, iframe`)) return "";
  if (e.key === " ") return e.shiftKey || within(PRESSED) ? "" : " ";
  if (/^[!-~]$/.test(e.key)) return e.key.toLowerCase();
  if (e.key?.length !== 1) return ""; // "Tab" and the like, and what browsers send when they fill in a form by themselves
  // A keyboard that is set to Hindi or Tamil letters: then the place of the key counts, which has a Latin letter too.
  if (e.code === "Slash") return e.shiftKey ? "?" : "/";
  return (/^Key([A-Z])$/.exec(e.code)?.[1] ?? "").toLowerCase();
}

/** Does what this key stands for. true: it was one of ours, so the browser leaves it alone. */
function press(page: Page, e: KeyboardEvent): boolean {
  if (page.own?.mine.keys === false) return false; // switched off, all of them
  const name = keyOf(e);
  const key = keysOf(FULL).find(({ keys }) => keys.includes(name));
  if (!key?.now(page)) return false;
  // A panel that locks the page locks the keys too. Only the help goes with its own key.
  if (document.querySelector("dialog:modal") && !(name === "?" && page.helps)) return false;
  if (key.behind && !page.helps && (e.target as Element).closest?.("dialog")) return false;
  if (!e.repeat) key.does(page); // held down, it counts once
  return true;
}

export function useKeys(page: Page): void {
  useEffect(() => {
    // Some browsers press a button only when the space bar comes up again. If it has paused the song, it must not do that too.
    let spent = false;
    const down = (e: KeyboardEvent) => {
      const ours = press(page, e);
      if (e.key === " ") spent = ours;
      if (ours) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { if (e.key === " " && spent) e.preventDefault(); };
    document.addEventListener("keydown", down);
    document.addEventListener("keyup", up);
    return () => {
      document.removeEventListener("keydown", down);
      document.removeEventListener("keyup", up);
    };
  }, [page]);
}

/** What stands on a key, and how a screen reader says it: most of them pass over a lone "?" without a word */
const FACE: Record<string, [shown: string, said?: string]> = { " ": ["Space"], "/": ["/", "Slash"], "?": ["?", "Question mark"] };

function Face({ name }: { name: string }) {
  const [shown, said] = FACE[name] ?? [name.toUpperCase()];
  return <kbd>{said ? <><span aria-hidden="true">{shown}</span><span class="unseen">{said}</span></> : shown}</kbd>;
}

/** The panel with all keys. */
export const KeysHelp = ({ page }: { page: Page }) => (page.helps ? <Help page={page} /> : null);

function Help({ page }: { page: Page }) {
  const { listening, look, own, panel } = page;
  const beside = listening?.open ?? false;
  const on = own?.mine.keys !== false;
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);

  // Like every panel it makes room for the next one, and goes with the page on which it was opened, and with the dock.
  const from = useRef({ beside, count: look.count });
  useLayoutEffect(() => {
    if (panel || listening?.listed || beside !== from.current.beside || look.count !== from.current.count) page.help(false);
  });

  return (
    <Sheet beside={beside} class="keys" labelledby="keys" gone={() => page.help(false)}>
      {(close) => (
        <>
          <div class="head">
            <h2 id="keys" tabIndex={-1} ref={heading}>Keyboard</h2>
            <button type="button" onClick={close}>Close</button>
          </div>
          {/* Before the list: beside the dock the panel is low, and this must be in sight */}
          <button type="button" class="check" role="switch" aria-checked={on} aria-describedby="keys-off" onClick={() => own?.setKeys(!on)}><span class="box" /> Use these keys</button>
          <p id="keys-off" class="hint">{on ? "They do nothing while you type." : "They are off. “Keyboard” at the end of the page opens this list."}</p>
          <dl>
            {keysOf(FULL).map(({ keys, says }) => (
              <div key={says}>
                <dt>{keys.map((name, i) => <span key={name}>{i > 0 && " or "}<Face name={name} /></span>)}</dt>
                <dd>{says}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Sheet>
  );
}

/**
 * The way to the help, for people with a real keyboard. The build draws it for everybody, and the style sheet hides it from the others:
 * so the first page is the same everywhere. Whoever has switched the keys off always sees it, because there is no other way back.
 */
export function KeysLink({ page }: { page: Page }) {
  const { keyed, own, songs, view } = page;
  const off = songs === "open" && own?.mine.keys === false;
  // Whoever cannot see the button "Like" change hears it: the reading position may be anywhere.
  const said = view.at === "song" && view.song.id === keyed ? (page.likes(keyed) ? "Liked" : "Not liked any more") : "";
  return (
    <>
      <button type="button" class={off ? "to-keys off" : "to-keys"} aria-haspopup="dialog" onClick={() => page.help(true)}>Keyboard</button>
      <span class="unseen" role="status">{said}</span>
    </>
  );
}
