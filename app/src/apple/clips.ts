// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Clips, Switches } from "../contracts.ts";
import type { Track } from "../shared.ts";

export interface ClipsNeeds { switches: Switches }

export class PhoneClips implements Clips {
  readonly playing: number = 0;
  readonly waiting: boolean = false;
  constructor(readonly needs: ClipsNeeds) {}
  track(_id: number): Track | undefined { return undefined; }
  answered(_id: number): boolean { return true; }
  want(_ids: number[]): () => void { return () => {}; }
  start(_id: number): void {}
  stop(): void {}
  watch(_tell: () => void): () => void { return () => {}; }
}
