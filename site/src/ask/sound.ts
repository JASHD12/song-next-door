// The one form in which a spoken wish travels: WAV, one channel, 16,000 numbers of 16 bits a second. That is what the model works with anyway.
// The browser makes it (listen.ts), our server checks it (worker/src/ask/speech.ts). Because nothing in it is packed, its size says exactly how
// long it is, and so what it costs. In webm or mp4 a small file could hold an hour, and its own word about its length could be a lie.
export const RATE = 16_000;
/** Seconds of one wish */
export const MOST_SECONDS = 10;
export const LEAST_SECONDS = 0.3;
const HEAD = 44, BYTES = 2;
export const MOST_SOUND = HEAD + MOST_SECONDS * RATE * BYTES;

const WORDS: [number, string][] = [[0, "RIFF"], [8, "WAVE"], [12, "fmt "], [36, "data"]];
/** Place, size and value of every number in the head but the two lengths */
const NUMBERS: [number, 2 | 4, number][] = [[16, 4, 16], [20, 2, 1], [22, 2, 1], [24, 4, RATE], [28, 4, RATE * BYTES], [32, 2, BYTES], [34, 2, BYTES * 8]];

/** samples: from -1 to 1 */
export function wav(samples: Float32Array): ArrayBuffer {
  const body = new ArrayBuffer(HEAD + samples.length * BYTES), view = new DataView(body);
  for (const [at, word] of WORDS) for (let i = 0; i < 4; i++) view.setUint8(at + i, word.charCodeAt(i));
  for (const [at, size, n] of NUMBERS) if (size === 4) view.setUint32(at, n, true); else view.setUint16(at, n, true);
  view.setUint32(4, body.byteLength - 8, true);
  view.setUint32(40, body.byteLength - HEAD, true);
  samples.forEach((x, i) => view.setInt16(HEAD + i * BYTES, Math.round(Math.max(-1, Math.min(1, x)) * 32767), true));
  return body;
}

/** Seconds of sound in it. 0: it is not in our form, too short or too long */
export function secondsOf(body: ArrayBuffer): number {
  const long = body.byteLength - HEAD;
  if (long < LEAST_SECONDS * RATE * BYTES || body.byteLength > MOST_SOUND || long % BYTES) return 0;
  const view = new DataView(body);
  const word = (at: number) => String.fromCharCode(...new Uint8Array(body, at, 4));
  const right = WORDS.every(([at, w]) => word(at) === w) && NUMBERS.every(([at, size, n]) => (size === 4 ? view.getUint32(at, true) : view.getUint16(at, true)) === n)
    && view.getUint32(4, true) === body.byteLength - 8 && view.getUint32(40, true) === long;
  return right ? long / BYTES / RATE : 0;
}

const FRAME = RATE / 50; // 20 ms
const QUIET = 0.006; // of 1. Below that it is a room without a voice
const ROOM = 0.3 * RATE; // stays before the first and after the last loud moment: words begin and end softly
const LEAST_LOUD = 8; // moments of 20 ms

/** Takes the silence before and after the words away: it would cost time, bytes and units, and a model hears words in it that nobody said. null: there is nothing to hear */
export function heard(samples: Float32Array): Float32Array | null {
  const loud: number[] = [], power: number[] = [];
  for (let at = 0; at + FRAME <= samples.length; at += FRAME) {
    let sum = 0;
    for (let i = at; i < at + FRAME; i++) sum += (samples[i] ?? 0) ** 2;
    power.push(Math.sqrt(sum / FRAME));
  }
  const least = Math.max(QUIET, power.reduce((a, b) => Math.max(a, b), 0) * 0.08);
  power.forEach((p, i) => { if (p >= least) loud.push(i); });
  const [first = 0] = loud, last = loud.at(-1) ?? 0;
  if (loud.length < LEAST_LOUD) return null;
  const from = Math.max(0, first * FRAME - ROOM);
  return samples.slice(from, Math.min(samples.length, (last + 1) * FRAME + ROOM, from + MOST_SECONDS * RATE));
}
