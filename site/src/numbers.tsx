// "Your songs in numbers": a street on which every house tells one thing about what the visitor likes, lists and plays.
// See numbers.ts for what it may say, and picture.ts for the picture of it.
import { useState } from "preact/hooks";
import { myPage } from "./address.ts";
import type { Library } from "./library.ts";
import type { Own } from "./mine.ts";
import { ENOUGH, type Fact, facts, type Named, numbers } from "./numbers.ts";
import type { Page, Shown } from "./page.ts";
import { Head, Nothing } from "./pieces.tsx";
import { sign } from "./sign.ts";
import { SongLine } from "./song.tsx";
import { Chevron } from "./shelf.tsx";
import { OWN, WEB } from "./start.tsx";
import { COLOURS } from "./wall.ts";

/** How high the large words may be, as a part of their house's width */
export const ROOM = 0.36;

export function Numbers({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  // As it was when the page was opened, so that nothing changes while the visitor reads.
  const [n] = useState(() => numbers(lib, own.mine));
  const all = facts(n);
  const shown = new Map(page.painted(all.flatMap((fact) => fact.rows)).map((song) => [song.row, song]));
  const more = ENOUGH - n.songs;
  return (
    <section class="numbers" aria-labelledby="title">
      {more > 0 ? (
        <Nothing title="Your songs in numbers" lit={Math.floor(n.songs / 2)} action={<a class="button strong" {...page.link("/")}>Find songs</a>}>
          <p>Ten songs make a street that has something to tell. {n.songs ? `You have ${n.songs}, so ${more} more to go.` : "Like a song, or put it in a list, and it begins."}</p>
        </Nothing>
      ) : (
        <>
          <Head title="Your songs in numbers" colour={4}><p>Counted on this device. Nobody else sees it.</p></Head>
          <ul class="telling">
            {all.map((fact, i) => <House key={fact.about} page={page} fact={fact} songs={fact.rows.flatMap((row) => shown.get(row) ?? [])} colour={shown.get(fact.rows[0] ?? -1)?.colour ?? i % COLOURS} />)}
          </ul>
          <SharePicture all={() => facts(n, true)} />
        </>
      )}
    </section>
  );
}

function House({ page, fact, songs, colour }: { page: Page; fact: Fact; songs: Shown[]; colour: number }) {
  const { about, over, big, under, names, bars, note } = fact;
  const to = songs.length === 1 && about !== "films" ? songs[0]!.page : fact.page || (about === "songs" ? myPage("songs") : about === "months" ? myPage("likes") : "");
  const front = (
    <>
      <h2><span class="over">{over}</span> <span class={`sign ${sign(big, ROOM)}`}>{big}</span></h2>
      {under && <p>{under}</p>}
      {to && <Chevron />}
    </>
  );
  return (
    <li class={`wall c${colour} ${about === "songs" ? "first" : ""}`}>
      {to ? <a class="says" {...page.link(to)}>{front}</a> : <div class="says">{front}</div>}
      {bars.length > 0 && <Bars about={about} over={over} all={bars} />}
      {names.length > 0 && <Names page={page} all={names} />}
      {songs.length > 1 && <ul class="names">{songs.map((song) => <li key={song.id}><a {...page.link(song.page)}><SongLine facts={song.facts} /></a></li>)}</ul>}
      {note && <p class="note">{note}</p>}
    </li>
  );
}

const Names = ({ page, all }: { page: Page; all: Named[] }) => (
  <ul class="names">
    {all.map(({ name, songs, page: to }) => {
      const line = <><span>{name}</span> <b>{songs}<span class="unseen"> songs</span></b></>;
      return <li key={to || name}>{to ? <a {...page.link(to)}>{line}</a> : <span>{line}</span>}</li>;
    })}
  </ul>
);

/** Bars for the eye, and the same numbers in a table for a screen reader */
function Bars({ about, over, all }: { about: Fact["about"]; over: string; all: Fact["bars"] }) {
  const most = Math.max(...all.map(({ songs }) => songs));
  const part = (songs: number) => ({ "--part": songs / most });
  return (
    <>
      {about === "languages" ? (
        <ul class="tongues" aria-hidden="true">
          {all.map(({ key, name, songs }) => (
            <li key={key}>
              <span>{OWN[key] && <b lang={WEB[key] ?? key}>{OWN[key]}</b>} {name}</span>
              <span><span class="bar" style={part(songs)} /><b>{songs}</b></span>
            </li>
          ))}
        </ul>
      ) : (
        <ul class="decades" aria-hidden="true">
          {all.map(({ key, name, songs }) => <li key={key}>{songs > 0 && <><b>{songs}</b><span class="tall" style={part(songs)} /></>}<span>{name}</span></li>)}
        </ul>
      )}
      <table class="unseen">
        <caption>{over}</caption>
        <thead><tr><th scope="col">{about === "languages" ? "Language" : "Years"}</th><th scope="col">Songs</th></tr></thead>
        <tbody>{all.map(({ key, name, songs }) => <tr key={key}><th scope="row">{name}</th><td>{songs}</td></tr>)}</tbody>
      </table>
    </>
  );
}

/** Can this browser draw a picture and hand it over as a file? */
const canDraw = () => "toBlob" in HTMLCanvasElement.prototype && "roundRect" in CanvasRenderingContext2D.prototype && "fonts" in document && "download" in HTMLAnchorElement.prototype;

/** The picture is drawn here, on the device. It goes to the phone's own share window, or else into the downloads. all: what stands on it */
function SharePicture({ all }: { all: () => Fact[] }) {
  const [said, say] = useState("");
  if (!canDraw()) return null;
  const tap = async () => {
    say("Painting…");
    const sorry = "This browser could not paint the picture.";
    try {
      const { picture } = await import("./picture.ts");
      const file = await picture(all());
      if (!file) return say(sorry);
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return say("");
        } catch (e) {
          if (e instanceof DOMException && e.name === "AbortError") return say(""); // the visitor closed the window
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000); // some browsers read it only after a question to the visitor
      say("The picture is in your downloads.");
    } catch {
      say(sorry);
    }
  };
  return (
    <div class="share-picture">
      <button type="button" class="more" onClick={() => void tap()}>Share as a picture</button>
      <p class="hint" role="status">{said || "It is painted on this device. We never see it."}</p>
    </div>
  );
}
