// Which app "Full song" opens, chosen once. It names other services, so it may never stand on a card or panel with Apple's cover, clip or badge.
import { appLinks } from "./apps.ts";
import type { Own } from "./mine.ts";
import { FULL } from "./settings.ts";

/** The names that the panel has too */
export const APPS = appLinks("", "").map(([name]) => name);
export const LASTS = " Your choice lasts until you close this page.";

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
        Choose one, and full songs open there with one tap{FULL && ", instead of playing here"}. “More” (⋯) still shows all of them.
        {!own.stored && LASTS}
      </p>
    </div>
  );
}
