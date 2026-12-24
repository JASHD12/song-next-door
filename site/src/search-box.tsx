// The search box, always at the top. Results lie over the page, so that nothing below them moves: songs first, then films and singers.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { findList, LONGEST } from "./address.ts";
import { findNames, inOrder, learnNames, nameFacts, nameList, typedPart } from "./find-names.ts";
import { fold } from "./fold.ts";
import { rowsOf } from "./mine.ts";
import type { Page } from "./page.ts";
import { FULL } from "./settings.ts";
import { Row, SongLine } from "./song.tsx";
import { factsOf, nothingFound } from "./words.ts";

/** So many songs in the box. The others have a page of their own */
const SONGS = 5;
/** So many lines of each kind before the visitor types: what they found in this visit, and songs that they played lately */
const BEFORE = 3;
/** The search that nobody sees. Many songs and names begin like this, so it goes through everything */
const FIRST = "sa";

/** Something that the visitor found and went to. at: where it is. row: only for a song */
interface Find { at: string; name: string; facts: string[]; row?: number }

const countOf = (n: number, one: string, many: string) => (n ? `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}` : "");

/** A film, a singer or a whole search: what it is and how many songs it has. The piece of its name that was typed stands out. */
const NameLine = ({ name, facts, text = "" }: { name: string; facts: string[]; text?: string }) => {
  const [before, typed, after] = typedPart(name, text);
  return <span><span class="name">{before}{typed && <b>{typed}</b>}{after}</span> <span class="facts"><Row facts={facts} explicit={false} /></span></span>;
};

export function Search({ page }: { page: Page }) {
  const { lib, charted, own } = page;
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  /** Newest first. In memory only: gone with the page, and with "Delete everything" (page.forgotten) */
  const [finds, setFinds] = useState<Find[]>([]);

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

  // Films and singers are read in small pieces, so that the page can answer taps in between. Then one search that nobody sees: the
  // first one takes twice as long as all others, because the browser gets its code ready. So the first letters do not wait for that.
  useEffect(() => {
    if (!lib) return;
    let timer = setTimeout(function next() { timer = learnNames(lib, 500) ? setTimeout(() => findNames(lib, FIRST, lib.index.find(FIRST, SONGS))) : setTimeout(next); });
    return () => clearTimeout(timer);
  }, [lib, charted]);

  const find = () => {
    const all = lib?.index.find(text, Infinity) ?? [];
    const rows = all.slice(0, SONGS);
    return { rows, all: all.length, names: lib ? inOrder(findNames(lib, text, rows)) : [], charted };
  };
  const first = useMemo(find, [lib, text]);
  // Songs of the chart that come after the last letter stand below everything else, so that nothing moves under a finger. So do their films and singers.
  const late = useMemo(() => {
    if (first.charted === charted) return { rows: [], names: [] };
    const { rows, names } = find();
    const there = new Set(first.names.map(nameList));
    return { rows: rows.filter((row) => !first.rows.includes(row)), names: names.filter((name) => !there.has(nameList(name))) };
  }, [first, charted]);
  const songs = first.rows.length + late.rows.length;
  const names = first.names.length + late.names.length;
  // Until the songs are there: that they are coming, as soon as somebody types
  const nothing = !lib ? (page.songs === "loading" && text.trim() ? "Loading songs…" : "") : songs + names ? "" : nothingFound(text, fold(text));
  const there = open && (songs + names > 0 || nothing !== "");

  // Before anything is typed. What was played in an earlier visit only if it may be kept on this device.
  const lately = useMemo(() => {
    if (!lib || !open || text || own?.mine.may !== "yes") return [];
    const seen = new Set(finds.map(({ row }) => row));
    return page.painted(rowsOf(lib, own.mine.lately).filter((row) => !seen.has(row)).slice(0, BEFORE));
  }, [lib, open, text, finds, own?.mine]);
  const before = Boolean(lib) && open && !text && finds.length + lately.length > 0;

  const close = () => {
    if (input.current) input.current.value = "";
    setText("");
    setOpen(false);
  };
  const remember = (found: Find) => setFinds((now) => [found, ...now.filter(({ at }) => at !== found.at)].slice(0, BEFORE));
  const pick = (row: number) => {
    const [song] = page.painted([row]);
    if (song) remember({ at: song.page, name: song.facts.title, facts: [], row });
    close();
    page.pick(row);
  };
  /** A link to a list. In a new tab, if that is what the visitor wants: then the box stays as it is. */
  const leads = (found: Find) => {
    const { href, onClick } = page.link(found.at);
    return { href, onClick: (e: MouseEvent) => {
      onClick(e);
      if (!e.defaultPrevented) return;
      remember(found);
      close();
    } };
  };

  /**
   * Up and Down go through the list, Home and End to its first and last line, Enter in the box picks the first one, Escape closes it.
   * Whoever types on goes back into the box.
   */
  const keys = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    const lines = [...(box.current?.querySelectorAll<HTMLElement>("li :is(a, button)") ?? [])];
    const at = lines.indexOf(e.target as HTMLElement);
    const inBox = e.target === input.current;
    if (!there && !before) {
      if (e.key === "ArrowDown" && inBox) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    let to: HTMLElement | null | undefined;
    if (e.key === "Escape") to = input.current;
    else if (e.key === "ArrowDown") to = lines[at + 1];
    else if (e.key === "ArrowUp" && !inBox) to = lines[at - 1] ?? input.current;
    else if (e.key === "Home" && at >= 0) to = lines[0];
    else if (e.key === "End" && at >= 0) to = lines.at(-1);
    else if (e.key === "Enter" && inBox && there && lines[0]) {
      e.preventDefault();
      return lines[0].click();
    } else {
      // The letter itself goes where the focus is now. No other key of the page may have it.
      if (at >= 0 && !e.ctrlKey && !e.metaKey && !e.altKey && (e.key === "Backspace" || (e.key.length === 1 && e.key !== " "))) {
        e.stopPropagation();
        input.current?.focus();
      }
      return;
    }
    e.preventDefault();
    to?.focus();
    if (e.key === "Escape") setOpen(false); // last, because the box opens the list when it is reached
  };

  const songLines = (rows: number[]) => lib && rows.map((row) => <li key={row}><button type="button" class="line" onClick={() => pick(row)}><SongLine facts={factsOf(lib, row)} /></button></li>);
  const nameLines = (all: typeof first.names) => all.map((name) => {
    const found = { at: nameList(name), name: name.name, facts: nameFacts(name) };
    return <li key={found.at}><a class="line" {...leads(found)}><NameLine {...found} text={text} /></a></li>;
  });
  const every = `All ${first.all.toLocaleString("en-IN")} songs found`;
  const said = [countOf(songs, "song", "songs"), countOf(names, "film or singer", "films and singers")].filter(Boolean).join(", ");

  // data-songs tells the browser tests when the songs are there
  return (
    <div role="search" class="search" data-songs={page.songs} ref={box} onKeyDown={keys}>
      <label class="unseen" for="q">Search for a song, film or singer</label>
      <input
        id="q" type="search" placeholder="Song, film or singer" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="search" maxLength={LONGEST} ref={input}
        onInput={(e) => { setText(e.currentTarget.value); setOpen(true); }} onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      />
      <p class="unseen" role="status">{there && said ? `${said} found` : ""}</p>
      {there && (
        <div class="found">
          {nothing ? <p role="status">{nothing}</p> : (
            <>
              {first.rows.length > 0 && (
                <ul aria-label="Songs">
                  {songLines(first.rows)}
                  {first.all > first.rows.length && <li><a class="line all" {...leads({ at: findList(text), name: `“${text.trim()}”`, facts: [every] })}>{every}</a></li>}
                </ul>
              )}
              {first.names.length > 0 && <ul aria-label="Films and singers">{nameLines(first.names)}</ul>}
              {late.rows.length + late.names.length > 0 && <ul aria-label="More">{songLines(late.rows)}{nameLines(late.names)}</ul>}
            </>
          )}
        </div>
      )}
      {before && (
        <div class="before">
          <div class="head">
            <p id="found-before">{finds.length ? "Your last finds" : LATELY}</p>
            <button type="button" onClick={() => { input.current?.focus(); setOpen(false); }}>Close</button>
          </div>
          {finds.length > 0 && (
            <ul aria-labelledby="found-before">
              {finds.map((found) => (
                <li key={found.at}>
                  {lib && found.row !== undefined ? <button type="button" class="line" onClick={() => pick(found.row ?? 0)}><SongLine facts={factsOf(lib, found.row)} /></button>
                    : <a class="line" {...leads(found)}><NameLine {...found} /></a>}
                </li>
              ))}
            </ul>
          )}
          {finds.length > 0 && lately.length > 0 && <p id="played-before">{LATELY}</p>}
          {lately.length > 0 && <ul aria-labelledby={finds.length ? "played-before" : "found-before"}>{songLines(lately.map(({ row }) => row))}</ul>}
        </div>
      )}
    </div>
  );
}

const LATELY = FULL ? "Lately played" : "Lately opened";
