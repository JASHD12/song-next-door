// The worker that reads pictures. It gets everything from pictures.ts and may load nothing and send nothing itself: site/public/_headers gives it
// a policy of its own. The name of this file is the one that stands there.
import { looksHindi, withHindi, type Word } from "../photo.ts";
import { createOCREngine, type OCREngine } from "./engine.js";
import { prepare, without, wordsIn } from "./read.ts";

/** What the page asks for, one thing at a time */
export type Ask = { engine: Uint8Array<ArrayBuffer>; latin: Uint8Array<ArrayBuffer> } | { picture: Blob } | { hindi: Uint8Array<ArrayBuffer> };
/** hindi: there are lines that look like Hindi. Send its letters, and they are read too. words: null if this is no picture that the browser knows */
export type Told = { ready: true } | { part: number } | { hindi: true } | { words: Word[] | null; cut: boolean } | { failed: string };

// The engine tells its console about settings that it does not know. Our own faults go to the page
console.log = console.warn = console.error = () => {};

const tell = (told: Told) => postMessage(told);
let wasm: Uint8Array | undefined;
let latin: OCREngine | undefined;
let hindi: OCREngine | undefined;
/** The picture that waits for the letters of Hindi */
let waits: { image: ImageData; words: Word[]; cut: boolean } | undefined;

const open = async (letters: Uint8Array): Promise<OCREngine> => {
  if (!wasm) throw new Error("no engine");
  const engine = await createOCREngine({ wasmBinary: wasm });
  engine.loadModel(letters);
  return engine;
};
const second = () => {
  if (!waits || !hindi) return;
  const { image, words, cut } = waits;
  waits = undefined;
  tell({ words: withHindi(words, wordsIn(hindi, without(image, words))), cut });
};

async function answer(ask: Ask): Promise<void> {
  if ("engine" in ask) {
    wasm = ask.engine;
    latin = await open(ask.latin);
    return tell({ ready: true });
  }
  if ("hindi" in ask) {
    hindi = await open(ask.hindi);
    return second();
  }
  const picture = await createImageBitmap(ask.picture).catch(() => null);
  if (!picture) return tell({ words: null, cut: false });
  if (!latin) throw new Error("no engine");
  const { image, joined, cut } = prepare(picture);
  picture.close();
  const words = wordsIn(latin, image, (part) => tell({ part }));
  if (!looksHindi(joined, words)) return tell({ words, cut });
  waits = { image, words, cut };
  if (hindi) second();
  else tell({ hindi: true });
}

addEventListener("message", ({ data }: MessageEvent<Ask>) => { answer(data).catch((e: unknown) => tell({ failed: String(e) })); });
