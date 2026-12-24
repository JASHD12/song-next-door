// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Songs, Store, Visit, Vote, Votes } from "../contracts.ts";

export interface VotesNeeds { store: Store; songs: Songs; visit: Visit; /** "" for none: then nothing is sent */ site: string; fetch: typeof fetch }

export class PhoneVotes implements Votes {
  constructor(readonly needs: VotesNeeds) {}
  send(_vote: Vote): void {}
}
