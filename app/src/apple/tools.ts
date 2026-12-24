// What the switches, the clips and the votes have in common.

/** Tells everybody who watches that something has changed */
export class Told {
  private readonly watchers = new Set<() => void>();
  watch(tell: () => void): () => void {
    const mine = () => tell(); // the same function may watch twice
    this.watchers.add(mine);
    return () => { this.watchers.delete(mine); };
  }
  protected tell(): void { for (const tell of [...this.watchers]) tell(); }
}

/** Is the app on the screen? React Native's AppState, or a pretend one in tests */
export interface OnScreen { readonly currentState: unknown; addEventListener(event: "change", tell: (now: string) => void): unknown }

/** Expo's fetch by itself sends and keeps cookies, and writes every answer that it may into a store of files */
export const QUIET = { credentials: "omit", headers: { "cache-control": "no-store" } } as const;

/**
 * A request that leaves nothing behind on the phone, and gives up after a while. Expo's fetch by itself takes
 * no notice of `cache`, and waits for ever.
 */
export function call(fetch: typeof globalThis.fetch, address: string, init: RequestInit = {}, patience = 20_000): Promise<Response> {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), patience);
  return fetch(address, { ...init, ...QUIET, headers: { ...init.headers, ...QUIET.headers }, signal: stop.signal });
}
