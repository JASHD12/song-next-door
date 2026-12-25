// The dock: YouTube's player at the bottom of the window, always in sight, with nothing in front of it. Rule 12 and section 7.9 of HANDOVER.md.
// Also the buttons of a song that belong to it.
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { usualLink } from "./apps.ts";
import { placed } from "./folder.ts";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import { coming, type Queue } from "./queue.ts";
import { leftOf, Moon } from "./sleep.tsx";
import { Row } from "./song.tsx";
import { useKept } from "./kept.ts";
import { shortFacts } from "./words.ts";

interface Button { page: Page; song: Shown; /** The id of the title it belongs to */ described?: string }

/**
 * "Full song": a link to the visitor's usual app if they have chosen one. If not, it plays here if the song has a video, and otherwise opens
 * the other apps. It always looks the same, because the list of videos comes after the page. It names no service, not even the chosen one and
 * not for a screen reader, because Apple's cover may stand beside it: the dock and the panel do.
 */
export function FullSong({ page, song, described }: Button) {
  const at = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  // The link takes the place of the button when a choice comes, perhaps from another tab. The reading position stays.
  useKept(at, () => at.current?.focus());
  const { title, singers } = song.facts;
  const usual = page.awake && usualLink(page.own?.mine.usual, title, singers[0] ?? "");
  if (usual) return <a class="full" ref={at} href={usual} target="_blank" rel="noopener" aria-describedby={described} onClick={() => page.away(song)}>Full song<span class="unseen"> (opens in a new tab)</span></a>;
  const here = Boolean(page.listening?.videoOf(song.row));
  return <button type="button" class="full" ref={at} aria-haspopup={here ? undefined : "dialog"} aria-describedby={described} onClick={() => page.full(song)}>Full song</button>;
}

/** What else there is to do with a song: the visitor's own lists, and the other apps, for songs whose "Full song" plays here */
export const More = ({ page, song, described }: Button) => (
  <button type="button" class="dots" aria-haspopup="dialog" aria-label="More" aria-describedby={described} onClick={() => page.open(song)}>
    <svg viewBox="0 0 24 24" width={26} height={26} aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>
  </button>
);

/** While the dock is open: puts the song into the queue. In the room of clip and badge, which are gone then. */
export function Later({ listening, row, described }: { listening: Listening; row: number; described: string }) {
  const [said, say] = useState("");
  const box = useRef<HTMLDivElement>(null);
  // The buttons go when the song begins, and the words when it is over.
  useKept(box, () => box.current?.querySelector<HTMLElement>("button, p")?.focus());
  if (listening.asks || !listening.videoOf(row)) return null;
  if (row === listening.row) return <div class="now" ref={box}><p tabIndex={-1}>{TROUBLE[listening.news] ? "In the player" : "Playing now"}</p></div>;
  const at = coming(listening.queue).filter((e) => e.own).findIndex((e) => e.row === row);
  // Off, but still in reach: a button that vanished would take the reading position with it.
  const button = (done: boolean, before: string, after: string, words: string, tap: () => void) => (
    <button type="button" aria-disabled={done ? "true" : undefined} aria-describedby={described} onClick={() => { if (!done) { tap(); say(words); } }}>{done ? after : before}</button>
  );
  return (
    <div class="later" ref={box}>
      {button(at === 0, "Play next", "Plays next", "It plays after this song.", () => listening.playNext(row))}
      {button(at >= 0, "Add to queue", "In the queue", "It is the last of your songs now.", () => listening.add(row))}
      <span class="unseen" role="status">{said}</span>
    </div>
  );
}

/** What to say when no song plays. */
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
    listening.show(room.current);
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
          {(news === "slow" || news === "away") && go("Try again", () => { if (room.current) listening.show(room.current); })}
          {news === "over" && !mine.keep && go("Keep playing", () => listening.keep(true))}
          {news === "asleep" && go("Go on", () => listening.wake())}
        </div>
      )}
      <a class="line" ref={name} {...page.link(song.page)}><span><span class="name">{facts.title}</span> <span class="facts"><Row facts={line} explicit={facts.explicit} /></span></span></a>
      <div class="tools">
        {narrow && !low && <button type="button" onClick={() => listening.resize(!mine.small)}>{mine.small ? "Larger" : "Smaller"}</button>}
        <button type="button" onClick={() => page.closeDock()}>Close</button>
      </div>
      <div class="screen">
        <p>{news === "" && "Loading YouTube's player…"}</p>
        <div class="video" ref={room} />
      </div>
      <div class="choices">
        {!few && <button type="button" onClick={() => listening.back()}>Back</button>}
        <button type="button" onClick={() => listening.next()}>Next</button>
        {!few && <button type="button" aria-expanded={listening.listed} onClick={() => page.upNext(!listening.listed)}>Up next</button>}
        {!few && <button type="button" aria-haspopup="dialog" onClick={() => page.open(page.panel?.row === row ? null : song)}>More</button>}
        <a class="source" href={`https://www.youtube.com/watch?v=${listening.videoOf(row)}`} target="_blank" rel="noopener"><img src={placed("/youtube-icon.svg")} width={29} height={20} alt="" /> <span>YouTube</span></a>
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
