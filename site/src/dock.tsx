// The dock: YouTube's player at the bottom of the window, always in sight, with nothing in front of it. Rule 12 and section 7.9 of HANDOVER.md.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Listening } from "./listening.ts";
import type { Page, Shown } from "./page.ts";
import { SongLine } from "./song.tsx";

/** What to say when no song plays. */
const TROUBLE: Partial<Record<Listening["news"], string>> = {
  blocked: "Tap the play button in the video.",
  slow: "The song has not started yet. Tap the play button in the video, or try again.",
  away: "YouTube cannot be reached.",
  failed: "YouTube cannot play this video here.",
  passing: "YouTube cannot play this video here. The next song comes in a moment.",
  stopped: "YouTube could not play three songs in a row. Please choose another one.",
  over: "That was the last song.",
};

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

interface Props { page: Page; listening: Listening; /** The one that plays */ song: Shown }

export function Dock({ page, listening, song }: Props) {
  const { asks, mine, news } = listening;
  const box = useRef<HTMLElement>(null);
  const name = useRef<HTMLAnchorElement>(null);
  const room = useRef<HTMLDivElement>(null);

  // How much of the window the dock takes: search results, panels and the end of the page stay clear of it.
  useLayoutEffect(() => {
    const dock = box.current;
    if (!dock) return;
    const { style } = document.documentElement;
    const measure = () => style.setProperty("--dock", `${Math.ceil(innerHeight - dock.getBoundingClientRect().top)}px`);
    const watch = new ResizeObserver(measure);
    measure();
    watch.observe(dock);
    return () => {
      watch.disconnect();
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
  if (asks) return <section class="dock" aria-label="Full songs" ref={box}><Notice listening={listening} close={() => page.closeDock()} /></section>;
  return (
    <section class={`dock wall c${song.colour} ${small ? "small" : ""}`} aria-label="Full songs" ref={box}>
      {trouble && (
        <div class="word">
          <p role="alert">{trouble}</p>
          {(news === "slow" || news === "away") && <button type="button" class="button" onClick={() => { if (room.current) listening.show(room.current); }}>Try again</button>}
          {news === "over" && !mine.keep && <button type="button" class="button" onClick={() => listening.keep(true)}>Keep playing</button>}
        </div>
      )}
      <a class="line" ref={name} {...page.link(song.page)}><SongLine facts={song.facts} /></a>
      <div class="tools">
        {narrow && !low && <button type="button" onClick={() => listening.resize(!mine.small)}>{mine.small ? "Larger" : "Smaller"}</button>}
        <button type="button" onClick={() => page.closeDock()}>Close</button>
      </div>
      <div class="screen">
        <p>{news === "away" ? "" : "Loading YouTube's player…"}</p>
        <div class="video" ref={room} />
      </div>
      <div class="choices">
        {!few && <button type="button" onClick={() => listening.back()}>Back</button>}
        <button type="button" onClick={() => listening.next()}>Next</button>
        {!few && <button type="button" aria-expanded={listening.listed} onClick={() => page.upNext(!listening.listed)}>Up next</button>}
        {!few && <button type="button" aria-haspopup="dialog" onClick={() => page.open(page.panel?.row === song.row ? null : song)}>More</button>}
        <a class="source" href={`https://www.youtube.com/watch?v=${listening.videoOf(song.row)}`} target="_blank" rel="noopener"><img src="/youtube-icon.svg" width={29} height={20} alt="" /> <span>YouTube</span></a>
      </div>
      <p class="unseen" role="status">{news === "playing" ? `Now playing: ${song.facts.title}` : ""}</p>
    </section>
  );
}

const ACCEPT: [address: string, text: string][] = [
  ["/terms", "Our terms"],
  ["/privacy", "Our privacy page"],
  ["https://www.youtube.com/t/terms", "YouTube's Terms of Service"],
  ["http://www.google.com/policies/privacy", "Google's Privacy Policy"],
];

/** What YouTube wants the visitor to know and to accept before its player comes. Nothing from YouTube is loaded before the answer. */
function Notice({ listening, close }: { listening: Listening; close: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => heading.current?.focus(), []);
  return (
    <div class="ask">
      <h2 tabIndex={-1} ref={heading}>Full songs play in YouTube's player</h2>
      <p>YouTube then sees your internet address, may keep data on your device and may show adverts. A song uses about 10 to 30 MB.</p>
      <p>By playing you accept:</p>
      <ul>
        {ACCEPT.map(([address, text]) => <li key={address}><a href={address} target="_blank" rel="noopener">{text}</a></li>)}
      </ul>
      <div class="row">
        <button type="button" class="button strong" onClick={() => listening.agree(true)}>Play, and keep going</button>
        <button type="button" class="button" onClick={() => listening.agree(false)}>Play only this song</button>
        <button type="button" class="button" onClick={close}>Not now</button>
      </div>
    </div>
  );
}
