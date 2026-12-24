// What the player needs from a phone that can make sound. Section 8.2 of HANDOVER-APP.md, word for word.
// phone-sound.ts is the real one. src/test/sound.ts is the one for tests, which makes no sound and does what a test says.

export interface Playable { key: string; title: string; artist: string; cover: string; address: string }
export interface SoundState { index: number; playing: boolean; waiting: boolean; at: number; length: number; ended: boolean; error: string }

/**
 * What the words of SoundState mean here:
 * index: the place in the list of the song that is on. It also changes by itself: when a song ends, and by the buttons of the lock screen.
 * playing: it plays, or it will as soon as there is something to hear. waiting: there is nothing to hear yet.
 * ended: the last song of the list has ended, and nothing comes after it. After that, and after an error, only `load` brings sound again.
 * error: "" for none, GONE for a song whose file is no longer there, and any other text for a song that could not be played.
 */
export const GONE = "gone";

export interface Sound {
  load(songs: Playable[], index: number, at: number): void;
  play(): void;
  pause(): void;
  skipTo(index: number): void;
  seek(seconds: number): void;
  insert(song: Playable, index: number): void;
  remove(index: number): void;
  repeat(mode: "none" | "all" | "single"): void;
  watch(tell: (state: SoundState) => void): () => void;
  close(): void;
}
