// The phone's word on whether the app is on the screen, for tests of parts that listen to AppState.
import type { OnScreen } from "../apple/tools.ts";

export class PretendScreen implements OnScreen {
  currentState = "active";
  private readonly tells: ((now: string) => void)[] = [];
  addEventListener(_: "change", tell: (now: string) => void) { this.tells.push(tell); }
  become(now: "active" | "inactive" | "background") {
    this.currentState = now;
    for (const tell of this.tells) tell(now);
  }
}
