// Search by meaning in the visitor's browser: one bit for each of the 256 numbers of a song, 0.47 MB in all.
// The file is made by engine/assistant/vectors.py. The vector of the wish comes from our server, which asks a model for it.

const HEAD = 24; // "SNDV" and five numbers of 32 bits

export class Meaning {
  /** Cloudflare's name of the model that made the songs' vectors. A wish needs the same one */
  readonly model: string;
  readonly data: string;
  readonly songs: number;
  private readonly bytes: number;
  private readonly bits: Uint8Array;

  constructor(file: ArrayBuffer) {
    const head = new DataView(file);
    if (file.byteLength < HEAD || head.getUint32(0) !== 0x534e4456) throw new Error("no file of vectors");
    const [form, bits, songs, size, text] = [4, 8, 12, 16, 20].map((at) => head.getUint32(at, true)) as [number, number, number, number, number];
    const about = JSON.parse(new TextDecoder().decode(new Uint8Array(file, HEAD, text))) as { cloudflare?: string; data?: string };
    this.bytes = size / 8;
    this.songs = songs;
    if (form !== 1 || bits !== 1 || file.byteLength !== HEAD + text + songs * this.bytes) throw new Error("vectors of another form");
    this.model = about.cloudflare ?? "";
    this.data = about.data ?? "";
    this.bits = new Uint8Array(file, HEAD + text);
  }

  /** Closeness of a wish to every song: a number of the wish is added where the song's bit is 1, else taken away. */
  near(wish: ArrayLike<number>): Float32Array {
    // Eight bits at a time, from a table: about 1 ms for all songs instead of 6
    const table = new Float32Array(this.bytes * 256);
    for (let p = 0; p < this.bytes; p++) for (let c = 0; c < 256; c++) {
      let sum = 0;
      for (let k = 0; k < 8; k++) sum += (c >> (7 - k)) & 1 ? (wish[p * 8 + k] ?? 0) : -(wish[p * 8 + k] ?? 0);
      table[p * 256 + c] = sum;
    }
    const out = new Float32Array(this.songs);
    for (let i = 0; i < this.songs; i++) {
      let sum = 0;
      for (let p = 0; p < this.bytes; p++) sum += table[p * 256 + (this.bits[i * this.bytes + p] ?? 0)] ?? 0;
      out[i] = sum;
    }
    return out;
  }

  /** A song as a wish, to find songs like it: 1 and -1 */
  of(row: number): Int8Array {
    return Int8Array.from({ length: this.bytes * 8 }, (_, d) => (((this.bits[row * this.bytes + (d >> 3)] ?? 0) >> (7 - (d & 7))) & 1 ? 1 : -1));
  }

  /** From 0 to 1: how many of the numbers of two songs have the same sign */
  alike(a: number, b: number): number {
    let same = 0;
    for (let p = 0; p < this.bytes; p++) {
      let x = ~((this.bits[a * this.bytes + p] ?? 0) ^ (this.bits[b * this.bytes + p] ?? 0)) & 255;
      for (; x; x &= x - 1) same++;
    }
    return same / (this.bytes * 8);
  }
}

/** The vector as the server sends it: base64 of 256 numbers of 8 bits. null if it is something else */
export function vectorOf(text: string): Int8Array | null {
  if (!/^[A-Za-z0-9+/]{342}==$/.test(text)) return null;
  return Int8Array.from(atob(text), (c) => (c.charCodeAt(0) << 24) >> 24);
}
