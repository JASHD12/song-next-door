// The off switch: the website's /app.json says if the app may show Apple's clips, and which of its builds are too old. Section 7.4 of HANDOVER-APP.md.
// Built in is "off", and nothing of the answer is ever stored. The website only takes away: a build that was made without clips never shows them,
// because the stores do not allow a server to switch on what their reviewers have not seen.
import { AppState, Platform } from "react-native";
import type { Switches } from "../contracts.ts";
import { BUILD, CLIPS } from "../settings.ts";
import { call, type OnScreen, Told } from "./tools.ts";

export interface SwitchesNeeds {
  /** "" for none: then everything stays off */
  site: string;
  fetch: typeof fetch;
  now: () => number;
  /** CLIPS of settings.ts: was this build made with clips? */
  clips?: boolean;
  /** These three are the phone's own. Tests bring others */
  os?: string;
  build?: number;
  screen?: OnScreen;
}

const HOUR = 3_600_000;
const PATIENCE = 10_000;

export class PhoneSwitches extends Told implements Switches {
  old = false;
  /** The last answer, and when we asked for it */
  private yes = false;
  private at = -Infinity;
  private asking: Promise<void> | undefined;
  /** What the watchers know */
  private known = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly needs: SwitchesNeeds) {
    super();
    // Timers stand still while the app is not on the screen, but the hour goes on
    (needs.screen ?? AppState).addEventListener("change", (now) => { if (now === "active") this.look(); });
  }

  get clips(): boolean { return (this.needs.clips ?? CLIPS) && this.yes && this.fresh; }

  /** Less than an hour old. If the clock was set back, nobody knows how old the answer is, and it does not count */
  private get fresh(): boolean {
    const age = this.needs.now() - this.at;
    return age >= 0 && age < HOUR;
  }

  ask(): Promise<void> {
    if (!this.needs.site || this.fresh) return Promise.resolve();
    return (this.asking ??= this.read().finally(() => { this.asking = undefined; }));
  }

  private async read(): Promise<void> {
    const { site, fetch, now, os = Platform.OS, build = BUILD } = this.needs;
    const at = now();
    try {
      const reply = await call(fetch, `${site}/app.json`, {}, PATIENCE);
      if (!reply.ok) return;
      const { clips, oldest } = (await reply.json()) as { clips: Record<string, unknown>; oldest?: Record<string, unknown> };
      this.yes = clips[os] === true;
      this.at = at;
      const old = build < Number(oldest?.[os]); // without a number on both sides: false
      const news = old !== this.old;
      this.old = old;
      this.look(news);
    } catch {
      // No connection, or nonsense. That is no answer: clips stay off, and a song page asks again: when it opens, or when the app comes back to it
    }
  }

  /** Tells the watchers if clips went on or off, and comes back when the hour is over */
  private look(news = false): void {
    clearTimeout(this.timer);
    const { clips } = this;
    if (clips) this.timer = setTimeout(() => this.look(), this.at + HOUR - this.needs.now());
    if (clips === this.known && !news) return;
    this.known = clips;
    this.tell();
  }
}
