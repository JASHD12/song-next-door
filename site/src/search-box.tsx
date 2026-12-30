// The search box, always at the top. Results lie over the page, so that nothing below them moves: songs first, then films and singers,
// each with a tile of our own: a square for a song or a film, a round one for a singer.
import { type ComponentChildren, render } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { findList, languageList, LONGEST, myPage } from "./address.ts";
import { Art, langOf, letterOf } from "./art.tsx";
import { findNames, inOrder, learnNames, nameFacts, nameList, typedPart } from "./find-names.ts";
import { carried, type MayAsk, mayAsk } from "./events.ts";
import { fold } from "./fold.ts";
import { rowsOf } from "./mine.ts";
import type { Page } from "./page.ts";
import { ASK_ON } from "./settings.ts";
import { Row } from "./song.tsx";
import { COLOURS, Paint } from "./wall.ts";
import type { Tongue } from "./ask/danger.ts";
import { buttonLanguages, factsOf, nothingFound, shortFacts } from "./words.ts";

/** So many songs in the box. The others have a page of their own */
const SONGS = 5;
/** So many lines of each kind before the visitor types: what they found in this visit, and songs that they played lately */
const BEFORE = 3;
/** The search that nobody sees. Many songs and names begin like this, so it goes through everything */
const FIRST = "sa";

/** The help card looks at the words when nobody has typed for so long (ms), so never in the middle of a word. Shorter words say nothing */
const CALM = 1200, SAYS = 3;

/** The tile of a line */
interface Tile { colour: number; year?: number | string; form?: "round" }
/** Something that the visitor found and went to. at: where it is. row: only for a song */
interface Find extends Tile { at: string; name: string; facts: string[]; row?: number }

const countOf = (n: number, one: string, many: string) => (n ? `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}` : "");

const paint = new Paint();
/** Always the same one for the same name */
const colourOf = (name: string) => [...name].reduce((sum, c) => sum + (c.codePointAt(0) ?? 0), 0) % COLOURS;

/** What stands in a line: a song, a film, a singer or a whole search. The piece of its name that was typed stands out. */
const Line = ({ name, facts, explicit = false, text = "", ...tile }: Tile & { name: string; facts: string[]; explicit?: boolean; text?: string }) => {
  const [before, typed, after] = typedPart(name, text);
  return (
    <>
      <Art {...tile}>{letterOf(name)}</Art>
      <span><span class="name" lang={langOf(name)}>{before}{typed && <b>{typed}</b>}{after}</span> <span class="facts"><Row facts={facts} explicit={explicit} /></span></span>
    </>
  );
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

  // "Sad songs": kind.ts comes when the box is opened. Without it the search only finds names
  useEffect(() => { if (open) page.bring().catch(() => { /* the next time again */ }); }, [open]);

  /**
   * Words of somebody in danger: a card with numbers to call stands above the results, which stay as they are. Fixed rules on this device decide it, and nothing
   * is sent, kept or counted. Rule and card are a file of their own. It comes after the first few letters of whoever types, whatever they are: asked for only
   * with such words, it would tell our server about them.
   */
  const [care, show] = useState<{ tongue: Tongue; says: string; Card: typeof import("./ask/care-card.tsx").CareCard } | null>(null);
  /** "I meant a song": it stays away until the box is empty again */
  const meant = useRef(false);
  useEffect(() => {
    if (!text.trim()) { meant.current = false; show(null); }
    if (text.trim().length < SAYS || meant.current || (!lib && page.songs === "loading")) return;
    let old = false;
    const timer = setTimeout(async () => {
      const file = await import("./ask/care-card.tsx").catch(() => null); // no connection: the next time again
      const tongue = file?.careIn(lib, text);
      if (!old) show(file && tongue ? { tongue, says: file.CARE[tongue].says, Card: file.CareCard } : null);
    }, CALM);
    return () => { old = true; clearTimeout(timer); };
  }, [text, lib, page.songs]);
  // Whoever has read on in the list sees it too
  useLayoutEffect(() => { if (care) box.current?.querySelector(".found")?.scrollTo(0, 0); }, [care?.tongue]);

  // The list closes when the visitor turns to something else. Not when the phone's keyboard is put away: then they want to see the list.
  useEffect(() => {
    // The panel for the lists opens above the results, and gives them back.
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node) && !(e.target as Element).closest?.("dialog")) setOpen(false); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
    };
  }, []);

  /** All names of films and singers have been read. Until then the songs do not wait for them: on a cheap phone they stood still for a quarter of a second */
  const [named, name] = useState(false);
  // Films and singers are read in small pieces, so that the page can answer taps in between. Then one search that nobody sees, with
  // its list: the first one takes twice as long as all others, because the browser gets its code, letters and tiles ready. So the first letters do not wait for that.
  useEffect(() => {
    if (!lib) return;
    let timer = setTimeout(function next() { timer = learnNames(lib, 500) ? setTimeout(() => {
      name(true);
      const rows = lib.index.find(FIRST, SONGS);
      const trial = document.createElement("div");
      trial.className = "unseen";
      box.current?.append(trial);
      render(<div class="found"><div class="kinds"><ul>{songLines(rows)}</ul><ul class="names-found">{nameLines(inOrder(findNames(lib, FIRST, rows)))}</ul></div></div>, trial);
      trial.getBoundingClientRect(); // makes the browser work out how it looks
      render(null, trial);
      trial.remove();
    }) : setTimeout(next); });
    return () => clearTimeout(timer);
  }, [lib, charted]);

  const find = () => {
    const all = lib?.index.find(text, Infinity) ?? [];
    const rows = all.slice(0, SONGS);
    return { rows, all: all.length, names: lib && named ? inOrder(findNames(lib, text, rows)) : [], charted, named };
  };
  const songsFirst = useMemo(find, [lib, text]);
  // Whoever has typed before the names were read gets them now, in their place below the songs, and those stay as they are
  const first = useMemo(() => (lib && named && !songsFirst.named ? { ...songsFirst, names: inOrder(findNames(lib, text, songsFirst.rows)) } : songsFirst), [songsFirst, named]);
  // Songs of the chart that come after the last letter stand below everything else, so that nothing moves under a finger. So do their films and singers.
  const late = useMemo(() => {
    if (first.charted === charted) return { rows: [], names: [] };
    const { rows, names } = find();
    const there = new Set(first.names.map(nameList));
    return { rows: rows.filter((row) => !first.rows.includes(row)), names: names.filter((name) => !there.has(nameList(name))) };
  }, [first, charted]);
  const songs = first.rows.length + late.rows.length;
  const names = first.names.length + late.names.length;
  /** "Sad songs", "90s gaane": no name, so the song finder is what they want. The assistant that answers such questions gets its place here too */
  const kind = useMemo(() => {
    if (!lib || !named || !text.trim()) return null;
    const typed = fold(text);
    const exact = first.rows.some((row) => lib.shop.base(row) === typed) || first.names.some(({ name }) => fold(name) === typed);
    return page.extra?.kindOf(text, buttonLanguages(lib), lib.places.singers, first.rows.length + first.names.length > 0, exact) ?? null;
  }, [first, page.extra]);
  // Until the songs are there: that they are coming, as soon as somebody types
  const nothing = !lib ? (page.songs === "loading" && text.trim() ? "Loading songs…" : "") : songs + names || kind || !named ? "" : nothingFound(text, fold(text));
  const there = open && (songs + names > 0 || kind !== null || nothing !== "" || care !== null);
  /** Not with the colours of the page: its walls may not change while somebody types */
  const tileOf = (row: number): Tile | null => lib && { colour: paint.page([lib.shop.song(row)])[0] ?? 0, year: lib.shop.song(row).year };

  // Before anything is typed. What was played in an earlier visit only if it may be kept on this device.
  const lately = useMemo(() => {
    if (!lib || !open || text || own?.mine.may !== "yes") return [];
    const seen = new Set(finds.map(({ row }) => row));
    return rowsOf(lib, own.mine.lately).filter((row) => !seen.has(row)).slice(0, BEFORE);
  }, [lib, open, text, finds, own?.mine]);
  const before = Boolean(lib) && open && !text;
  const had = finds.length + lately.length > 0;

  // All the room below the box, down to the phone's keyboard or to what stands at the bottom of the window. No style sheet knows how high a
  // keyboard is. Where the box stands low, as on the start view, it goes up first: else three songs would have room.
  useLayoutEffect(() => {
    const view = window.visualViewport;
    const at = input.current;
    if (!(there || before) || !at) return;
    const { top, bottom } = at.getBoundingClientRect();
    if (innerWidth < 704 && bottom > innerHeight / 5) scrollBy({ top: top - 12, behavior: "instant" });
    const list = box.current?.querySelector<HTMLElement>(".found, .before");
    // Straight on the list: a custom property on the box would make the browser work out the look of every line again
    const fit = () => {
      if (list) list.style.maxHeight = `calc(100dvh - ${list.getBoundingClientRect().top}px - max(var(--low), ${view ? Math.max(0, innerHeight - view.height * view.scale) : 0}px) - .5rem)`;
    };
    fit();
    view?.addEventListener("resize", fit);
    return () => view?.removeEventListener("resize", fit);
  }, [there, before]);

  const close = () => {
    if (input.current) input.current.value = "";
    setText("");
    setOpen(false);
  };
  const remember = (found: Find) => setFinds((now) => [found, ...now.filter(({ at }) => at !== found.at)].slice(0, BEFORE));
  const pick = (row: number) => {
    const [song] = page.painted([row]);
    if (song) remember({ at: song.page, name: song.facts.title, facts: [], colour: song.colour, row });
    close();
    page.pick(row);
  };
  /** A link to a list. In a new tab, if that is what the visitor wants: then the box stays as it is. found: comes back as a last find */
  const leads = (at: string, found?: Find) => {
    const { href, onClick } = page.link(at);
    return { href, onClick: (e: MouseEvent) => {
      onClick(e);
      if (!e.defaultPrevented) return;
      if (found) remember(found);
      close();
    } };
  };

  /** To "Ask for a song". What was typed goes along on this page only, and is sent to nobody */
  const asks = () => {
    const { href, onClick } = leads(myPage("ask"));
    return { href, onClick: (e: MouseEvent) => { carried.wish = text; onClick(e); } };
  };

  /**
   * Up and Down go through the list, Home and End to its first and last line, Enter in the box picks the first one, Escape closes it.
   * Whoever types on goes back into the box.
   */
  const keys = (e: KeyboardEvent) => {
    if (e.isComposing) return;
    const lines = [...(box.current?.querySelectorAll<HTMLElement>(":is(li, .instead) > :is(a, .line)") ?? [])].filter((line) => !line.closest(".care")); // Enter never calls a number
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
    else if (e.key === "Enter" && inBox && there && !nothing && lines[0]) {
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

  const songLine = (row: number, typed = "") => {
    const tile = tileOf(row);
    if (!lib || !tile) return null;
    const facts = factsOf(lib, row);
    return <button type="button" class={`line c${tile.colour}`} onClick={() => pick(row)}><Line name={facts.title} facts={shortFacts(facts)} explicit={facts.explicit} text={typed} {...tile} /></button>;
  };
  // Most songs are found by their film or singer. Then no piece of the title is looked for: a cheap phone needs a millisecond for each
  const asked = fold(text);
  // The lines stay while somebody types, and only what stands in them changes: to make new ones takes twice as long
  const songLines = (rows: number[]) => rows.map((row, i) => <li key={i} class={own ? "adds" : undefined}>{songLine(row, lib?.shop.base(row).includes(asked) ? text : "")}{own && adds(row)}</li>);
  const adds = (row: number) => <button type="button" class="put" aria-haspopup="dialog" aria-label={`Add to list: ${lib?.shop.song(row).title}`} onClick={() => page.open(page.painted([row])[0] ?? null)}><span aria-hidden="true">+</span></button>;
  const nameLines = (all: typeof first.names) => all.map((name, i) => {
    // A film has the tile of its best known song
    const tile = "of" in name ? tileOf(lib?.shop.rowOf.get(name.of) ?? 0) : { colour: colourOf(name.name), form: "round" as const };
    const found = { at: nameList(name), name: name.name, facts: nameFacts(name), ...(tile ?? { colour: 0 }) };
    return <li key={`name ${i}`}><a class={`line c${found.colour}`} {...leads(found.at, found)}><Line {...found} text={text} /></a></li>;
  });
  const Other = kind && (
    <div class="none other">
      <p role="status">{kind.says}</p>
      <p class="instead">
        <a class="button strong" {...leads(kind.to)}>{kind.name}</a>
        {ASK_ON && <AskDoor><a class="button" {...asks()}>{ASK_NAME}</a></AskDoor>}
      </p>
    </div>
  );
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
      <p class="unseen" role="status" lang={care?.tongue}>{open && care?.says}</p>
      {there && (
        <div class="found">
          {care && <care.Card key={care.tongue} id="care-found" small first={care.tongue} song={() => { meant.current = true; show(null); input.current?.focus(); }} />}
          {nothing ? (
            <div class="none">
              {lib && <Art colour={5}>?</Art>}
              <p role="status">{nothing}</p>
              {lib && (
                <p class="instead">
                  <a class="button" {...leads(myPage("taste"))}>Singers you like</a>
                  {buttonLanguages(lib).slice(0, 3).map(([code, name]) => <a key={code} class="button" {...leads(languageList(name))}>{name} songs</a>)}
                  {ASK_ON && <AskDoor><a class="button" {...asks()}>{ASK_NAME}</a></AskDoor>}
                </p>
              )}
            </div>
          ) : <>
            {kind?.sure && Other}
            <div class="kinds">
              {first.rows.length > 0 && (
                <ul aria-label="Songs">
                  {songLines(first.rows)}
                  {first.all > first.rows.length && <li key="all"><a class="line all" {...leads(findList(text), { at: findList(text), name: `“${text.trim()}”`, facts: [every], colour: colourOf(text) })}>{every}</a></li>}
                </ul>
              )}
              {first.names.length > 0 && <ul class="names-found" aria-label="Films and singers">{nameLines(first.names)}</ul>}
              {late.rows.length + late.names.length > 0 && <ul class="late" aria-label="More">{songLines(late.rows)}{nameLines(late.names)}</ul>}
            </div>
            {!kind?.sure && Other}
          </>}
        </div>
      )}
      {before && (
        <div class="before">
          {had && (
            <div class="head">
              <p id="found-before">{finds.length ? "Your last finds" : LATELY}</p>
              <button type="button" onClick={() => { input.current?.focus(); setOpen(false); }}>Close</button>
            </div>
          )}
          {finds.length > 0 && (
            <ul aria-labelledby="found-before">
              {finds.map((found) => (
                <li key={found.at}>
                  {found.row !== undefined ? songLine(found.row) : <a class="line" {...leads(found.at, found)}><Line {...found} /></a>}
                </li>
              ))}
            </ul>
          )}
          {finds.length > 0 && lately.length > 0 && <p id="played-before">{LATELY}</p>}
          {lately.length > 0 && <ul aria-labelledby={finds.length ? "played-before" : "found-before"}>{songLines(lately)}</ul>}
          <ul aria-label="Not sure what to type?"><li><a class="line" {...leads(myPage("finder"))}><Line name="Song finder" facts={["Choose language, years or singer"]} colour={3} /></a></li>{ASK_ON && <AskDoor><li><a class="line" {...asks()}><Line name={ASK_NAME} facts={["In your own words. An AI reads them"]} colour={5} /></a></li></AskDoor>}</ul>
        </div>
      )}
    </div>
  );
}

const LATELY = "From your history";

export const ASK_NAME = "Ask for a song";
let known: MayAsk | null = null;
/** The way to "Ask for a song", as soon as our server says that it is on. It stands last where it comes, so nothing moves when the answer is late */
function AskDoor({ children }: { children: ComponentChildren }) {
  const [on, open] = useState(known?.on);
  useEffect(() => { void mayAsk().then((may) => { known = may; open(may?.on); }); }, []);
  return on ? <>{children}</> : null;
}
