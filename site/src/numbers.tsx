// "Your songs in numbers": a street on which every house tells one thing about what the visitor likes, lists and plays.
// See numbers.ts for what it may say.
import { useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import { ENOUGH, type Fact, facts, type Named, numbers } from "./numbers.ts";
import type { Page, Shown } from "./page.ts";
import { sign } from "./sign.ts";
import { SongLine } from "./song.tsx";
import { Door, OWN, WEB } from "./start.tsx";
import { COLOURS } from "./wall.ts";

export function Numbers({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const [n] = useState(() => numbers(lib, own.mine));
  const all = facts(n);
  const shown = new Map(page.painted(all.flatMap((fact) => fact.rows)).map((song) => [song.row, song]));
  return (
    <section class="numbers" aria-labelledby="title">
      <div class="board">
        <h1 id="title" tabIndex={-1}>Your songs in numbers</h1>
        <p>Counted on this device. Nobody else sees it.</p>
      </div>
      {n.songs < ENOUGH ? <p>{n.songs}</p> : (
        <ul class="tell">
          {all.map((fact, i) => <House key={fact.about} page={page} fact={fact} songs={fact.rows.map((row) => shown.get(row)!)} colour={shown.get(fact.rows[0] ?? -1)?.colour ?? i % COLOURS} />)}
        </ul>
      )}
    </section>
  );
}

function House({ page, fact, songs, colour }: { page: Page; fact: Fact; songs: Shown[]; colour: number }) {
  const { about, over, big, under, names, bars, note } = fact;
  const to = songs.length === 1 && about !== "films" ? songs[0]!.page : fact.page || (about === "songs" ? myPage("songs") : about === "months" ? myPage("likes") : "");
  const front = (
    <>
      <h2><span class="over">{over}</span> <span class={`sign ${sign(big, 0.36)}`}>{big}</span></h2>
      {under && <p>{under}</p>}
      {to && <Door />}
    </>
  );
  return (
    <li class={`wall c${colour}`}>
      {to ? <a class="says" {...page.link(to)}>{front}</a> : <div class="says">{front}</div>}
      {about === "languages" && bars.length > 0 && <Languages all={bars} />}
      {about === "decades" && bars.length > 0 && <Decades all={bars} />}
      {names.length > 0 && <Names page={page} all={names} />}
      {songs.length > 1 && <ul class="names">{songs.map((song) => <li key={song.id}><a {...page.link(song.page)}><SongLine facts={song.facts} /></a></li>)}</ul>}
      {note && <p class="note">{note}</p>}
    </li>
  );
}

const Names = ({ page, all }: { page: Page; all: Named[] }) => (
  <ul class="names">
    {all.map(({ name, songs, page: to }) => <li key={to || name}>{to ? <a {...page.link(to)}><span>{name}</span> <b>{songs}</b></a> : <span><span>{name}</span> <b>{songs}</b></span>}</li>)}
  </ul>
);

function Languages({ all }: { all: Fact["bars"] }) {
  const most = Math.max(...all.map(({ songs }) => songs));
  return (
    <ul class="tongues" aria-hidden="true">
      {all.map(({ key, name, songs }) => (
        <li key={key}>
          <span>{OWN[key] && <b lang={WEB[key] ?? key}>{OWN[key]}</b>} {name}</span>
          <span class="bar" style={{ "--part": songs / most }}><b>{songs}</b></span>
        </li>
      ))}
    </ul>
  );
}

function Decades({ all }: { all: Fact["bars"] }) {
  const most = Math.max(...all.map(({ songs }) => songs));
  return (
    <ul class="decades" aria-hidden="true">
      {all.map(({ key, name, songs }) => <li key={key}>{songs > 0 && <><b>{songs}</b><span class="tall" style={{ "--part": songs / most }} /></>}<span>{name}</span></li>)}
    </ul>
  );
}
