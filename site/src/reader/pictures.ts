// The page's side of the reader: it loads the reader's files from our own address, hands them and the pictures to the worker, and makes songs of
// the words that come back. Neither a picture nor a word of it leaves the device.
import { type Asked } from "../bring.ts";
import { fold } from "../fold.ts";
import type { Library } from "../library.ts";
import { songsIn, wholeTitles } from "../photo.ts";
import type { Ask, Told } from "./reading.ts";

/** The files in site/public/reader. LICENSES.txt there says where they come from */
const FILES = { engine: "tesseract-0.11.0.wasm.gz", latin: "eng-4.1.0.traineddata.gz", hindi: "hin-4.1.0.traineddata.gz" };
/** A file of the reader did not come: another try may help */
export class NotLoaded extends Error { override name = "NotLoaded"; }

/** unread: so many of the files were no picture that this browser can open. cut: a picture is longer than we read */
export interface Read { songs: Asked[]; unread: number; cut: boolean }

async function load(name: string, stop: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}reader/${name}`, { signal: stop });
    if (!answer.ok) throw new Error(`${answer.status}`);
    const bytes = new Uint8Array(await answer.arrayBuffer());
    // Some servers say that the file is packed, and then the browser has opened it already
    if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  } catch (e) {
    throw stop.aborted ? e : new NotLoaded(name, { cause: e });
  }
}

/** Reads the pictures one after the other. tell: the picture that is read now, 0 while the reader is on its way, and how much of it is done, up to 100 */
export async function songsFrom(lib: Library, pictures: Blob[], tell: (picture: number, part: number) => void, stop: AbortSignal): Promise<Read> {
  tell(0, 0);
  const [engine, latin] = await Promise.all([load(FILES.engine, stop), load(FILES.latin, stop)]);
  stop.throwIfAborted();
  const worker = new Worker(new URL("./reading.ts", import.meta.url), { type: "module" });
  let quit = () => {};
  /** Asks the worker and waits for an answer that is more than a sign of life */
  const ask = (what: Ask, part: (percent: number) => void = () => {}) => new Promise<Told>((done, fail) => {
    quit = () => fail(stop.reason);
    worker.onmessage = ({ data }: MessageEvent<Told>) => {
      if ("part" in data) part(data.part);
      else if ("failed" in data) fail(new Error(data.failed));
      else done(data);
    };
    worker.onerror = (e) => { e.preventDefault(); fail(new NotLoaded("worker")); };
    worker.postMessage(what, "picture" in what ? [] : Object.values(what).map((bytes: Uint8Array<ArrayBuffer>) => bytes.buffer));
  });
  const stopped = () => quit();
  stop.addEventListener("abort", stopped);
  try {
    await ask({ engine, latin });
    const read: Read = { songs: [], unread: 0, cut: false };
    for (const [i, picture] of pictures.entries()) {
      tell(i + 1, 0);
      let told = await ask({ picture }, (percent) => tell(i + 1, percent));
      if ("hindi" in told) told = await ask({ hindi: await load(FILES.hindi, stop) });
      stop.throwIfAborted();
      if (!("words" in told)) throw new Error("not what we asked for");
      if (!told.words) read.unread++;
      else read.songs.push(...songsIn(told.words));
      read.cut ||= told.cut;
    }
    return { ...read, songs: wholeTitles(lib, once(read.songs)) };
  } finally {
    stop.removeEventListener("abort", stopped);
    worker.terminate();
  }
}

/** Two pictures of one list often share a line, and the song that plays stands at the bottom once more */
export function once(songs: Asked[]): Asked[] {
  const seen = new Set<string>();
  return songs.filter(({ title, singer = "" }) => {
    const key = `${fold(title) || title} ${fold(singer).slice(0, 8) || singer}`;
    return !seen.has(key) && seen.add(key);
  });
}
