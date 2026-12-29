// The microphone of "Ask for a song": listens for ten seconds at most and gives the sound in our one form (sound.ts). Nothing here runs before a tap,
// and nothing is kept. Browsers record in different forms, Chromium in webm, Safari in mp4. Each can read its own, so each turns it into ours itself.
import { sid } from "../events.ts";
import { heard, MOST_SECONDS, RATE, wav } from "./sound.ts";
import { MIC_NOTICE } from "./shapes.ts";

/** nothing: no voice in it. denied: the visitor or the browser says no. missing: there is no microphone. broken: another program has it, or the sound cannot be read */
export type NoSound = "nothing" | "denied" | "missing" | "broken";
export class Unheard extends Error {
  readonly why: NoSound;
  constructor(why: NoSound) { super(why); this.why = why; }
}

/** Has this browser all that it takes? Without https it has no `mediaDevices` */
export const canListen = (): boolean => typeof MediaRecorder === "function" && typeof OfflineAudioContext === "function" && Boolean(navigator.mediaDevices?.getUserMedia);

const whyNot = (error: unknown): NoSound => {
  const name = error instanceof Error ? error.name : "";
  return name === "NotAllowedError" || name === "SecurityError" ? "denied" : name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : "broken";
};

/** enough: the visitor says that this was all. gone: throw it away. on: from now on the microphone hears */
export async function listen(enough: AbortSignal, gone: AbortSignal, on: () => void): Promise<ArrayBuffer> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch (error) { throw new Unheard(whyNot(error)); }
  const parts: Blob[] = [];
  try {
    if (gone.aborted) throw new Unheard("nothing");
    const recorder = new MediaRecorder(stream);
    await new Promise<void>((done, no) => {
      const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
      const timer = setTimeout(stop, MOST_SECONDS * 1000);
      recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
      recorder.onstop = () => { clearTimeout(timer); done(); }; // also when the microphone is pulled out
      recorder.onerror = () => { clearTimeout(timer); no(new Unheard("broken")); };
      for (const signal of [enough, gone]) signal.addEventListener("abort", stop, { once: true });
      recorder.start();
      on();
      if (enough.aborted) stop();
    });
  } catch (error) {
    throw error instanceof Unheard ? error : new Unheard("broken");
  } finally {
    for (const track of stream.getTracks()) track.stop(); // the browser's sign that somebody listens goes out
  }
  if (gone.aborted) throw new Unheard("nothing");
  let sound: AudioBuffer;
  try {
    // It gives the sound back at the speed of this context
    sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await new Blob(parts).arrayBuffer());
  } catch { throw new Unheard(parts.length ? "broken" : "nothing"); }
  const one = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) sound.getChannelData(c).forEach((x, i) => { one[i] = (one[i] ?? 0) + x / sound.numberOfChannels; });
  const words = heard(one);
  if (!words) throw new Unheard("nothing");
  return wav(words);
}

/** Our server's answer. text: "" if the model heard no words */
export type Read = { text: string } | { why: "limit" | "busy" | "down" | "slow" | "offline" | "refused"; again: number };
export async function read(sound: ArrayBuffer, signal: AbortSignal, get: typeof fetch = fetch): Promise<Read> {
  try {
    const reply = await get("/api/ask/speech", { method: "POST", headers: { "content-type": "audio/wav", "x-notice": String(MIC_NOTICE), "x-visit": sid }, body: sound, signal });
    const { text, error, again } = (await reply.json().catch(() => ({}))) as { text?: unknown; error?: unknown; again?: unknown };
    if (reply.ok && typeof text === "string") return { text };
    return { why: error === "limit" || error === "busy" || error === "slow" ? error : reply.ok || reply.status >= 500 || reply.status === 429 ? "down" : "refused", again: Number(again) || 0 };
  } catch { return { why: "offline", again: 0 }; }
}
