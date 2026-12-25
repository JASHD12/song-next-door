// What a model may read about a song: our own open facts from ask/<version>/texts.json, never the page's list, where Apple's facts are.
// The build packs them, because reading the JSON takes a server more time than it has for a whole answer (docs/AI.md):
// "SNDT", number of songs, where each text begins and where the last one ends (32 bits each, little-endian), then all texts.
/** Cloudflare's name of the model for meaning, and the words that it wants before a wish. The same as in the file of vectors, a test compares them */
export const MEANING = { model: "@cf/google/embeddinggemma-2", before: "task: search result | query: ", numbers: 256 };

const MARK = 0x534e4454;

export function pack(texts: string[]): Uint8Array<ArrayBuffer> {
  const parts = texts.map((t) => new TextEncoder().encode(t)), head = 12 + 4 * texts.length;
  const out = new Uint8Array(head + parts.reduce((n, p) => n + p.length, 0)), view = new DataView(out.buffer);
  view.setUint32(0, MARK);
  view.setUint32(4, texts.length, true);
  let at = head;
  parts.forEach((p, i) => {
    view.setUint32(8 + 4 * i, at, true);
    out.set(p, at);
    at += p.length;
  });
  view.setUint32(8 + 4 * texts.length, at, true);
  return out;
}

export class Texts {
  private readonly file: ArrayBuffer;
  private readonly head: DataView;
  readonly songs: number;

  constructor(file: ArrayBuffer) {
    this.file = file;
    this.head = new DataView(file);
    if (file.byteLength < 12 || this.head.getUint32(0) !== MARK) throw new Error("no file of texts");
    this.songs = this.head.getUint32(4, true);
  }

  of(row: number): string {
    if (row >= this.songs) return "";
    const from = this.head.getUint32(8 + 4 * row, true), to = this.head.getUint32(12 + 4 * row, true);
    return new TextDecoder().decode(new Uint8Array(this.file, from, to - from));
  }
}
