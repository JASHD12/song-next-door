// A pretend YouTube for unit tests: the real listening.ts and video.ts run against it. The browser tests have their own, e2e/fake-youtube.cjs.
import { afterEach, beforeEach, vi } from "vitest";
import type { Pick } from "../src/rank.ts";

/** YouTube's player, as far as we use it. It answers at once, and does nothing that nobody asked for. */
class Tube {
  state = -1;
  at = 0;
  asked: string[] = [];
  constructor(_: unknown, private readonly how: { videoId: string; events: { onReady(): void; onStateChange(e: { data: number }): void; onError(): void; onAutoplayBlocked(): void } }) {
    yt.tube = this;
    yt.tubes++;
    queueMicrotask(() => { how.events.onReady(); this.begin(how.videoId); });
  }
  say(data: number) { this.state = data; this.how.events.onStateChange({ data }); }
  fail() { this.how.events.onError(); }
  block() { this.how.events.onAutoplayBlocked(); }
  begin(video: string) {
    this.asked.push(video);
    this.at = 0;
    this.say(-1);
    if (!yt.slow) this.say(1);
  }
  loadVideoById(video: string) { this.begin(video); }
  playVideo() { this.asked.push("play"); this.say(1); }
  pauseVideo() { this.asked.push("pause"); if (this.state === 1 || this.state === 3) this.say(2); }
  seekTo(at: number) { this.at = at; }
  getCurrentTime() { return this.at; }
  getPlayerState() { return this.state; }
  destroy() {}
}

/** What a test sees of the pretend YouTube, and how it steers it and the page */
export const yt = {
  tube: undefined as unknown as Tube,
  /** So many players there were */
  tubes: 0,
  /** Every video stays on its way until the test lets it begin */
  slow: false,
  /** The second half of YouTube's script stays on its way until come() */
  late: false,
  come: () => {},
  hidden: false,
  /** The songs that were heard to their end */
  heard: [] as number[],
  /** The songs that are asked for after this one */
  after: async (_row: number, _without: number[], _most: number): Promise<Pick[]> => [],
};
export const pick = (row: number): Pick => ({ row, reason: 0, because: 0 });
const looks = new Set<() => void>();
/** The visitor leaves the page, or comes back. */
export const look = (hidden: boolean) => {
  yt.hidden = hidden;
  for (const f of [...looks]) f();
};
export const soon = () => vi.advanceTimersByTimeAsync(0);

let Player: typeof import("../src/video.ts").Video;
/** The dock gives the player its room. */
export const show = (l: Listening) => l.show({ append: () => {}, replaceChildren: () => {} } as unknown as HTMLElement, Player);

/** The dock is open, and song 1 plays. keep: our picks go on after it. */
export async function open(keep = true) {
  vi.stubGlobal("localStorage", { getItem: () => JSON.stringify({ agreed: 1, keep, small: false }), setItem: () => {} });
  vi.resetModules(); // video.ts remembers that it has YouTube's script
  const [{ Listening }, { Own }, video] = await Promise.all([import("../src/listening.ts"), import("../src/mine.ts"), import("../src/video.ts")]);
  Player = video.Video;
  const l = new Listening({ tell: () => {}, after: (...asked) => yt.after(...asked), heard: (row) => yt.heard.push(row), passed: () => {} }, new Own(() => {}));
  l.know(Array.from({ length: 100 }, (_, row) => `v${row}`));
  start(l, 1);
  await soon();
  return l;
}
type Listening = Awaited<ReturnType<typeof open>>;
/** The visitor opens the dock with this song. */
export function start(l: Listening, row: number): void {
  l.play(row);
  show(l);
}
/** The visitor closes the dock. */
export function shut(l: Listening): void {
  l.close();
  l.hide();
}
export const toCome = (l: Listening) => l.queue.songs.slice(l.queue.at + 1).map((e) => e.row);

/** The tabs of the browser: each hears what the others say, at once. */
const tabs = new Set<Tab>();
class Tab {
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor(readonly name: string) { tabs.add(this); }
  postMessage(data: unknown) { for (const tab of tabs) if (tab !== this && tab.name === this.name) tab.onmessage?.({ data }); }
  close() { tabs.delete(this); }
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T22:00:00+05:30") });
  looks.clear();
  tabs.clear();
  vi.stubGlobal("BroadcastChannel", Tab);
  Object.assign(yt, { tubes: 0, slow: false, late: false, hidden: false, heard: [] });
  yt.after = async (_, without, most) => Array.from({ length: 50 }, (_, i) => 50 + i).filter((row) => !without.includes(row)).slice(0, most).map(pick);
  // As YouTube's own script does it (read on 24 December 2026): "var YT" at its top level makes a name that nobody can delete, and
  // whoever finds it filled thinks that the second half is on its way already.
  const window: { YT?: object | undefined; onYouTubeIframeAPIReady?: () => void } = {};
  const script = () => {
    if (!("YT" in window)) Object.defineProperty(window, "YT", { writable: true, configurable: false });
    if (window.YT) return;
    window.YT = { loading: 1 };
    yt.come = () => { Object.assign(window.YT!, { Player: Tube }); window.onYouTubeIframeAPIReady?.(); };
    if (!yt.late) yt.come();
  };
  vi.stubGlobal("window", window);
  vi.stubGlobal("location", { origin: "https://example.org", href: "https://example.org/" });
  vi.stubGlobal("history", { state: null, replaceState: () => {} });
  vi.stubGlobal("addEventListener", () => {});
  vi.stubGlobal("document", {
    get hidden() { return yt.hidden; }, activeElement: null, body: null, getElementById: () => null,
    addEventListener: (_: string, f: () => void) => looks.add(f), removeEventListener: (_: string, f: () => void) => looks.delete(f),
    createElement: () => ({}),
    head: { append: () => queueMicrotask(script) },
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
