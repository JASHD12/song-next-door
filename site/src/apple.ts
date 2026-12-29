// Covers, clips and badge links, asked for straight from the visitor's browser. Section 7.5 of HANDOVER.md.
// Apple's rules: nothing is saved or cached, and a cover or clip is only shown together with the badge that links to its song.

export interface Track {
  /** The song's page at Apple: where the badge leads */
  link: string;
  /** Address of the cover, "" if there is none */
  cover: string;
  /** Address of the clip, "" if there is none */
  clip: string;
}

const MOST = 15; // calls in any minute. Apple allows about 20
const MINUTE = 60_000;
const SONGS = 6; // the song on screen and five cards

/** Songs that Apple does not have, or only as another recording, have a number of our own: engine/nextsong/corrections.py. They stand there without cover, clip and badge. */
export const ownNumber = (id: number): boolean => id > 900_000 && id < 1_000_000;

/** The address, if it is https and its host is one that we expect. "" otherwise: treated as missing. */
function checked(address: unknown, host: RegExp): string {
  try {
    const url = new URL(String(address));
    return url.protocol === "https:" && host.test(url.hostname) ? url.href : "";
  } catch {
    return "";
  }
}

/** One result of Apple's answer. null if the badge would have no link: then its cover and clip may not be shown either. */
export function readTrack(result: Record<string, unknown>): Track | null {
  const link = checked(result.trackViewUrl, /^(music|itunes)\.apple\.com$/);
  return link ? { link, cover: checked(result.artworkUrl100, /\.mzstatic\.com$/), clip: checked(result.previewUrl, /\.itunes\.apple\.com$/) } : null;
}

export class Apple {
  private readonly tracks = new Map<number, Track>();
  /** Songs that a call has asked for. A call that failed does not count */
  private readonly asked = new Set<number>();
  /** When the last calls were made, oldest first, never more than MOST */
  private calls: number[] = [];
  private quietUntil = 0;
  private waiting: ReturnType<typeof setTimeout> | undefined;

  /** tell is called when an answer has come. */
  constructor(private readonly tell: () => void) {}

  /** What Apple said about a song. undefined: nothing yet, or Apple does not have it. */
  track(id: number): Track | undefined {
    return this.tracks.get(id);
  }

  /**
   * A new set of cards is on the page: one call for the songs that nobody asked about yet.
   * When the calls of this minute are used up it waits; a newer set of cards takes the place of one that still waits.
   * most: so many songs at once. The start page asks for all its covers in one call.
   * For a minute after an error there is no call at all, and none by itself afterwards: the next set of cards asks again.
   */
  want(ids: number[], most = SONGS): void {
    clearTimeout(this.waiting);
    const now = performance.now();
    const fresh = ids.filter((id) => !this.asked.has(id) && !ownNumber(id)).slice(0, most);
    if (!fresh.length || now < this.quietUntil) return;
    const oldest = this.calls.length < MOST ? undefined : this.calls[0];
    if (oldest !== undefined && now <= oldest + MINUTE) this.waiting = setTimeout(() => this.want(ids, most), oldest + MINUTE + 50 - now);
    else {
      this.calls = [...this.calls, now].slice(-MOST);
      void this.ask(fresh);
    }
  }

  private async ask(ids: number[]): Promise<void> {
    for (const id of ids) this.asked.add(id);
    try {
      const reply = await fetch(`https://itunes.apple.com/lookup?id=${ids.join(",")}&country=IN`, { cache: "no-store" });
      if (!reply.ok) throw new Error(`Apple: ${reply.status}`);
      const { results } = (await reply.json()) as { results: Record<string, unknown>[] };
      for (const result of results) {
        const track = readTrack(result);
        if (track) this.tracks.set(Number(result.trackId), track);
      }
    } catch {
      for (const id of ids) this.asked.delete(id);
      this.quietUntil = performance.now() + MINUTE;
    }
    this.tell();
  }
}
