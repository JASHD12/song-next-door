// YouTube's player, steered only through its documented script: https://developers.google.com/youtube/iframe_api_reference
// Nothing here runs before the visitor has agreed. Rule 12 of HANDOVER.md says what we may never do with it.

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
  interface Window { YT?: Api; onYouTubeIframeAPIReady?: () => void }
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

let loading: Promise<Api> | undefined;

/** YouTube's script. It calls a function of ours when it is ready. After a failure the next song tries again. */
function script(): Promise<Api> {
  if (!loading) {
    loading = new Promise<Api>((done, fail) => {
      delete window.YT; // what a failed try has left: the script would think that it is already loading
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

/** One player for all songs of a dock. room: an element that is in sight and that nobody else puts anything into. */
export class Video {
  private player: Player | undefined;
  private ready = false;
  private video = "";
  /** Has the newest video begun? Before that, "ended" is a late word about the one before */
  private begun = false;
  private closed = false;
  private patience: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly room: HTMLElement, private readonly tell: (news: News) => void) {}

  /** Plays a video from its beginning, in place of the one before. */
  play(video: string): void {
    this.video = video;
    this.begun = false;
    clearTimeout(this.patience);
    this.patience = setTimeout(() => this.say("slow"), PATIENCE);
    if (this.ready) this.player?.loadVideoById(video);
    else if (!this.player) void this.open();
  }

  /** The same video from its beginning. */
  again(): void {
    if (!this.begun) return this.play(this.video);
    this.player?.seekTo(0, true);
    this.player?.playVideo(); // seekTo alone leaves a paused song paused
  }

  /** The video stays where it is, until somebody goes on: toggle() below, or the player's own button. */
  pause(): void {
    if (this.ready) this.player?.pauseVideo();
  }

  /** Pauses the video, or goes on with it where it was. Not after its end: that would be the same song again. */
  toggle(): void {
    const state = this.ready ? this.player?.getPlayerState() : undefined;
    if (state === 1 || state === 3) this.pause();
    else if (state) this.player?.playVideo();
  }

  /** How far the song is, in seconds. */
  get seconds(): number {
    return this.begun ? (this.player?.getCurrentTime() ?? 0) : 0;
  }

  close(): void {
    this.closed = true;
    clearTimeout(this.patience);
    this.player?.destroy();
    this.room.replaceChildren();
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
    if (this.closed || this.player) return;
    const first = this.video;
    const place = document.createElement("div"); // the script puts its frame in the place of this element
    this.room.append(place);
    this.player = new api.Player(place, {
      host: HOST, videoId: first, width: "100%", height: "100%",
      playerVars: { autoplay: 1, playsinline: 1, origin: location.origin },
      events: {
        onReady: () => {
          this.ready = true;
          if (this.video !== first) this.player?.loadVideoById(this.video); // the visitor chose another one in the meantime
        },
        onStateChange: ({ data }: { data: number }) => {
          if (data === 1) {
            this.begun = true;
            this.say("playing");
          } else if (data === 0 && this.begun) this.say("ended");
          else if (data === 3) clearTimeout(this.patience); // it loads: YouTube's player shows that itself
        },
        onAutoplayBlocked: () => this.say("blocked"),
        onError: () => this.say("failed"),
      },
    });
  }
}
