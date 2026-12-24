// "Share this list": opens the phone's own share window, or copies the link. The songs stand in the link itself, behind the #,
// so nothing of a list is ever sent to us: see list-link.ts.
import { useEffect, useId, useRef, useState } from "preact/hooks";
import { placed } from "./folder.ts";
import { listLink, SHARES } from "./list-link.ts";
import type { Saved } from "./mine.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";

/** A button for the row of buttons on a wall (.choices), with what it has to say on a line of its own below. Nothing for a list without songs. */
export function ShareList({ name, songs }: { name: string; songs: Pick<Saved, "id" | "chart">[] }) {
  /** The last answer, and the link that it was about: the list may have changed since */
  const [last, say] = useState({ link: "", text: "" });
  const link = location.origin + placed(listLink({ name, songs }));
  const said = last.link === link ? last.text : "";
  const byHand = said.startsWith("Copy");
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    box.current?.focus();
    box.current?.select();
  }, [byHand]);
  const hint = useId();
  if (!songs.length) return null;

  const tooMany = songs.length > SHARES;
  const tap = async () => {
    // The preview in a chat cannot show what is in the list, because our server never gets to know. So the message says it.
    const text = `${name}: ${songs.length === 1 ? "1 song" : `${Math.min(songs.length, SHARES)} songs`}`;
    say({ link, text: await share(`${name} | ${NAME}`, link, text) });
  };
  return (
    <>
      <button type="button" aria-describedby={tooMany ? hint : undefined} onClick={() => void tap()}>{said && !byHand ? said : "Share this list"}</button>
      {tooMany && <p id={hint} class="beneath">The link takes only the first {SHARES} songs.</p>}
      {/* A thousand letters are no text to read. So they stand in a box, ready to be copied */}
      {byHand && <label class="beneath">Copy this link: <input ref={box} readOnly value={link} /></label>}
      <span class="unseen" role="status">{byHand ? "" : said}</span>
    </>
  );
}
