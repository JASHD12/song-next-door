// The song finder, at /?my=finder: language, years, singer, how well known, and no versions, all at once. What fits is there while the visitor chooses.
// The choice stands in the address, so it can be shared, and Back from a song finds it again. The sums are in finder.ts.
import "./finder.css";
import { useEffect, useLayoutEffect, useMemo, useState } from "preact/hooks";
import { chosen, decadesIn, finderPage, found, learnVersions, NOTHING, singersLike, wayOut, type Wish, wishOf, yearsFrom } from "./finder.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import { useOnRoot } from "./on-root.ts";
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

/** Drawn anew with every page that is opened: another choice may stand in the address then */
export const Finder = (all: { page: Page; lib: Library }) => <Finding key={all.page.look.count} {...all} />;

function Finding({ page, lib }: { page: Page; lib: Library }) {
  useOnRoot("onward");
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
  /** Nothing fits: what is in the way, and one tap takes it away */
  const out = way?.names.join(" and ");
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
      <div class={way ? "onward shut" : "onward"}>
        <p id="fit" role="status" tabIndex={-1}>{wait ? "One moment…" : way ? `No song fits all of this. What rules out most: ${out}. Without that, ${way.songs === 1 ? "1 song fits" : `${way.songs.toLocaleString("en-IN")} songs fit`}.` : `${songs(rows.length)}, ${wish.known === "less" ? "least" : "best"} known first`}</p>
        {any && <button type="button" class="button" onClick={() => { place.current = { at: "fit" }; choose(NOTHING); }}>Clear</button>}
        {way
          ? <button key="out" type="button" class="button ahead" onClick={() => { place.current = { at: "fit" }; choose(way.wish); }}>Take away {out}</button>
          : <button key="some" type="button" class="button ahead" aria-disabled={wait || undefined} onClick={surprise}>Surprise me</button>}
      </div>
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

/** stay: where the reading position goes when the button that was tapped is gone */
function Questions({ lib, wish, choose, stranger, stay }: { lib: Library; wish: Wish; choose: (change: Partial<Wish>) => void; stranger: string; stay: (at: string) => void }) {
  const languages = useMemo(() => buttonLanguages(lib), []);
  const decades = useMemo(() => decadesIn(lib), []);
  const { language, from, to, known, plain } = wish;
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
        <label for="from">Years</label>
        <select id="from" value={from} onChange={(e) => choose(yearsFrom(wish, Number(e.currentTarget.value)))}>
          <option value={0}>Any time</option>
          {decades.map((year) => <option key={year} value={year}>{year}s</option>)}
        </select>
      </div>
      {/* One decade needs one choice. Whoever wants more finds the way to it beside that */}
      {(from > 0 || to > 0) && (
        <div class="usual">
          <label for="to">Up to</label>
          <select id="to" value={to} onChange={(e) => choose({ to: Number(e.currentTarget.value) })}>
            {decades.filter((year) => year >= from).map((year) => <option key={year} value={year}>{year === from ? `Only the ${year}s` : `${year}s`}</option>)}
            <option value={0}>Today</option>
          </select>
        </div>
      )}
      <SingerField lib={lib} wish={wish} choose={choose} stranger={stranger} stay={stay} />
      <div class="whole" role="group" aria-labelledby="known" aria-describedby="known-says">
        <p id="known"><b>How well known</b></p>
        <div class="steps">
          {KNOWN.map(([what, name]) => <button key={what} type="button" class="button" aria-pressed={known === what} onClick={() => choose({ known: what })}>{name}</button>)}
        </div>
        <p id="known-says" class="quiet">By our own count, in each language. Well known: the best-known quarter. Less known: the least-known half.</p>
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
    <div class="whole who">
      <p><b>Singer or composer</b></p>
      <div class="steps"><button type="button" class="button had" id="singer" aria-label={`${singer}, take away`} onClick={() => take("")}>{singer} <span aria-hidden="true">✕</span></button></div>
    </div>
  );
  return (
    <div class="whole who">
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
