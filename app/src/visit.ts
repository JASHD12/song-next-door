// Placeholder until the real part arrives. Its owner replaces the whole file.
import type { Dealt, From, Songs, Store, Visit } from "./contracts.ts";
import type { Card } from "./shared.ts";

export interface VisitNeeds { songs: Songs; store: Store; now: () => number; random: () => number; uuid: () => string }

export class PhoneVisit implements Visit {
  readonly rows: number[] = [];
  readonly sid: string;
  constructor(readonly needs: VisitNeeds) { this.sid = needs.uuid(); }
  opened(_row: number, _from: From): void {}
  liked(_row: number): void {}
  skipped(_row: number): void {}
  async deal(): Promise<Dealt> { return { cards: [], real: true }; }
  async home(): Promise<Card[]> { return []; }
  tap(): void {}
  forget(): void {}
  watch(_tell: () => void): () => void { return () => {}; }
}
