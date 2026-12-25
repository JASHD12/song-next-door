// "Take this list with you": an own list as text or as a file, for other apps and programs. The other way is in bring.tsx.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { asLines, asTable } from "./bring.ts";
import type { Library } from "./library.ts";
import type { Saved } from "./mine.ts";
import { factsOf } from "./words.ts";

/** A name that every system takes for a file */
const fileName = (name: string): string => `${name.replace(/[^\p{L}\p{M}\p{N} _-]+/gu, " ").replace(/\s+/g, " ").trim() || "Songs"}.csv`;

function save(name: string, table: string): void {
  const url = URL.createObjectURL(new Blob([table], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName(name);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers ask first where to put it
}

/** Two buttons below the songs of a list. Nothing for a list without songs. */
export function TakeAlong({ lib, name, songs }: { lib: Library; name: string; songs: Saved[] }) {
  /** The songs that were copied last: the list may have changed since */
  const [copied, setCopied] = useState("");
  /** The browser does not let us copy: then the visitor does it by hand */
  const [byHand, setByHand] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    box.current?.focus();
    box.current?.select();
  }, [byHand]);
  if (!songs.length) return null;

  const text = asLines(songs);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      setByHand(true);
    }
  };
  const table = () => save(name, asTable(songs.map(({ id, title, singer }) => {
    const row = lib.shop.rowOf.get(id);
    return { title, singer, film: row === undefined ? "" : factsOf(lib, row).film };
  })));
  return (
    <section class="along" aria-labelledby="along">
      <h2 id="along">Take this list with you</h2>
      <button type="button" class="button" onClick={() => void copy()}>{copied === text ? "Copied" : "Copy as text"}</button>
      <button type="button" class="button" onClick={table}>Save as a CSV file</button>
      <span class="unseen" role="status">{copied === text ? "Copied" : ""}</span>
      {byHand && <label>Copy these lines: <textarea ref={box} readOnly rows={6} value={text} /></label>}
    </section>
  );
}
