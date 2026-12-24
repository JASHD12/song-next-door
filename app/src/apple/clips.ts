// Apple's covers, clips and badge links for the song page in sight. Sections 7.3 and 7.4 of HANDOVER-APP.md, section 7.5 of HANDOVER.md.
// Which songs Apple is asked about and how often, and which of its addresses count, decides the website's class Apple.
import { AppState } from "react-native";
import type { Clips, Switches } from "../contracts.ts";
import { Apple, ownNumber, type Track } from "../shared.ts";
import { PhoneSound, type Sound } from "./sound.ts";
import { call, type OnScreen, Told } from "./tools.ts";

export interface ClipsNeeds { switches: Switches; /** These two are the phone's own. Tests bring others */ sound?: Sound; screen?: OnScreen }

export class PhoneClips extends Told implements Clips {
  playing = 0;
  waiting = false;
  private readonly switches: Switches;
  private readonly sound: Sound;
  private readonly apple = new Apple(() => {});
  /** Songs that Apple has answered about, or could not */
  private readonly settled = new Set<number>();
  /** The songs of the page in sight, its own first */
  private wanted: number[] = [];
  /** The page that the clip was started on, named by its own song */
  private page: number | undefined;
  /** The app is on the screen */
  private here: boolean;
  /** Clips are on and the app is on the screen, as far as the last look() knows */
  private on = false;

  constructor({ switches, sound = new PhoneSound(), screen = AppState }: ClipsNeeds) {
    super();
    this.switches = switches;
    this.sound = sound;
    this.here = screen.currentState !== "background" && screen.currentState !== "inactive"; // iPhones may not know it yet
    const ask = this.apple["ask"].bind(this.apple);
    this.apple["ask"] = (ids) => this.follow(ids, ask);
    this.on = this.here && switches.clips;
    switches.watch(() => this.look());
    screen.addEventListener("change", (now) => { this.here = now === "active"; this.look(); });
  }

  track(id: number): Track | undefined { return this.switches.clips ? this.apple.track(id) : undefined; }
  answered(id: number): boolean { return !this.switches.clips || this.settled.has(id); }

  want(ids: number[]): () => void {
    this.wanted = ids;
    this.keep();
    this.ask();
    return () => {
      if (this.wanted !== ids) return; // the next page has asked already
      this.wanted = [];
      this.apple.want([]); // what still waits for its turn is not asked any more
      // The same page may ask again at once, with five new cards. Then the clip of its own song goes on
      void Promise.resolve().then(() => this.keep());
    };
  }

  start(id: number): void {
    const address = this.here ? this.track(id)?.clip : "";
    if (!address || id === this.playing) return;
    this.page = this.wanted[0];
    this.playing = id;
    this.waiting = true;
    this.tell(); // now, before the clip sounds, an artist song pauses
    if (this.playing !== id) return;
    this.sound.play(address, (now) => {
      if (now === "over") this.playing = 0;
      this.waiting = now === "waiting";
      this.tell();
    });
  }

  stop(): void {
    if (!this.playing) return;
    this.sound.stop();
    this.playing = 0;
    this.waiting = false;
    this.tell();
  }

  /** Clips went on or off, or the app left the screen or came back */
  private look(): void {
    const on = this.here && this.switches.clips;
    if (on === this.on) return;
    this.on = on;
    if (!on) this.stop();
    this.ask();
    this.tell();
  }

  /** A clip belongs to the page it was started on. Another page may have the same song, and is silent all the same */
  private keep(): void {
    if (this.playing && !(this.wanted[0] === this.page && this.wanted.includes(this.playing))) this.stop();
  }

  private ask(): void {
    this.apple.want(this.here && this.switches.clips ? this.wanted : []);
    // In the minute after an error nobody is asked, and about a number of our own nobody ever is. So nothing will come, and the page needs no room for it
    const quiet = performance.now() < this.apple["quietUntil"];
    const lost = this.wanted.filter((id) => !this.settled.has(id) && (ownNumber(id) || (quiet && !this.apple["asked"].has(id))));
    for (const id of lost) this.settled.add(id);
    if (lost.length) this.tell();
  }

  /** One call of the class Apple, from its start to its end */
  private async follow(ids: number[], ask: (ids: number[]) => Promise<void>): Promise<void> {
    for (const id of ids) this.settled.delete(id);
    // The class takes the fetch of the browser, whose "no-store" Expo's does not know. Nothing of Apple's may stay on the phone, so for this one
    // call it finds ours in the same place. It calls fetch before it waits for anything, so nobody else meets it
    const { fetch } = globalThis;
    globalThis.fetch = (address, init) => call(fetch, String(address), init);
    const answer = ask(ids);
    globalThis.fetch = fetch;
    await answer;
    for (const id of ids) this.settled.add(id);
    this.tell();
  }
}
