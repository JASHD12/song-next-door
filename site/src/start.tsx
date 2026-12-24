// The start view: a street of six songs to begin with, and the languages.
import { useMemo } from "preact/hooks";
import { languageList, myPage } from "./address.ts";
import { GoingOn } from "./going-on.tsx";
import type { Library } from "./library.ts";
import { type Own, rowsOf } from "./mine.ts";
import type { Page, Shown, View } from "./page.ts";
import { sign } from "./sign.ts";
import { ROOM, SongLine } from "./song.tsx";

/** The names of the languages in their own letters, by the codes of songs.json */
export const OWN: Record<string, string> = {
  hi: "हिन्दी", ta: "தமிழ்", pa: "ਪੰਜਾਬੀ", te: "తెలుగు", ml: "മലയാളം", ur: "اردو", bn: "বাংলা", hr: "हरियाणवी", kn: "ಕನ್ನಡ", mr: "मराठी", gu: "ગુજરાતી", or: "ଓଡ଼ିଆ", as: "অসমীয়া", bh: "भोजपुरी", ra: "राजस्थानी",
};
/** Their codes on the web, where they differ from ours */
export const WEB: Record<string, string> = { hr: "bgc", bh: "bho", ra: "raj" };

export function Start({ page, view }: { page: Page; view: Extract<View, { at: "start" }> }) {
  return (
    <>
      {view.gone && <p class="notice" role="alert">{view.gone === "song" ? "We don't have this song any more." : "We don't have songs for this."}</p>}
      <section aria-labelledby="examples">
        <h2 id="examples">Start with one of these</h2>
        <ul class="houses">{view.songs.map((song) => <li key={song.id}><House page={page} song={song} /></li>)}</ul>
      </section>
      <section aria-labelledby="languages">
        <h2 id="languages">Or choose a language</h2>
        <ul class="languages">
          {view.languages.map(([code, name]) => (
            <li key={code}><a {...page.link(languageList(name))}>{OWN[code] && <><span lang={WEB[code] ?? code}>{OWN[code]}</span> </>}<span>{name}</span></a></li>
          ))}
        </ul>
      </section>
      {/* <wtaste> not on the visitor's own pages, which have a way there themselves */}
      {page.view.at === "start" && <p class="or"><a {...page.link(myPage("taste"))}>Or start with singers you like</a></p>}
      {/* </wtaste> */}
      {/* <wdecades> below what is there: the best of ten years, and the chart */}
      {/* </wdecades> */}
      {/* Below that, and only once the songs are open: what depends on this device */}
      {page.lib && page.own && <GoingOn page={page} lib={page.lib} own={page.own} />}
      {/* <wyour> */}
      {page.view.at === "start" && page.lib && page.own && <YourRow page={page} lib={page.lib} own={page.own} />}
      {/* </wyour> */}
    </>
  );
}

function House({ page, song }: { page: Page; song: Shown }) {
  const { title, film, singers } = song.facts;
  return (
    <a class={`house wall c${song.colour}`} {...page.link(song.page)}>
      <span class={`sign ${sign(title, ROOM.house)}`}>{title}</span>{" "}
      <span class="facts">{film && film !== title && <span>{film}</span>}{" "}<span>{singers[0]}</span></span>
      <Door />
    </a>
  );
}

/** A closed door with two wings */
export const Door = () => (
  <svg class="door" viewBox="0 0 40 60" aria-hidden="true">
    <path class="frame" d="M0 60V20a20 20 0 0 1 40 0v40z" /><path d="M5 60V20A15 15 0 0 1 19 5v55zM21 60V5a15 15 0 0 1 14 15v40z" /><circle class="frame" cx="15" cy="36" r="2" /><circle class="frame" cx="25" cy="36" r="2" />
  </svg>
);

/** So many songs in the row "Your songs" */
const LAST = 3;

/** For those who have kept something: their last likes, and the way to all of it. Below everything else, because it comes after the first render. */
function YourRow({ page, lib, own }: { page: Page; lib: Library; own: Own }) {
  const { likes, lately, lists } = own.mine;
  const latest = likes.length ? likes : lately;
  // Painted once, so that they keep their colours while other things on the page change.
  const songs = useMemo(() => page.painted(rowsOf(lib, latest.slice(0, LAST))), [latest, page.charted]);
  if (!latest.length && !lists.length) return null;
  return (
    <section aria-labelledby="yours">
      <h2 id="yours">Your songs</h2>
      <ul class="lines last">
        {songs.map((song) => <li key={song.id}><a class="line" {...page.link(song.page)}><Letter title={song.facts.title} colour={song.colour} /><SongLine facts={song.facts} /></a></li>)}
        <li><a class="line" {...page.link(myPage("songs"))}><span class="number home" aria-hidden="true"><Door /></span><span class="name">All your songs</span></a></li>
      </ul>
    </section>
  );
}

/** The small wall of a song in the visitor's own lists, with the first letter of its title. Without a colour: we do not have the song. */
export const Letter = ({ title, colour }: { title: string; colour?: number | undefined }) => (
  <span class={colour === undefined ? "number" : `number wall c${colour}`} aria-hidden="true">{[...title.normalize("NFC")][0]?.toUpperCase()}</span>
);
