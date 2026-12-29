// The button "Speak" beside the box of "Ask for a song". What was said is put into the box, where it can be read and changed. It never asks by itself.
// Only in a build with MIC_ON (settings.ts). Everything works without it too.
import "./mic.css";
import { useEffect, useState } from "preact/hooks";
import { langOf } from "../art.tsx";
import { canListen, listen, type NoSound, read, Unheard } from "./listen.ts";
import { sorryText } from "./tell.ts";

const NO: Record<NoSound, string> = {
  nothing: "We heard no words. Tap Speak to try again, or type your wish.",
  denied: "The microphone is not allowed here. You can allow it in the settings of your browser, or type your wish.",
  missing: "We found no microphone. Type your wish instead.",
  broken: "The microphone does not work right now. Try again, or type your wish.",
};
type State = "" | "asking" | "listening" | "reading";
const DOES: Record<State, string> = { "": "", asking: "Your browser asks if we may use the microphone.", listening: "Listening. Tap Stop when you are done, or wait: it ends after 10 seconds.", reading: "One moment, turning it into words…" };

/** quiet: whatever plays on the page stops, or the microphone would hear it. put: the words, into the box */
export function Mic({ quiet, put }: { quiet: () => void; put: (words: string) => void }) {
  const [state, go] = useState<State>("");
  const [says, say] = useState("");
  const [words, hold] = useState("");
  const [now] = useState<{ enough: AbortController; gone: AbortController }>(() => ({ enough: new AbortController(), gone: new AbortController() }));
  useEffect(() => {
    // Whoever leaves, or looks at another tab, is not listened to any more
    const away = () => { if (document.hidden) now.gone.abort(); };
    document.addEventListener("visibilitychange", away);
    return () => { document.removeEventListener("visibilitychange", away); now.gone.abort(); };
  }, []);
  if (!canListen()) return null;

  const speak = async () => {
    const [enough, gone] = [(now.enough = new AbortController()), (now.gone = new AbortController())];
    say("");
    hold("");
    quiet();
    go("asking");
    let problem = "";
    try {
      const sound = await listen(enough.signal, gone.signal, () => go("listening"));
      go("reading");
      const got = await read(sound, gone.signal);
      if (gone.signal.aborted) problem = "";
      else if (!("text" in got)) problem = sorryText(got.why, got.again);
      else if (!got.text) problem = NO.nothing;
      else { put(got.text); hold(got.text); }
    } catch (error) {
      problem = gone.signal.aborted ? "" : NO[error instanceof Unheard ? error.why : "broken"];
    }
    if (now.gone !== gone) return;
    say(problem);
    go("");
  };
  return (
    <div class={`mic ${state}`}>
      <button type="button" id="mic" class="button" aria-disabled={state === "asking" || state === "reading" || undefined} onClick={() => { if (!state) void speak(); else if (state === "listening") now.enough.abort(); }}>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">{state === "listening" ? <path d="M6 6h12v12H6z" /> : <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4Zm7-4h-2a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11Z" />}</svg>
        {state === "listening" ? "Stop" : "Speak"}
      </button>
      <p role="status">{DOES[state] || says || (words && <><span class="unseen">We heard: <span lang={langOf(words)}>{words}</span>. </span>Is this right? Change it if not, then tap Ask.</>)}</p>
    </div>
  );
}
