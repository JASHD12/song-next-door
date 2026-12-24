// The search box, always at the top. Results lie over the page, so that nothing below them moves.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { fold } from "./fold.ts";
import type { Page } from "./page.ts";
import { SongLine } from "./song.tsx";
import { factsOf, nothingFound } from "./words.ts";

export function Search({ page }: { page: Page }) {
  const { lib, charted } = page;
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  // Letters typed before this script was there count too.
  useEffect(() => {
    const typed = input.current?.value;
    if (typed) {
      setText(typed);
      setOpen(true);
    }
  }, []);

  // The list closes when the visitor turns to something else. Not when the phone's keyboard is put away: then they want to see the list.
  useEffect(() => {
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, []);

  const first = useMemo(() => ({ rows: lib?.index.find(text) ?? [], charted }), [lib, text]);
  // Songs of the chart that come after the last letter stand below the others, so that nothing moves under a finger.
  const rows = useMemo(() => first.charted === charted ? first.rows : [...new Set([...first.rows, ...lib?.index.find(text) ?? []])], [first, charted]);
  // Until the songs are there: that they are coming, as soon as somebody types
  const nothing = !lib ? (page.songs === "loading" && text.trim() ? "Loading songs…" : "") : rows.length ? "" : nothingFound(text, fold(text));
  const there = open && (rows.length > 0 || nothing !== "");

  const pick = (row: number) => {
    if (input.current) input.current.value = "";
    setText("");
    setOpen(false);
    page.pick(row);
  };

  // Up and Down go through the list, Enter in the box picks its first song, Escape closes it.
  const keys = (e: KeyboardEvent) => {
    if (!there || e.isComposing) return;
    const best = rows[0];
    const buttons = [...(box.current?.querySelectorAll<HTMLButtonElement>("li button") ?? [])];
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    let to: HTMLElement | null | undefined;
    if (e.key === "Escape") to = input.current;
    else if (e.key === "ArrowDown") to = buttons[at + 1];
    else if (e.key === "ArrowUp" && at >= 0) to = buttons[at - 1] ?? input.current;
    else if (e.key === "Enter" && at < 0 && best !== undefined) {
      e.preventDefault();
      return pick(best);
    } else return;
    e.preventDefault();
    to?.focus();
    if (e.key === "Escape") setOpen(false); // last, because the box opens the list when it is reached
  };

  // data-songs tells the browser tests when the songs are there
  return (
    <div role="search" class="search" data-songs={page.songs} ref={box} onKeyDown={keys}>
      <label class="unseen" for="q">Search for a song, film or singer</label>
      <input
        id="q" type="search" placeholder="Song, film or singer" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="search" ref={input}
        onInput={(e) => { setText(e.currentTarget.value); setOpen(true); }} onFocus={() => setOpen(true)}
      />
      <p class="unseen" role="status">{there && rows.length > 0 ? `${rows.length} ${rows.length === 1 ? "song" : "songs"} found` : ""}</p>
      {there && (
        <div class="found">
          {nothing ? <p role="status">{nothing}</p> : (
            <ul>{lib && rows.map((row) => <li key={row}><button type="button" class="line" onClick={() => pick(row)}><SongLine facts={factsOf(lib, row)} /></button></li>)}</ul>
          )}
        </div>
      )}
    </div>
  );
}
