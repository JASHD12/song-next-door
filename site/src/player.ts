// The clips. One <audio> for the whole page, so only one clip plays at a time, and only after a tap. When it ends, nothing else starts.

export class Player {
  /** Apple song number of the clip that was started, 0 for none */
  song = 0;
  /** Started, but no sound yet */
  waiting = false;
  private readonly audio = document.createElement("audio");
  /** Goes up with every start and stop, so that a late refusal of an earlier start is ignored */
  private turn = 0;

  /** tell is called after every change. */
  constructor(private readonly tell: () => void) {
    this.audio.preload = "none";
    document.body.append(this.audio);
    this.audio.addEventListener("ended", () => this.stop());
    this.audio.addEventListener("error", () => this.stop());
    this.audio.addEventListener("waiting", () => this.wait(true));
    this.audio.addEventListener("playing", () => this.wait(false));
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.stop(); });
    addEventListener("pagehide", () => this.stop());
  }

  start(song: number, clip: string): void {
    const turn = ++this.turn;
    this.song = song;
    this.waiting = true;
    this.audio.src = clip;
    this.audio.play().catch(() => { if (turn === this.turn) this.stop(); });
    this.tell();
  }

  stop(): void {
    if (!this.song) return;
    this.turn++;
    this.song = 0;
    this.audio.pause();
    this.audio.removeAttribute("src"); // and load(): stops the download too
    this.audio.load();
    this.tell();
  }

  private wait(waiting: boolean): void {
    if (!this.song || this.waiting === waiting) return;
    this.waiting = waiting;
    this.tell();
  }
}
