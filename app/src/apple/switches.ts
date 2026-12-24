// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Switches } from "../contracts.ts";

export interface SwitchesNeeds { /** "" for none: then everything stays off */ site: string; fetch: typeof fetch; now: () => number }

export class PhoneSwitches implements Switches {
  readonly clips: boolean = false;
  readonly old: boolean = false;
  constructor(readonly needs: SwitchesNeeds) {}
  async ask(): Promise<void> {}
  watch(_tell: () => void): () => void { return () => {}; }
}
