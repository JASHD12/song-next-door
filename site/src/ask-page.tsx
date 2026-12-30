// "Ask for a song", at /?my=ask: a wish in the visitor's own words, five songs, and taps to change them. This file only draws. What happens is in
// ask/session.ts, how it is found out in ask/turn.ts, and docs/AI.md explains all of it. It is only there when the feature is on: ASK_ON in settings.ts.
import "./ask.css";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useReducer, useState } from "preact/hooks";
import { LONGEST, myPage } from "./address.ts";
import { langOf, SongArt } from "./art.tsx";
import { CARE, HEALTH } from "./ask/care.ts";
import { aboutHealth, type Tongue } from "./ask/danger.ts";
import type { About } from "./ask/graph-file.ts";
import { ASK_MODEL, ASK_SEARCH, MODEL_NAMES, SPEECH_NAME, WISHES_A_DAY } from "./ask/settings.ts";
import { MOST_MS, MOST_WISH } from "./ask/shapes.ts";
import { aboutSongs, sourceOf } from "./ask/source.ts";
import { mayAsk, Session } from "./ask/session.ts";
import { choiceText, sorryText } from "./ask/tell.ts";
import { SongCard } from "./cards.tsx";
import { carried, type MayAsk } from "./events.ts";
import { placed } from "./folder.ts";
import type { Library } from "./library.ts";
import type { Page, Shown } from "./page.ts";
import { Head } from "./pieces.tsx";
import { usePlace } from "./place.ts";
import { MIC_ON } from "./settings.ts";
import { SongLine } from "./song.tsx";
import { useStay } from "./stay.ts";

/** A moment and a language, a time and a place, and Hinglish */
const EXAMPLES = ["Something sad from old Hindi films, for a rainy evening", "Punjabi party songs from the last five years", "Arijit Singh ke romantic gaane"];

/** It stays while the visitor is on another page of the site */
let session: Session | null = null;

export function Ask({ page, lib }: { page: Page; lib: Library }) {
  if (!session || session.forgotten !== page.forgotten) session = new Session(page, lib); // "Delete everything" forgets the talk too
  const s = session;
  const [, draw] = useReducer((n: number) => n + 1, 0);
  /** What our server says about today. undefined: not yet. null: it does not answer */
  const [may, know] = useState<MayAsk | null | undefined>();
  const place = useStay();
  usePlace(page);
  const look = () => { know(undefined); void mayAsk().then(know); };
  useEffect(look, []);
  useEffect(() => {
    if (s.agreed) s.prepare();
    s.tell = () => draw(undefined);
    draw(undefined);
    return () => {
      s.tell = () => {};
      s.stop(); // whoever goes on to a song wants no more of our server
    };
  }, [s]);

  // What was typed into the search, also when this page was open already
  useEffect(() => {
    if (!carried.wish) return;
    s.carry(carried.wish);
    carried.wish = "";
    if (s.care) place.current = { at: "care" };
    draw(undefined);
  }, [page.look.count]);

  // Covers and clips for the five songs. Not while the dock is open, because nothing from Apple may stand beside YouTube's player
  const open = page.listening?.open;
  useLayoutEffect(() => { if (s.songs && !open) page.apple?.want(s.songs.map(({ song }) => song.id)); }, [s.songs, open]);

  const spent = may && may.again > Date.now() && !s.asks.length ? may.again : 0;
  // Then the page opens by itself
  useEffect(() => { if (!spent) return; const t = setTimeout(() => draw(undefined), spent - Date.now() + 100); return () => clearTimeout(t); }, [spent]);
  /** The box is there */
  const ready = s.agreed && (s.asks.length > 0 || (may?.on === true && !spent));
  /** The button that was tapped goes: the reading position moves to what was asked */
  const then = (does: () => void) => () => { does(); place.current = { at: s.care && !s.busy ? "care" : "asked" }; };
  return (
    <section class="list wishes" aria-labelledby="title">
      <Head title="Ask for a song" colour={5}><p>Say it in your own words. An AI reads them, and our own song list decides what is true.</p></Head>
      {s.care && <Care key={s.care} first={s.care} song={() => { s.song(ready); place.current = { at: s.busy ? "asked" : ready ? "wish-says" : "title" }; draw(undefined); }} />}
      {may === undefined && !s.asks.length ? <p class="notice wait" role="status">One moment…</p>
        : may === null && !s.asks.length ? <Sorry says={sorryText("offline")}><button type="button" class="button strong" onClick={() => { place.current = { at: "title" }; look(); }}>Try again</button><Ways page={page} /></Sorry>
        : may && !may.on ? <Sorry says="The AI is not available right now. Search and song finder work as always."><Ways page={page} /></Sorry>
        : spent ? <Sorry says={sorryText("limit", spent)}><Ways page={page} /></Sorry>
        : !s.agreed ? <Notice page={page} yes={() => { place.current = { at: "wish-says" }; s.agree(); draw(undefined); }} />
        : (
          <>
            {s.asks.length > 0 && (s.busy || s.songs || s.sorry || s.question || !s.care) && <Answer page={page} lib={lib} s={s} then={then} />}
            <Box s={s} then={then} draw={() => draw(undefined)} quiet={() => page.player?.stop()} />
          </>
        )}
    </section>
  );
}

/** In the place of songs, when a wish sounds as if somebody were in danger: ask/danger.ts. All of its words are in ask/care.ts. The box below stays as it is */
function Care({ first, song }: { first: Tongue; song: () => void }) {
  const [tongue, say] = useState(first), other = tongue === "hi" ? "en" : "hi", { says, helps, meant, other: change } = CARE[tongue];
  return (
    <div id="care" class="told-first care" tabIndex={-1} role="region" aria-labelledby="care-says" lang={tongue}>
      <p id="care-says">{says}</p>
      <ul>{helps.map(({ before, link, to, after }) => <li key={to}>{before}<a href={to} {...(to.startsWith("tel:") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>{link}</a>{after}</li>)}</ul>
      <div class="steps">
        <button type="button" class="button" onClick={song}>{meant}</button>
        <button type="button" class="button" lang={other} onClick={() => say(other)}>{change}</button>
      </div>
    </div>
  );
}

/** Everything that it says is true of the code. New words with a new meaning: a new NOTICE in ask/shapes.ts, and then everybody is asked again */
const Notice = ({ page, yes }: { page: Page; yes: () => void }) => (
  <div class="told-first">
    <h2 id="first">Before you ask</h2>
    <p><b>You talk to an AI here, not to a person.</b> It can be wrong.</p>
    <ul>
      <li>What you type goes to our server and to two AI models at Cloudflare. We do not store your words.</li>
      {MIC_ON && <li>You can also speak. After a tap on “Speak” the microphone listens for 10 seconds at most. The sound goes to our server, and from there to a second AI model at Cloudflare, {SPEECH_NAME}, which turns it into words. We do not store the sound. You see the words before you ask.</li>}
      <li>Please write {MIC_ON && "and say "}nothing private.</li>
      <li>There is room for about {WISHES_A_DAY} wishes a day, for all visitors together{MIC_ON && ", and fewer when many of them are spoken"}.</li>
    </ul>
    <p>Nothing is sent before you say yes.</p>
    <div class="steps">
      <button type="button" class="button strong" aria-describedby="first" onClick={yes}>Yes, I agree</button>
      <a class="button" {...page.link(myPage("finder"))}>No, use the song finder</a>
    </div>
    <details class="sources">
      <summary>More about it</summary>
      <ul>
        <li>{MODEL_NAMES[ASK_MODEL]} reads your words, chooses among songs and writes a sentence. A small model turns your words into numbers for our search. Songs and reasons come from our own list.</li>
        <li>We keep what the AI understood, such as “Hindi, sad”, so that the same wish needs no AI the next time. After two weeks at most it is gone everywhere.</li>
        <li>The AI is new here. Before it came here only our own tests had tried it, no real people.</li>
        <li>The room for wishes is spread over the day. If there is none left, we say when to come back.</li>
      </ul>
      <p><a href={placed("/privacy")} target="_blank">Privacy</a></p>
    </details>
  </div>
);

/** Opens the search. words: what the visitor wrote for the AI stands there already, so nobody types it twice */
function searchFor(words: string): void {
  const q = document.getElementById("q") as HTMLInputElement | null;
  if (!q) return;
  q.focus();
  if (!words) return;
  q.value = words.slice(0, LONGEST);
  q.dispatchEvent(new Event("input", { bubbles: true }));
}
/** The ways that need no AI */
const Ways = ({ page, words = "" }: { page: Page; words?: string }) => (
  <>
    <button type="button" class="button" onClick={() => searchFor(words)}>Search by name</button>
    <a class="button" {...page.link(myPage("finder"))}>Song finder</a>
  </>
);
const Sorry = ({ says, children }: { says: string; children: ComponentChildren }) => (
  <div class="notice" role="alert">
    <p lang={langOf(says)}>{says}</p>
    <div class="steps">{children}</div>
  </div>
);

type Then = (does: () => void) => () => void;

function Answer({ page, lib, s, then }: { page: Page; lib: Library; s: Session; then: Then }) {
  const { songs, sentence, question, sorry } = s;
  const steps = s.busy ? [...s.done, s.now] : s.done, health = s.asks.reduce<Tongue | null>((had, ask) => had ?? aboutHealth(ask), null);
  return (
    <div class={s.busy && !songs ? "answer wait" : "answer"} aria-busy={s.busy}>
      <p id="asked" tabIndex={-1}><span class="unseen">You asked: </span>{s.asks.map((ask, i) => <span key={i} lang={langOf(ask)}>{i > 0 && <i aria-hidden="true"> › </i>}{ask}</span>)}</p>
      <p class="trail" role="status">{steps.map((step, i) => <span key={i} class={s.busy && i === steps.length - 1 ? "now" : undefined}>{i > 0 && <i aria-hidden="true"> › </i>}{step}{i < steps.length - 1 && <span class="unseen">. </span>}</span>)}</p>
      {s.busy && (
        <div class="steps">
          <button type="button" class="button" onClick={then(() => s.stop())}>Stop</button>
          <p class="quiet" role="status">{s.slow ? `The AI gets ${MOST_MS / 1000} seconds at most. You can wait, or stop and use the search.` : ""}</p>
        </div>
      )}
      {health && songs && <p class="says" lang={health}>{HEALTH[health]}</p>}
      {songs && (
        <div class="street">
          <h2 class="unseen">Songs for your wish</h2>
          <ul class="cards">{songs.map((dealt, i) => <SongCard key={dealt.song.id} page={page} here={null} dealt={dealt} large={i === 0} />)}</ul>
        </div>
      )}
      {sentence && <p class="says"><span lang={langOf(sentence.text)}>{sentence.text}</span>{sentence.ai && <small>Written by the AI</small>}</p>}
      {sorry && (
        <Sorry says={sorry.text || sorryText(sorry.why, sorry.again)}>
          {sorry.why === "refused" ? <button type="button" class="button strong" onClick={() => location.reload()}>Load the page again</button>
            : /^(busy|down|slow|offline|files|stopped)$/.test(sorry.why) && <button type="button" class="button strong" onClick={then(() => s.again())}>Try again</button>}
          {/* The AI has read these four and found nothing: there the search would not either */}
          <Ways page={page} words={/^(other|missing|unknown|none)$/.test(sorry.why) ? "" : s.words} />
        </Sorry>
      )}
      {!s.busy && songs && (
        <div class="turns" role="group" aria-label="Change these songs">
          {s.changes.map((change) => <button key={change.says} type="button" class="button" onClick={then(() => s.change(change))}>{change.says}</button>)}
          <button type="button" class="button" onClick={then(() => s.more())}>Other songs</button>
          {s.shallow && <button type="button" class="button" onClick={then(() => s.deeper())}>Search deeper</button>}
        </div>
      )}
      {!s.busy && songs && SOURCES && <Sources key={songs.map(({ song }) => song.id).join()} folder={placed(`/data/${lib.file.version}/ask`)} songs={songs.map(({ song }) => song)} />}
      {!s.busy && question && (
        <div class="question" role="group" aria-labelledby="question">
          <h2 id="question" lang={langOf(question.text)}>{question.text}</h2>
          {question.beside && <p class="quiet">You don’t have to answer. A tap brings five other songs.</p>}
          <div class="steps">
            {question.choices.map((choice) => {
              const [song] = choice.is === "song" ? page.painted([choice.of]) : [];
              return <button key={JSON.stringify(choice)} type="button" class={song ? "button line" : "button"} onClick={then(() => s.choose(choice))}>{song ? <><SongArt song={song} /><SongLine facts={song.facts} /></> : choiceText(lib, choice)}</button>;
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const SOURCES = ASK_SEARCH.split(",").includes("graph");
/** Who made and who sings these songs, with links to where it is written. Below the cards and closed at first: on a card stands Apple's cover, and nothing beside it may point elsewhere */
function Sources({ folder, songs }: { folder: string; songs: Shown[] }) {
  const [got, set] = useState<Map<number, About> | "waiting" | "failed" | null>(null);
  const load = () => { set("waiting"); aboutSongs(folder, songs.map(({ row }) => row)).then(set, () => set("failed")); };
  return (
    <details class="sources" onToggle={(e) => { if (e.currentTarget.open && (!got || got === "failed")) load(); }}>
      <summary>Who made these songs, and where we know it from</summary>
      {got === null || typeof got === "string" ? <p class="quiet" role="status">{got === "failed" ? "Could not load this. Check your connection, then close and open it again." : "One moment…"}</p> : (
        <>
          <ul>{songs.map(({ row, facts }) => <li key={row}><b lang={langOf(facts.title)}>{facts.title}</b><Known about={got.get(row)} /></li>)}</ul>
          <p class="quiet">Facts from Wikidata and MusicBrainz, which are free for everybody. They can be wrong or missing.</p>
        </>
      )}
    </details>
  );
}
const Known = ({ about }: { about: About | undefined }) => (!about ? <span>We know neither the composer nor the voices.</span> : (
  <>
    <span>{about.music.length ? <>Music by {about.music.join(", ")} <SourceLink source={about.source} number={about.number} of="the music" otherwise={about.says} /></> : "Composer not known"}</span>
    {about.voices.map(([name, voice, item]) => <span key={name}>{name}, a {voice === 1 ? "woman" : "man"} <SourceLink source="wikidata person" number={item} of={name} otherwise="Wikidata" /></span>)}
  </>
));
function SourceLink({ source, number, of, otherwise }: { source: string; number: string; of: string; otherwise: string }) {
  const at = sourceOf(source, number);
  return at ? <a href={at.address} target="_blank" rel="noopener noreferrer" aria-label={`${at.name} about ${of} (opens in a new tab)`}>{at.name}</a> : <span class="quiet">({otherwise})</span>;
}

/** A file of its own, so that a build without it has nothing of it. It is asked for at once: a button that comes late moves what a finger aims at */
const coming = MIC_ON ? import("./ask/mic.tsx").catch(() => null) : null;
function Speak(all: { quiet: () => void; put: (words: string) => void }) {
  const [file, have] = useState<typeof import("./ask/mic.tsx") | null>(null);
  useEffect(() => { void coming?.then(have); }, []);
  return file && <file.Mic {...all} />;
}
function Box({ s, then, draw, quiet }: { s: Session; then: Then; draw: () => void; quiet: () => void }) {
  const on = s.asks.length > 0;
  const send = () => { if (s.text.trim()) then(() => s.wish(s.text))(); else document.getElementById("wish")?.focus(); };
  if (s.busy) return null;
  return (
    <form class="along" onSubmit={(e) => { e.preventDefault(); send(); }}>
      <label for="wish" id="wish-says" tabIndex={-1}>{on ? "Change your wish" : "What would you like to hear?"}</label>
      <p id="wish-hint" class="quiet">{on ? "For example: but older, or: without Arijit Singh" : "English, Hindi or Hinglish. A mood, a time, a singer, a film, a song you love."}</p>
      <textarea id="wish" rows={2} maxLength={MOST_WISH} enterkeyhint="send" aria-describedby="wish-hint" value={s.text} onInput={(e) => { s.text = e.currentTarget.value; }}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } }} />
      <button type="submit" class="button strong">Ask</button>
      {MIC_ON && <Speak quiet={quiet} put={(words) => { s.text = Array.from(`${s.text.trim()} ${words}`.trim()).slice(0, MOST_WISH).join(""); draw(); }} />}
      {on ? <button type="button" class="button" onClick={() => { s.afresh(); document.getElementById("wish")?.focus(); }}>Start again</button> : (
        <>
          <button type="button" class="button" onClick={then(() => s.help())}>Ask me questions</button>
          {s.likes.length > 0 && <button type="button" class="button" onClick={then(() => s.fromLikes())}>Songs like the ones I like</button>}
          <p class="try" id="try">Or try one of these:</p>
          <ul class="tries" aria-labelledby="try">{EXAMPLES.map((text) => <li key={text}><button type="button" class="button" onClick={then(() => { s.wish(text); draw(); })}>{text}</button></li>)}</ul>
        </>
      )}
    </form>
  );
}
