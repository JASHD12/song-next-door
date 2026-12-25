// The song finder, at /?my=finder: language, years, singer, how well known, and no versions, all at once. What fits is there while the visitor chooses.
// The choice stands in the address, so it can be shared, and Back from a song finds it again. The sums are in finder.ts.
import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import { chosen, decadesIn, finderPage, found, learnVersions, NOTHING, singersLike, type Way, wayOut, type Wish, wishOf } from "./finder.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import type { Page } from "./page.ts";
import { usePlace } from "./place.ts";
import { NAME } from "./settings.ts";
import { share } from "./share.ts";
import { SongRow } from "./song.tsx";
import { useStay } from "./stay.ts";
import { buttonLanguages } from "./words.ts";

/** So many songs at a time */
const SOME = 24;
/** So many songs are looked at in one piece, to find out which are versions of others */
const PIECE = 400;
const TITLE = "Song finder";
const KNOWN: [Wish["known"], string][] = [["", "All"], ["well", "Well known"], ["less", "Less known"]];

const songs = (count: number) => (count === 1 ? "1 song" : `${count.toLocaleString("en-IN")} songs`);

export function Finder({ page, lib }: { page: Page; lib: Library }) {
  const [{ stranger, ...first }] = useState(() => wishOf(lib, location.search));
  const [wish, set] = useState<Wish>(first);
  // On the way back the list is as long as it was
  const [count, show] = useState(() => Math.max(SOME, Number(Object(history.state).songs) || 0));
  usePlace(page, () => ({ songs: count }));
  const [judged, judge] = useState(() => learnVersions(lib, 0));
  useEffect(() => {
    if (judged) return;
    let timer = setTimeout(function next() {
      if (learnVersions(lib, PIECE)) judge(true);
      else timer = setTimeout(next);
    });
    return () => clearTimeout(timer);
  }, []);

  const wait = wish.plain && !judged;
  const rows = useMemo(() => (wait ? [] : found(lib, wish)), [wish, wait, page.charted]);
  const way = useMemo(() => (wait || rows.length ? null : wayOut(lib, wish)), [rows]);
  const shown = useMemo(() => page.painted(rows.slice(0, count)), [rows, count]);
  const any = chosen(lib, wish);
  const place = useStay();
  const [said, say] = useState("");

  const choose = (change: Partial<Wish>) => {
    const next = { ...wish, ...change };
    set(next);
    show(SOME);
    say("");
    history.replaceState({ ...history.state, songs: SOME }, "", placed(finderPage(next)));
  };

  const surprise = () => {
    const fresh = rows.filter((row) => !page.memory.visit.includes(row));
    const from = fresh.length ? fresh : rows;
    const row = from[Math.floor(Math.random() * from.length)];
    if (row !== undefined) page.pick(row);
  };
  const more = () => {
    if (count + SOME >= rows.length) place.current = { at: `at-${count}` }; // the button goes
    show(count + SOME);
  };

  return (
    <section class="list finder" aria-labelledby="title">
      <div class="board">
        <h1 id="title" tabIndex={-1}>{TITLE}</h1>
        <p>Choose what you like. You see at once which songs fit.</p>
      </div>
      <Questions lib={lib} wish={wish} choose={choose} stranger={stranger} stay={(at) => { place.current = { at }; }} />
      <div class="onward">
        <p id="fit" role="status" tabIndex={-1}>{wait ? "One moment…" : rows.length ? `${songs(rows.length)}, best known first` : "No song fits"}</p>
        {any && <button type="button" class="button" onClick={() => { place.current = { at: "fit" }; choose(NOTHING); }}>Clear</button>}
        <button type="button" class="button ahead" aria-disabled={!rows.length || undefined} onClick={surprise}>Surprise me</button>
      </div>
      {way && <Nothing way={way} take={() => { place.current = { at: "fit" }; choose(way.wish); }} />}
      <ol class="lines">{shown.map((song, i) => <li key={song.id} id={`at-${i}`} tabIndex={-1}><SongRow page={page} song={song} n={i + 1} /></li>)}</ol>
      {shown.length < rows.length && <button type="button" class="others" onClick={more}>More songs</button>}
      {any && rows.length > 0 && (
        <div class="along">
          <button type="button" class="button" onClick={() => void share(`${TITLE} | ${NAME}`, location.href).then(say)}>Share this choice</button>
          <span role="status">{said}</span>
        </div>
      )}
    </section>
  );
}

/** Nothing fits: what is in the way, and one tap to take it away */
const Nothing = ({ way: { names, songs: fit }, take }: { way: Way; take: () => void }) => {
  const all = names.join(" and ");
  return (
    <div class="notice">
      <p>No song fits all of this. What rules out most: {all}. Without that, {fit === 1 ? "1 song fits" : `${fit.toLocaleString("en-IN")} songs fit`}.</p>
      <button type="button" class="button strong" onClick={take}>Take away {all}</button>
    </div>
  );
};

/** stay: where the reading position goes when the button that was tapped is gone */
function Questions({ lib, wish, choose, stranger, stay }: { lib: Library; wish: Wish; choose: (change: Partial<Wish>) => void; stranger: string; stay: (at: string) => void }) {
  const languages = useMemo(() => buttonLanguages(lib), []);
  const decades = useMemo(() => decadesIn(lib), []);
  const { language, from, to, known, plain } = wish;
  // The other end goes along, so that there is always a decade between them
  const years = (from: number, to: number, last: "from" | "to") => choose(from && to && from > to ? (last === "from" ? { from, to: from } : { from: to, to }) : { from, to });
  return (
    <div class="ask-for">
      <div class="usual whole">
        <label for="language">Language</label>
        <select id="language" value={language} onChange={(e) => choose({ language: e.currentTarget.value })}>
          <option value="">Any language</option>
          {languages.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
      </div>
      <div class="usual">
        <label for="from">From</label>
        <select id="from" value={from} onChange={(e) => years(Number(e.currentTarget.value), to, "from")}>
          <option value={0}>Any time</option>
          {decades.map((year) => <option key={year} value={year}>{year}s</option>)}
        </select>
      </div>
      <div class="usual">
        <label for="to">To</label>
        <select id="to" value={to} onChange={(e) => years(from, Number(e.currentTarget.value), "to")}>
          <option value={0}>Today</option>
          {decades.map((year) => <option key={year} value={year}>{year}s</option>)}
        </select>
      </div>
      <SingerField lib={lib} wish={wish} choose={choose} stranger={stranger} stay={stay} />
      <div class="whole" role="group" aria-labelledby="known" aria-describedby="known-says">
        <p id="known"><b>How well known</b></p>
        <div class="steps">
          {KNOWN.map(([what, name]) => <button key={what} type="button" class="button" aria-pressed={known === what} onClick={() => choose({ known: what })}>{name}</button>)}
        </div>
        <p id="known-says" class="quiet">By our own order of popularity in each language. Well known: its first quarter. Less known: its second half.</p>
      </div>
      <button type="button" class="check whole" role="checkbox" aria-checked={plain} onClick={() => choose({ plain: !plain })}><span class="box" /> No remixes and other versions</button>
    </div>
  );
}

function SingerField({ lib, wish, choose, stranger, stay }: { lib: Library; wish: Wish; choose: (change: Partial<Wish>) => void; stranger: string; stay: (at: string) => void }) {
  const [text, type] = useState("");
  const { singer } = wish;
  const some = useMemo(() => singersLike(lib, wish, text), [text, wish]);
  // "Clear" and Back take the singer away from outside
  useLayoutEffect(() => type(""), [singer]);
  const take = (name: string) => { stay("singer"); choose({ singer: name }); };
  if (singer) return (
    <div class="whole">
      <p><b>Singer or composer</b></p>
      <div class="steps"><button type="button" class="button had" id="singer" aria-label={`${singer}, take away`} onClick={() => take("")}>{singer} <span aria-hidden="true">✕</span></button></div>
    </div>
  );
  return (
    <div class="whole">
      <label class="within">
        <b>Singer or composer</b>
        <input id="singer" type="search" placeholder="Type a name" autocomplete="off" autocapitalize="off" spellcheck={false} enterkeyhint="done" maxLength={60} value={text}
          onInput={(e) => type(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.isComposing && some[0]) { e.preventDefault(); take(some[0].name); } }} />
      </label>
      {some.length > 0 && (
        <ul class="steps" aria-label="Singers and composers with this name">
          {some.map(({ name, songs: fit }) => <li key={name}><button type="button" class="button" onClick={() => take(name)}><span>{name} <span class="quiet">{songs(fit)}</span></span></button></li>)}
        </ul>
      )}
      <p class="quiet" role="status">{text.trim() ? (some.length ? "" : "We don’t know this name. Try only its beginning.") : stranger && `We don’t know “${stranger}”, so any singer fits.`}</p>
    </div>
  );
}
