// The one sound of Apple's clips. Section 7.3 of HANDOVER-APP.md. Nothing is loaded before the tap, nothing is kept, and the lock screen never hears of it.
import { type AudioPlayer, type AudioStatus, createAudioPlayer, setAudioModeAsync } from "expo-audio";

export type Heard = "waiting" | "playing" | "over";
export interface Sound {
  /** Plays this address once, instead of what plays now. After "over" it is silent, and nothing starts by itself */
  play(address: string, tell: (now: Heard) => void): void;
  stop(): void;
}

/** Also without a sound the clip has to end some time. A slow connection gets this long, at the start and after every break */
const PATIENCE = 30_000;
/** The clip is there, but the phone does not let it begin, for example during a call */
const MOMENT = 3_000;

export class PhoneSound implements Sound {
  private player: AudioPlayer | undefined;
  private listener: { remove(): void } | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** One higher with every play and every stop. Whatever belongs to an older one comes too late */
  private turn = 0;

  play(address: string, tell: (now: Heard) => void): void {
    // The old clip is let go without a pause: 100 ms after a pause, iPhones close the way to the loudspeaker, and would hit the new clip
    this.letGo();
    const turn = this.turn;
    const over = () => { if (turn === this.turn) { this.stop(); tell("over"); } };
    const wait = (ms: number) => { clearTimeout(this.timer); this.timer = setTimeout(over, ms); };
    let state = "waiting", heard = false;
    const hear = ({ error, didJustFinish, isLoaded, playing, isBuffering }: AudioStatus & { error?: unknown }) => {
      if (turn !== this.turn) return;
      const paused = isLoaded && !playing && !isBuffering;
      // Paused by the phone: a call, another app, headphones pulled out. Later the phone would let it go on by itself, without a tap
      if (error || didJustFinish || (paused && heard)) return over();
      const now = paused ? "paused" : isLoaded && playing && !isBuffering ? "playing" : "waiting";
      if (now === state) return;
      state = now;
      if (now === "playing") { heard = true; clearTimeout(this.timer); }
      else wait(paused ? MOMENT : PATIENCE);
      tell(now === "playing" ? now : "waiting");
    };
    wait(PATIENCE);
    // With these settings the clip is heard on a silent iPhone too, other music pauses for it, and goes on afterwards
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: false }).then(() => {
      if (turn !== this.turn) return;
      // allowsExternalPlayback: with AirPlay, the loudspeaker would otherwise fetch the clip itself, and we could not follow it
      this.player = createAudioPlayer(address, { allowsExternalPlayback: false });
      this.listener = this.player.addListener("playbackStatusUpdate", hear);
      this.player.play();
    }).catch(over);
  }

  stop(): void {
    this.player?.pause(); // other apps may sound again
    this.letGo();
  }

  /** remove() would only make Expo forget the player. release() ends it */
  private letGo(): void {
    this.turn++;
    clearTimeout(this.timer);
    this.listener?.remove();
    this.player?.release();
    this.listener = this.player = undefined;
  }
}
