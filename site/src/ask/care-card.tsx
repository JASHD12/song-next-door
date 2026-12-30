// The help card: ask/danger.ts says when, ask/care.ts has all of its words. It stands on "Ask for a song" in the place of songs, and above the results of
// the usual search. The search loads this file for everybody who has typed something, and not only when the words are such: else the request itself would tell our server.
import { useState } from "preact/hooks";
import { CARE } from "./care.ts";
import type { Tongue } from "./danger.ts";
import "./care.css";

export { CARE };
export { careIn } from "./care-in.ts";

/** song: the visitor says that they meant a song */
export function CareCard({ first, id, song, small = false }: { first: Tongue; id: string; song: () => void; small?: boolean }) {
  const [tongue, say] = useState(first), other = tongue === "en" ? "hi" : "en", { says, helps, meant, other: change } = CARE[tongue];
  return (
    <div id={id} class={small ? "care small" : "told-first care"} tabIndex={-1} role="region" aria-labelledby={`${id}-says`} lang={tongue}>
      <p id={`${id}-says`}>{says}</p>
      <ul>{helps.map(({ before, link, to, after }) => <li key={to}>{before}<a href={to} {...(to.startsWith("tel:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{link}</a>{after}</li>)}</ul>
      <div class="steps">
        <button type="button" class="button" onClick={song}>{meant}</button>
        <button type="button" class="button" lang={other} onClick={() => say(other)}>{change}</button>
      </div>
    </div>
  );
}
