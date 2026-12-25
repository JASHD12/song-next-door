// The dock: YouTube's player at the bottom of the window, always in sight, with nothing in front of it. Rule 12 and section 7.9 of HANDOVER.md.
// The buttons of a song that belong to it are in full-song.tsx.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { langOf, SongArt } from "./art.tsx";
import { placed } from "./folder.ts";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import { coming, type Queue } from "./queue.ts";
import { leftOf, Moon } from "./sleep.tsx";
import { Row } from "./song.tsx";
import { Video } from "./video.ts";
import { shortFacts } from "./words.ts";

/** What to say when no song plays. nowOf() in full-song.tsx goes by the same news */
const TROUBLE: Partial<Record<Listening["news"], string>> = {
  blocked: "Tap the play button in the video.",
  slow: "The song has not started yet. Tap the play button in the video, or try again.",
  away: "YouTube cannot be reached.",
  failed: "YouTube cannot play this video here.",
  passing: "YouTube cannot play this video here. The next song comes in a moment.",
  stopped: "YouTube could not play three songs in a row. Please choose another one.",
  over: "That was the last song.",
  asleep: "Good night. The timer has ended.",
};

/** "3 of 12": where the song stands in the list that plays. "" if it came alone. */
function placeOf({ songs, at }: Queue): string {
  const list = songs[at]?.from;
  const places = list ? songs.flatMap((e, i) => (e.from === list ? [i] : [])) : [];
  return places.length > 1 ? `${places.indexOf(at) + 1} of ${places.length}` : "";
}

/** The signs of the dock's buttons. Each has its word below it */
const SIGNS = {
  Back: "M19 5v14L8 12zM5 5v14",
  Next: "M5 5v14l11-7zM19 5v14",
  "Up next": "M4 6h16M4 12h9M4 18h9M17 12v7l4-3.500z",
  More: "M5 12h.01M12 12h.01M19 12h.01",
  Smaller: "M20 4l-6 6m0-5v5h5M4 20l6-6m0 5v-5H5",
  Larger: "M14 10l6-6m-5 0h5v5M10 14l-6 6m5 0H4v-5",
  Close: "M6 6l12 12M18 6 6 18",
};
const Key = ({ word, ...how }: { word: keyof typeof SIGNS; onClick: () => void; "aria-expanded"?: boolean; "aria-haspopup"?: "dialog" }) => (
  <button type="button" {...how}><svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true"><path d={SIGNS[word]} /></svg><span>{word}</span></button>
);

/** Follows a media query. */
function useMedia(query: string): boolean {
  const [fits, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const look = () => set(media.matches);
    media.addEventListener("change", look);
    return () => media.removeEventListener("change", look);
  }, [query]);
  return fits;
}

/** song: the one that plays */
export function Dock({ page, listening, song }: { page: Page; listening: Listening; song: Shown }) {
  const { asks, mine, news } = listening;
  const { facts, row } = song;
  const box = useRef<HTMLElement>(null);
  const name = useRef<HTMLAnchorElement>(null);
  const room = useRef<HTMLDivElement>(null);

  // How much of the window the dock takes: search results, panels and the end of the page stay clear of it.
  useLayoutEffect(() => {
    const dock = box.current;
    if (!dock) return;
    const { classList, style } = document.documentElement;
    // The style sheet goes by this class. With :root:has(.dock) the browser would go through the whole page again for each letter typed into the search.
    classList.add("docked");
    const measure = () => style.setProperty("--dock", `${innerHeight - dock.getBoundingClientRect().top}px`);
    const watch = new ResizeObserver(measure);
    measure();
    watch.observe(dock);
    return () => {
      watch.disconnect();
      classList.remove("docked");
      style.removeProperty("--dock");
    };
  }, []);

  // The player needs its room before it can come. After the notice the reading position goes from its button to the song.
  const answered = useRef(!asks);
  useLayoutEffect(() => {
    if (asks || !room.current) return;
    if (!answered.current) name.current?.focus();
    answered.current = true;
    listening.show(room.current, Video);
    return () => listening.hide();
  }, [asks]);

  // Low windows: a phone on its side, or with its keyboard open
  const low = useMedia("(max-height: 31.25rem)");
  const narrow = useMedia("(max-width: 43.99rem)");
  const small = low || (narrow && mine.small);
  const few = small && narrow; // room for the most important buttons only
  const trouble = TROUBLE[news];
  /** What a button of the sentence does. The button goes with the sentence, so the reading position goes to the song. */
  const go = (text: string, tap: () => void) => <button type="button" onClick={() => { tap(); name.current?.focus(); }}>{text}</button>;
  // The timer and the place in the list stand before the facts, in the same line: nothing moves when they come, change or go.
  const [left, place] = [leftOf(listening.timer), placeOf(listening.queue)];
  const line: ComponentChildren[] = [left && <><Moon /><span class="unseen">Sleep timer: </span>{left}</>, place, ...shortFacts(facts)].filter(Boolean);
  if (asks) return <section class="dock" aria-label="Full songs" ref={box}><Notice listening={listening} close={() => page.closeDock()} /></section>;
  return (
    <section class={`dock c${song.colour} ${small ? "small" : ""}`} aria-label="Full songs" ref={box}>
      {trouble && (
        <div class="word">
          <p role={news === "asleep" ? "status" : "alert"}>{trouble}</p>{/* whoever has fallen asleep is not to be woken up */}
          {(news === "slow" || news === "away") && go("Try again", () => { if (room.current) listening.show(room.current, Video); })}
          {news === "over" && !mine.keep && go("Keep playing", () => listening.keep(true))}
          {news === "asleep" && go("Go on", () => listening.wake())}
        </div>
      )}
      <div class="screen">
        <p>{news === "" && "Loading YouTube's player…"}</p>
        <div class="video" ref={room} />
      </div>
      <a class="line" ref={name} {...page.link(song.page)}><SongArt song={song} /><span><span class="name" lang={langOf(facts.title)}>{facts.title}</span> <span class="facts"><Row facts={line} explicit={facts.explicit} /></span></span></a>
      <div class="tools">
        {narrow && !low && <Key word={mine.small ? "Larger" : "Smaller"} onClick={() => listening.resize(!mine.small)} />}
        <Key word="Close" onClick={() => page.closeDock()} />
      </div>
      <div class="choices">
        {!few && <Key word="Back" onClick={() => listening.back()} />}
        <Key word="Next" onClick={() => listening.next()} />
        {!few && <Key word="Up next" aria-expanded={listening.listed} onClick={() => page.upNext(!listening.listed)} />}
        {!few && <Key word="More" aria-haspopup="dialog" onClick={() => page.open(page.panel?.row === row ? null : song)} />}
        <a class="source" href={`https://www.youtube.com/watch?v=${listening.videoOf(row)}`} target="_blank" rel="noopener"><img src={placed("/youtube-icon.svg")} width={34} height={24} alt="" /><span>YouTube</span></a>
      </div>
      <p class="unseen" role="status">{news === "playing" ? `Now playing: ${facts.title}` : ""}</p>
    </section>
  );
}

const ACCEPT: [address: string, text: string][] = [
  [placed("/terms"), "Our terms"],
  [placed("/privacy"), "Our privacy page"],
  ["https://www.youtube.com/t/terms", "YouTube's Terms of Service"],
  ["http://www.google.com/policies/privacy", "Google's Privacy Policy"],
];

/**
 * What YouTube wants the visitor to know and to accept before its player comes. Nothing from YouTube is loaded before the answer.
 * The style sheet keeps the answers from taking a tap for a moment: the second one of a double tap on "Full song" may land there.
 */
function Notice({ listening, close }: { listening: Listening; close: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);
  return (
    <div class="ask">
      <h2 tabIndex={-1} ref={heading}>Full songs play in YouTube's player</h2>
      <p>YouTube then sees your internet address, may keep data on your device and may show adverts. A song uses about 10 to 30&nbsp;MB.</p>
      <p>By playing you accept:</p>
      <ul>
        {ACCEPT.map(([address, text]) => <li key={address}><a href={address} target="_blank" rel="noopener">{text}</a></li>)}
      </ul>
      <div class="answers">
        {listening.radio ? <button type="button" class="button strong" onClick={() => listening.agree(listening.mine.keep)}>Play the radio</button> : (
          <>
            <button type="button" class="button strong" onClick={() => listening.agree(true)}>Play, and keep going</button>
            <button type="button" class="button" onClick={() => listening.agree(false)}>{coming(listening.queue).length ? "Play only these songs" : "Play only this song"}</button>
          </>
        )}
        <button type="button" class="button" onClick={close}>Not now</button>
      </div>
    </div>
  );
}
