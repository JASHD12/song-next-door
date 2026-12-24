// Full songs: which one is in the dock, and what YouTube's player says about it. Section 7.9 of HANDOVER.md.
// Nothing here draws: dock.tsx does.
import { loadMine, NOTICE, saveMine } from "./mine.ts";
import { type News, Video } from "./video.ts";

export class Listening {
  /** For each row its video at YouTube, "" for none. null while the list is on its way */
  videos: string[] | null = null;
  /** The song in the dock, null while the dock is closed */
  row: number | null = null;
  /** The last word of the player about this song, "" for none yet */
  news: News | "" = "";
  readonly mine = loadMine();
  private video: Video | undefined;
  /** Where the visitor was when the dock opened */
  private from: Element | null = null;

  /** tell is called after every change. */
  constructor(private readonly tell: () => void) {}

  get open(): boolean {
    return this.row !== null;
  }

  /** Must the visitor read first what YouTube's player means? Nothing from YouTube is loaded before the answer. */
  get asks(): boolean {
    return this.open && this.mine.agreed !== NOTICE;
  }

  /** The song's video, "" for none, null if we do not know yet. */
  videoOf(row: number): string | null {
    return this.videos && (this.videos[row] ?? "");
  }

  know(videos: string[]): void {
    this.videos = videos;
    this.tell();
  }

  play(row: number): void {
    if (!this.videoOf(row)) return;
    if (!this.open) this.from = document.activeElement;
    this.row = row;
    this.start();
  }

  /** The visitor agrees to the notice. keep: our picks may go on after this song. */
  agree(keep: boolean): void {
    this.mine.agreed = NOTICE;
    this.mine.keep = keep;
    saveMine(this.mine);
    this.tell();
  }

  /** The dock is there: room is where the player goes. Again after trouble: a new player, because the old one may never have come. */
  show(room: HTMLElement): void {
    this.hide();
    this.video = new Video(room, (news) => {
      this.news = news;
      this.tell();
    });
    this.start();
  }

  /** The dock is gone. */
  hide(): void {
    this.video?.close();
    this.video = undefined;
  }

  close(): void {
    this.row = null;
    this.news = "";
    this.tell();
    // Back to the button that opened the dock, if it is still there. Otherwise to the top heading.
    const place = this.from?.isConnected && this.from !== document.body ? (this.from as HTMLElement) : document.getElementById("title");
    place?.focus({ preventScroll: true });
  }

  resize(small: boolean): void {
    this.mine.small = small;
    saveMine(this.mine);
    this.tell();
  }

  private start(): void {
    this.news = "";
    const video = this.row !== null && this.videoOf(this.row);
    if (video) this.video?.play(video);
    this.tell();
  }
}
