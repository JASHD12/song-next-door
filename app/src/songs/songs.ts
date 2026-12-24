// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Disk, Found, Kept, Key, Songs, Store } from "../contracts.ts";
import type { Library } from "../shared.ts";

export interface SongsNeeds { store: Store; disk: Disk; /** "" for none */ site: string; fetch: typeof fetch; now: () => number; rest: () => Promise<void> }

export class PhoneSongs implements Songs {
  readonly lib: Library | null = null;
  readonly version = "";
  constructor(readonly needs: SongsNeeds) {}
  async open(): Promise<void> {}
  async next(_rows: number[]): Promise<void> {}
  standIn(_row: number): boolean { return false; }
  find(_text: string): Found { return { songs: [], films: [], singers: [] }; }
  rowOf(_key: Key): number | undefined { return undefined; }
  keyOf(_row: number): Key { return "a:0"; }
  kept(row: number): Kept { return { key: this.keyOf(row), title: "", singers: [], film: "", year: 0, language: "" }; }
  async wait(_id: number): Promise<number | undefined> { return undefined; }
  watch(_tell: () => void): () => void { return () => {}; }
}
