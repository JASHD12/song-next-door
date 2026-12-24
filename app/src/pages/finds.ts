// What the listener has opened from Search, newest first. Only in memory: it is gone with this run of the app, or when they clear the history.
import { Told } from "../apple/tools.ts";
import type { App, Key } from "../contracts.ts";

/** Something that Search finds and opens. A film and a singer are written the way openList() takes them */
export type Hit = { song: Key } | { film: string; of: number } | { singer: string };
export const nameOf = (hit: Hit) => JSON.stringify(hit);

/** So many are kept: as many as are quickly drawn for every letter */
const LAST = 5;

class Finds extends Told {
  hits: Hit[] = [];
  /** Nobody is told: a song that is opened again only goes to the top when nobody looks */
  add(hit: Hit): void { this.hits = [hit, ...this.hits.filter((other) => nameOf(other) !== nameOf(hit))].slice(0, LAST); }
  /** Search may still be open under another page, so it is told */
  forget(): void { this.hits = []; this.tell(); }
}

const all = new WeakMap<App, Finds>();
export function findsOf(app: App): Finds {
  let finds = all.get(app);
  if (!finds) all.set(app, (finds = new Finds()));
  return finds;
}
