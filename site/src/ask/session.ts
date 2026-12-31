// What stands on the page of "Ask for a song", and what a tap there does. It lives as long as the page of the browser, so Back from a song finds the same
// answer. The visitor's words are only here and in the requests: never in the address, in the history or on the device.
import { mayAsk, sid } from "../events.ts";
import { placed } from "../folder.ts";
import type { Library } from "../library.ts";
import { rowsOf } from "../mine.ts";
import type { Dealt, Page } from "../page.ts";
import { GUESS } from "../rank.ts";
import { MIC_ON } from "../settings.ts";
import type { Change } from "./changes.ts";
import { inDanger, type Tongue } from "./danger.ts";
import type { Choice, Question } from "./question.ts";
import { ASK_SEARCH } from "./settings.ts";
import { MIC_NOTICE, MOST_WISH, NOTICE, type Speech } from "./shapes.ts";
import { aboutOf, choiceText, DOING, looked, type Why, whyOf } from "./tell.ts";
import { begin } from "./talk.ts";
import { tongueOf } from "./tongue.ts";
import type { Search, Tools } from "./tools.ts";
import type { Asked, Happening, Talk } from "./turn.ts";

/** So long the visitor waits before the page says how long it can take */
const SLOW = 3000;
/** So many songs show what somebody likes. The newest say most */
const LIKES = 3;

type Engine = typeof import("./engine.ts") & { tools: Tools };

export class Session {
  /** What was asked and tapped so far: the visitor's words and ours */
  asks: string[] = [];
  busy = false;
  /** The visitor has waited for a while */
  slow = false;
  /** The steps that are done, and the one that is not */
  done: string[] = [];
  now = "";
  songs: Dealt[] | null = null;
  sentence: { text: string; ai: boolean } | null = null;
  question: { text: string; choices: Question["choices"]; beside: boolean; speech: Speech } | null = null;
  sorry: { why: Why; text: string; again: number } | null = null;
  changes: Change[] = [];
  /** The help card stands, in this language. It stays while the talk goes on, also above songs, until the visitor says "I meant a song" or starts again */
  care: Tongue | null = null;
  /** The card came from our server just now, after waiting: the page takes the reading position there */
  called = false;
  /** Our server could not say whether somebody may need help: a quiet line leads to the card */
  unheard: Tongue | null = null;
  /** "Search deeper" would read more songs than the answer that is there */
  shallow = false;
  /** What stands in the box, not sent yet */
  text = "";
  /** The newest typed wish that says something by itself, for the search without the AI. "but older" is none. "": nothing was typed */
  words = "";
  /** The page that draws this. Nobody, while the visitor is elsewhere */
  tell: () => void = () => {};
  readonly forgotten: number;

  private talk: Talk | null = null;
  /** The words of which the visitor said "I meant a song" */
  private meant = "";
  private stopping = new AbortController();
  private coming: Promise<Engine> | null = null;
  private last: Parameters<Session["run"]> | null = null;

  constructor(private readonly page: Page, private readonly lib: Library) {
    this.forgotten = page.forgotten;
  }

  /** Whoever has only read the notice without the microphone reads the longer one, once that is on */
  get agreed(): boolean { return this.page.own?.mine.wishes === (MIC_ON ? MIC_NOTICE : NOTICE); }
  /** The visitor has read the notice and says yes. Only now anything is loaded */
  agree(): void {
    this.page.own?.set({ wishes: MIC_ON ? MIC_NOTICE : NOTICE });
    this.prepare();
  }
  /** The songs' moods and meanings, and the word index */
  prepare(): void { void this.engine().catch(() => { /* the next wish tries again, and says so */ }); }
  private engine(): Promise<Engine> {
    const { page, lib } = this;
    this.coming ??= import("./engine.ts").then(async (engine) => ({ ...engine, tools: await engine.openTools(lib, placed(`/data/${lib.file.version}/ask`), async (rows) => { await page.fetched(rows); }, {
      searches: new Set(ASK_SEARCH.split(",") as Search[]), rest: () => new Promise((done) => setTimeout(done)),
    }) }));
    this.coming.catch(() => { this.coming = null; });
    return this.coming;
  }

  /** A typed wish. After an answer it changes the wish before: "but older" */
  wish(words: string): void {
    const wish = Array.from(words.trim()).slice(0, MOST_WISH).join("");
    if (!wish || this.busy) return;
    const meant = wish === this.meant, danger = meant ? null : inDanger(wish);
    if (danger) {
      // Nothing is loaded or sent, no songs, and the wish stays in the box
      this.clear();
      this.text = wish;
      this.care = danger;
      return this.tell();
    }
    this.text = "";
    const talk = this.steered();
    if (!talk) this.words = wish;
    void this.run(wish, { wish, ...(talk ? { talk } : {}), ...(meant ? { meant } : {}) });
  }
  /** What was typed into the search comes along. If it needs the card, the card stands there at once, also when the assistant is off or its day is used up */
  carry(words: string): void {
    this.text = words;
    this.care = inDanger(words) ?? this.care;
  }
  /** "I meant a song". room: the visitor could ask right now */
  song(room: boolean): void {
    this.care = null;
    this.meant = Array.from(this.text.trim()).slice(0, MOST_WISH).join("");
    if (this.meant && room) this.wish(this.meant); else this.tell();
  }
  /** The quiet line was tapped */
  hand(): void { [this.care, this.unheard] = [this.unheard, null]; this.tell(); }
  choose(choice: Choice): void { this.go(choiceText(this.lib, choice, this.question?.speech), (talk) => ({ choice, talk })); }
  change({ says, plan }: Change): void {
    this.go(says, (talk) => ({ choice: { is: "any" }, talk: { ...talk, plan, vague: false, wish: Array.from(`${talk.wish}, but ${says.toLowerCase()}`).slice(0, MOST_WISH).join("") } }));
  }
  more(): void { this.go("Other songs", (talk) => ({ more: true, talk })); }
  deeper(): void { this.go("Search deeper", (talk) => ({ more: true, talk }), true); }
  /** We begin with a question */
  help(): void { this.empty(); void this.run("Ask me questions", { choice: { is: "any" }, talk: begin() }); }
  /** Our server gets the numbers of songs close to them, and not the likes */
  fromLikes(): void {
    this.empty();
    const talk: Talk = { ...begin(), vague: false, near: this.likes, wish: "Songs like the ones I like" };
    void this.run(talk.wish, { more: true, talk: { ...talk, plan: { ...talk.plan, kind: "songs" } } });
  }
  get likes(): number[] { return rowsOf(this.lib, this.page.own?.mine.likes ?? []).filter((row) => row < this.lib.shop.shipped).slice(0, LIKES); }
  again(): void { if (this.last) void this.run(...this.last); }
  /** Songs that are on the page stay, and get a sentence of our own */
  stop(): void { this.stopping.abort(); }
  /** Forgets the talk. The box is empty again */
  afresh(): void {
    this.care = null;
    this.meant = "";
    this.empty();
  }
  private empty(): void {
    this.stop();
    this.stopping = new AbortController(); // what still comes of the last wish counts no more
    this.busy = false;
    this.clear();
    this.asks = [];
    this.words = "";
    this.talk = this.last = null;
    this.tell();
  }

  private go(label: string, asked: (talk: Talk) => Asked, deep = false): void {
    const talk = this.steered();
    if (talk) void this.run(label, asked(talk), deep);
  }
  private clear(): void {
    Object.assign(this, { slow: false, done: [], now: "", songs: null, sentence: null, question: null, sorry: null, changes: [], shallow: false, unheard: null });
  }
  /** What Like and Skip on the songs mean for the rest of the talk: more like this one, none of that singer and film */
  private steered(): Talk | null {
    const { talk, songs } = this, { shop } = this.lib;
    if (!talk || !songs) return talk;
    const near = songs.flatMap(({ mark, song }) => (mark === "liked" ? [song.row] : [])), less = songs.flatMap(({ mark, song }) => (mark === "skipped" ? [shop.song(song.row)] : []));
    const hidden = new Set(talk.hidden), named = talk.plan.singers.length > 0;
    if (less.length) {
      for (let row = 0; row < shop.shipped; row++) {
        const { film, singers } = shop.song(row);
        if (less.some((s) => (s.film >= 0 && s.film === film) || (!named && s.singers.length > 0 && s.singers[0] === singers[0]))) hidden.add(row);
      }
    }
    return { ...talk, near: [...new Set([...talk.near, ...near])].slice(-LIKES), hidden: [...hidden] };
  }

  private async run(label: string, asked: Asked, deep = false): Promise<void> {
    if (this.busy) return;
    const { page } = this, before = this.talk, stopping = (this.stopping = new AbortController()), { signal } = stopping;
    const failed = this.sorry !== null && this.sorry.why !== "none";
    page.player?.stop(); // its card goes
    page.apple?.want([]);
    this.clear();
    this.last = [label, asked, deep];
    this.asks = [...("talk" in asked && asked.talk && this.asks.length ? (failed ? this.asks.slice(0, -1) : this.asks) : []), label];
    this.busy = true;
    this.now = "Getting our song list ready";
    this.tell();
    const timer = setTimeout(() => { this.slow = true; this.draw(stopping); }, SLOW);
    const stopped = new Promise<never>((_, no) => signal.addEventListener("abort", () => no(new Error("stopped")), { once: true }));
    stopped.catch(() => {});
    try {
      const engine = await Promise.race([this.engine(), stopped]), { tools, turn } = engine;
      const send = (call: object, signal: AbortSignal) => fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(call), signal });
      for await (const h of turn(asked, { tools, send, sid, deep, signal })) {
        if (stopping !== this.stopping) return; // the visitor has begun anew
        this.take(h, { asked, engine, before, deep, more: "more" in asked, stopped: signal.aborted });
        this.tell();
      }
    } catch {
      if (stopping === this.stopping) this.sorry = { why: signal.aborted ? "stopped" : "files", text: "", again: 0 };
      // Nothing was sent yet, so nobody has looked whether the visitor needs help
      if (stopping === this.stopping && !this.care && "wish" in asked && !asked.meant) this.unheard = tongueOf(asked.wish);
    } finally {
      clearTimeout(timer);
      if (stopping === this.stopping) {
        Object.assign(this, { busy: false, slow: false, now: "" });
        this.tell();
      }
    }
  }
  private draw(of: AbortController): void { if (of === this.stopping) this.tell(); }

  private take(h: Happening, { asked, engine, before, deep, more, stopped }: { asked: Asked; engine: Engine; before: Talk | null; deep: boolean; more: boolean; stopped: boolean }): void {
    switch (h.is) {
      case "working": this.now = DOING[h.at]; break;
      case "looked": this.done = looked(h); break;
      case "songs": {
        const painted = this.page.painted(h.songs.map(({ row }) => row));
        this.songs = h.songs.flatMap(({ row, reasons, unsure }, i) => (painted[i] ? [{ song: painted[i], reason: whyOf(this.lib, row, reasons, unsure), about: aboutOf(this.lib, reasons, unsure), card: { row, reason: GUESS, because: -1, src: "engine" as const }, mark: "" as const }] : []));
        this.done = [...this.done, `picked ${h.songs.length} for you`];
        break;
      }
      case "sentence": this.sentence = h; break;
      case "care": // our server knows a sentence that this page does not know yet
        this.care = h.in;
        this.called = true;
        this.unheard = null;
        if (h.beside) break; // the songs stay below it
        if ("wish" in asked) this.text = asked.wish;
        this.asks = this.asks.slice(0, -1);
        break;
      case "unheard": this.unheard = h.in; break;
      case "question": this.question = { text: h.text, choices: h.question.choices, beside: h.beside, speech: h.speech }; break;
      case "sorry":
        this.sorry = stopped ? { why: "stopped", text: "", again: 0 } : { why: h.why, text: more && h.why === "none" ? "That was all we have for this wish." : h.text, again: h.again };
        break;
      case "end":
        // A wish that led nowhere is no good beginning for the next one. One that no song fits can still be changed
        this.talk = this.sorry && this.sorry.why !== "none" ? before : h.talk;
        if (this.talk && this.songs) {
          this.changes = engine.changes(engine.tools, this.talk, this.songs.map(({ song }) => song.row));
          this.shallow = !deep && engine.readsList(this.talk.plan, this.talk.near);
        }
    }
  }
}

export { mayAsk };
