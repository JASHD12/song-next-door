// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Artists, ArtistSong, Clips, Key, Player, Playing, Store } from "../contracts.ts";

/** A clip that starts pauses the song, and a song that starts stops the clip: the player watches the clips, they do not know it */
export interface PlayerNeeds { /** PLAYER of settings.ts */ on: boolean; store: Store; artists: Artists; clips: Clips; now: () => number }

export class PhonePlayer implements Player {
  readonly on: boolean;
  readonly now: Playing | null = null;
  readonly queue: ArtistSong[] = [];
  readonly shuffled: boolean = false;
  readonly repeat: "none" | "all" | "single" = "none";
  readonly sleep: number | "song" | null = null;
  constructor(readonly needs: PlayerNeeds) { this.on = needs.on; }
  play(_list: Key[], _first?: Key): void {}
  toggle(): void {}
  pause(): void {}
  next(): void {}
  previous(): void {}
  seek(_seconds: number): void {}
  retry(): void {}
  playNext(_key: Key): void {}
  addToQueue(_key: Key): void {}
  takeOut(_place: number): void {}
  move(_from: number, _to: number): void {}
  shuffle(_on: boolean): void {}
  setRepeat(_mode: "none" | "all" | "single"): void {}
  setSleep(_after: number | "song" | null): void {}
  watch(_tell: () => void): () => void { return () => {}; }
}
