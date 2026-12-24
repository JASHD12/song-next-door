// Which app "Full song" opens, chosen once. It names other services, so it may never stand on a card or panel with Apple's cover, clip or badge.
import { useRef, useState } from "preact/hooks";
import { appLinks } from "./apps.ts";
import type { Own } from "./mine.ts";
import { FULL } from "./settings.ts";

/** The names that the panel has too */
const APPS = appLinks("", "").map(([name]) => name);
const LASTS = " Your choice lasts until you close this page.";

export function Usual({ own }: { own: Own }) {
  const { usual = "" } = own.mine;
  return (
    <div class="usual">
      <label for="usual">Which app do you use?</label>
      <select id="usual" aria-describedby="usual-says" value={APPS.includes(usual) ? usual : ""} onChange={(e) => own.setUsual(e.currentTarget.value)}>
        <option value="">{FULL ? "Play here, or ask me" : "Ask me each time"}</option>
        {APPS.map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
      <p id="usual-says">
        Choose one, and “Full song” opens it with one tap{FULL && ", instead of playing here"}. “More” (⋯) still shows all of them.
        {!own.stored && LASTS}
      </p>
    </div>
  );
}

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
