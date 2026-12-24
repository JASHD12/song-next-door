// The usual app under "Your songs". A file of its own, because only the visitor's own pages need it: the panel's half is in usual.tsx.
import { useRef, useState } from "preact/hooks";
import type { Own } from "./mine.ts";
import { FULL } from "./settings.ts";
import { APPS, LASTS } from "./usual.tsx";

/**
 * Under "Your songs": says what is chosen, and takes it back. Nothing without a choice, because that page of a site without full songs
 * names no other service by itself.
 */
export function Chosen({ own }: { own: Own }) {
  const [undone, undo] = useState(false);
  const words = useRef<HTMLParagraphElement>(null);
  const { usual = "" } = own.mine;
  const app = APPS.includes(usual) ? usual : "";
  if (!app && !undone) return null;
  return (
    <section class="chosen" aria-labelledby="chosen">
      <h2 id="chosen">Your music app</h2>
      <p ref={words} tabIndex={-1}>
        {app ? <>“Full song” opens {app}. You can choose another one behind “More” (⋯) on any song.{!own.stored && LASTS}</> : FULL ? "“Full song” plays here again, or asks you." : "“Full song” asks you each time again."}
      </p>
      {/* The button goes with the choice, so the reading position goes to the words, which are then read aloud */}
      {app && <button type="button" class="button" onClick={() => { undo(true); own.setUsual(""); words.current?.focus(); }}>{FULL ? "Play here, or ask me" : "Ask me each time"}</button>}
    </section>
  );
}
