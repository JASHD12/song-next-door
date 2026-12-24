// The start view: a street of six songs to begin with, and the languages.
import { languageList } from "./address.ts";
import { GoingOn } from "./going-on.tsx";
import type { Page, Shown, View } from "./page.ts";
import { sign } from "./sign.ts";
import { ROOM } from "./song.tsx";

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
      {/* <wdecades> below what is there: the best of ten years, and the chart */}
      {/* </wdecades> */}
      {/* Below that, and only once the songs are open: what depends on this device */}
      {page.lib && page.own && <GoingOn page={page} lib={page.lib} own={page.own} />}
      {/* <wyour> */}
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
