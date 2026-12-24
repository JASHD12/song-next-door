// The sleep timer. It goes by the clock and not by the browser's own timers: those come late while the page is hidden, and stand still
// while the phone sleeps. Nothing here draws or plays: sleep.tsx shows it, and listening.ts pauses the song.

/** So many minutes, or the end of the song that plays */
export type Until = 15 | 30 | 45 | 60 | "song";
export const TIMES: readonly Until[] = [15, 30, 45, 60, "song"];

const MINUTE = 60_000;

export class Timer {
  /** What the visitor chose, null while the timer is off */
  until: Until | null = null;
  /** The time on the clock at which it ends */
  private end = 0;
  private next: ReturnType<typeof setTimeout> | undefined;
  /** The minutes that stand on the page */
  private said: number | null = null;

  /** tell: another minute is over. done: the time is up, and the timer is off again. */
  constructor(private readonly tell: () => void, private readonly done: () => void) {}

  /** null: off */
  set(until: Until | null): void {
    this.until = until;
    if (typeof until === "number") this.end = Date.now() + until * MINUTE;
    this.look();
    this.tell();
  }

  /** So many minutes are left, and one that has begun counts. null if none are counted: the timer is off, or it waits for the end of the song */
  get left(): number | null {
    return typeof this.until === "number" ? Math.max(0, Math.ceil((this.end - Date.now()) / MINUTE)) : null;
  }

  /** Looks at the clock. Whoever is about to go on by itself asks here first, because our own call may still be on its way. true: the time is up */
  look(): boolean {
    clearTimeout(this.next);
    const { left } = this;
    if (left === null) return false;
    if (left === 0) return this.finish();
    // Again when this minute is over. So a phone that slept for hours finds out a minute after it woke up, at the latest.
    this.next = setTimeout(() => { if (!this.look()) this.tell(); }, this.end - Date.now() - (left - 1) * MINUTE);
    return false;
  }

  /** The song is over. true: the music ends here */
  over(): boolean {
    return this.until === "song" ? this.finish() : this.look();
  }

  private finish(): true {
    this.until = null;
    this.done();
    return true;
  }
}
