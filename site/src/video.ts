// YouTube's player, steered only through its documented script: https://developers.google.com/youtube/iframe_api_reference
// Nothing here runs before the visitor has agreed. Rule 12 of HANDOVER.md says what we may never do with it.

import { placed } from "./folder.ts";

interface Player {
  loadVideoById(video: string): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  /** -1 not begun, 0 ended, 1 plays, 2 on hold, 3 loads, 5 waits for its first start */
  getPlayerState(): number;
  destroy(): void;
}
interface Api { Player: new (place: HTMLElement, options: object) => Player }
declare global {
  interface Window { YT?: Api | undefined; onYouTubeIframeAPIReady?: () => void }
}

/**
 * What the player tells us. blocked: the browser wants a tap on the player itself. slow: nothing has happened for a while.
 * away: YouTube cannot be reached. failed: any error of the player. YouTube also says 150, "the owner does not allow it", about videos
 * that do not exist (tried on 24 December 2026), so the numbers do not tell us why.
 */
export type News = "playing" | "ended" | "blocked" | "slow" | "away" | "failed";

const SCRIPT = "https://www.youtube.com/iframe_api";
const HOST = "https://www.youtube-nocookie.com"; // the same player, which keeps less about people who only visit
const PATIENCE = 15_000;
/**
 * A song that begins within this time after the end of the sleep timer was not started by the visitor. begun: the browser of a phone goes on
 * with a song that it had paused together with the page, as soon as the page is back. coming: the video was still on its way, perhaps behind
 * adverts.
 */
const QUIET = { begun: 1500, coming: 300_000 };

let loading: Promise<Api> | undefined;

/** YouTube's script. It calls a function of ours when it is ready. After a failure the next song tries again. */
function script(): Promise<Api> {
  if (!loading) {
    loading = new Promise<Api>((done, fail) => {
      window.YT = undefined; // what a failed try has left: the script would think that it is already loading. Its own "var" forbids delete
      window.onYouTubeIframeAPIReady = () => { if (window.YT) done(window.YT); };
      const tag = document.createElement("script");
      tag.src = SCRIPT;
      tag.onerror = () => fail(new Error("no script from YouTube"));
      document.head.append(tag);
      setTimeout(() => fail(new Error("YouTube's script is too slow")), PATIENCE);
    });
    loading.catch(() => { loading = undefined; });
  }
  return loading;
}

/** Waits until somebody looks at the page: before that no new song may begin. */
const inSight = () => new Promise<void>((done) => {
  const look = () => {
    if (document.hidden) return;
    document.removeEventListener("visibilitychange", look);
    done();
  };
  document.addEventListener("visibilitychange", look);
  look();
});

/** One player for all songs of a dock. room: an element that is in sight and that nobody else puts anything into. */
export class Video {
  private player: Player | undefined;
  private ready = false;
  private video = "";
  /** Has the newest video begun? Before that, "ended" is a late word about the one before */
  private begun = false;
  /** It has played to its end */
  over = false;
  /** Nothing is on its way: the browser has blocked its start, or it has failed */
  private stuck = false;
  /** Until this time on the clock a video that begins is paused again, once */
  private quiet = 0;
  /** It has begun while nobody looked at the page. It stands still until they are back */
  private held = false;
  private closed = false;
  /** The site's other tabs. Rule 12: one player at a time, so whenever a song begins or goes on in one, the others pause. Nothing is stored */
  private readonly tabs = new BroadcastChannel("full-song");
  private patience: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly room: HTMLElement, private readonly tell: (news: News) => void) {
    this.tabs.onmessage = () => this.pause();
  }

  /** Plays a video from its beginning, in place of the one before. */
  play(video: string): void {
    this.video = video;
    this.begun = this.over = this.stuck = false;
    this.wait();
    if (this.ready) this.player?.loadVideoById(video);
    else if (!this.player) void this.open();
  }

  /** The same video from its beginning. */
  again(): void {
    if (!this.begun) return this.play(this.video);
    this.quiet = 0;
    this.player?.seekTo(0, true);
    this.player?.playVideo(); // seekTo alone leaves a paused song paused
  }

  /** The video stays where it is, until somebody goes on: resume() or toggle() below, or the player's own button. */
  pause(): void {
    if (this.ready) this.player?.pauseVideo();
  }

  /** The end of the sleep timer: a pause that lasts, also if the song would begin or go on by itself a moment later. */
  rest(): void {
    clearTimeout(this.patience);
    this.held = false;
    this.quiet = this.stuck ? 0 : Date.now() + (this.begun ? QUIET.begun : QUIET.coming);
    this.pause();
  }

  /** Goes on with the video where it was. One that is stuck, or whose player has not come, begins anew. */
  resume(): void {
    if (!this.ready || this.stuck) return this.play(this.video);
    this.wait();
    this.player?.playVideo();
  }

  /** Pauses the video, or goes on with it where it was. Not after its end: that would be the same song again. */
  toggle(): void {
    const state = this.ready ? this.player?.getPlayerState() : undefined;
    if (state === 1 || state === 3) this.pause();
    else if (state) this.resume();
  }

  /** How far the song is, in seconds. */
  get seconds(): number {
    return this.begun ? (this.player?.getCurrentTime() ?? 0) : 0;
  }

  close(): void {
    this.closed = true;
    this.tabs.close();
    clearTimeout(this.patience);
    this.player?.destroy();
    this.room.replaceChildren();
  }

  /** The visitor wants to hear it: if nothing happens for a while, we say so. */
  private wait(): void {
    this.quiet = 0;
    this.held = false;
    clearTimeout(this.patience);
    this.patience = setTimeout(() => this.say("slow"), PATIENCE);
  }

  private async hold(): Promise<void> {
    clearTimeout(this.patience);
    this.pause();
    this.held = true;
    await inSight();
    if (this.held && !this.closed) this.resume();
  }

  private fail(news: News): void {
    this.stuck = true;
    this.say(news);
  }

  private say(news: News): void {
    clearTimeout(this.patience);
    if (!this.closed) this.tell(news);
  }

  private async open(): Promise<void> {
    let api: Api;
    try {
      api = await script();
    } catch {
      return this.say("away");
    }
    const { hidden } = document;
    if (hidden) {
      clearTimeout(this.patience);
      await inSight();
    }
    if (this.closed || this.player || this.quiet) return; // quiet: the sleep timer has ended in the meantime. resume() comes here again
    if (hidden) this.wait();
    const first = this.video;
    const place = document.createElement("div"); // the script puts its frame in the place of this element
    this.room.append(place);
    // At this moment the script tells YouTube the whole address of the page, also a shared list behind the #. That is nobody's business, so
    // for this moment it is the address of the start page.
    const { href } = location;
    history.replaceState(history.state, "", placed("/"));
    try {
      this.player = this.make(api, place, first);
    } finally {
      history.replaceState(history.state, "", href);
    }
  }

  private make(api: Api, place: HTMLElement, first: string): Player {
    return new api.Player(place, {
      host: HOST, videoId: first, width: "100%", height: "100%",
      playerVars: { autoplay: 1, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => {
          this.ready = true;
          if (this.video !== first) this.player?.loadVideoById(this.video); // the visitor chose another one in the meantime
        },
        onStateChange: ({ data }: { data: number }) => {
          if (data === 1) {
            const { begun } = this;
            this.begun = true;
            this.over = this.stuck = false; // stuck: the visitor has got it going in the player itself
            if (Date.now() < this.quiet) {
              this.quiet = 0;
              this.pause();
            } else if (!begun && document.hidden) void this.hold();
            else {
              if (!this.closed) this.tabs.postMessage("plays");
              this.say("playing");
            }
          } else if (data === 0 && this.begun) {
            this.over = true;
            this.say("ended");
          } else if (data === 3) clearTimeout(this.patience); // it loads: YouTube's player shows that itself
        },
        onAutoplayBlocked: () => this.fail("blocked"),
        onError: () => this.fail("failed"),
      },
    });
  }
}
