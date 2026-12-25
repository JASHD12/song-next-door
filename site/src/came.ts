// A link that takes songs along (along.ts) has them behind the #. As soon as our script runs, before it loads or draws anything, they leave the
// address, and with it the step of the browser's history. They wait here, in memory only, until the visitor says what should happen.
import { asked, myPage } from "./address.ts";
import { placed, standing } from "./folder.ts";

let code = "";
/** What a link has brought. "" for nothing */
export const cameWith = (): string => code;

/** Takes it out of the address. Its step remembers that something came: after a reload the page can say what has become of it. */
export function takeCode(): void {
  const what = asked(standing());
  if (!what || !("my" in what) || what.my !== "along") return;
  // Some programs write the # as %23. Then it is a part of what the browser asks our server for, and we cannot undo that any more.
  const came = location.hash.slice(1) || (/%23(.*)/.exec(location.search)?.[1] ?? "");
  if (!came) return;
  code = came;
  history.replaceState({ came: true }, "", placed(myPage("along")));
}

/** A link was opened here, but the page was loaded anew since. */
export const isLost = (): boolean => !code && Object(history.state).came === true;

/** The visitor has decided. */
export function dropCode(): void {
  code = "";
  const { came: _, ...step } = Object(history.state);
  history.replaceState(step, "");
}
