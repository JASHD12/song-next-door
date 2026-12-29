// What stands on the page of "Ask for a song", and what a tap there does. It lives as long as the page of the browser, so Back from a song finds the same
// answer. The visitor's words are only here and in the requests: never in the address, in the history or on the device.
import { mayAsk, sid } from "../events.ts";
import { placed } from "../folder.ts";
import type { Library } from "../library.ts";
import { rowsOf } from "../mine.ts";
import type { Dealt, Page } from "../page.ts";
import { GUESS } from "../rank.ts";
import { MIC_ON } from "../settings.ts";
import { type Change, changes } from "./changes.ts";
import { openTools } from "./open.ts";
import type { Choice, Question } from "./question.ts";
import { ASK_SEARCH } from "./settings.ts";
import { MIC_NOTICE, MOST_WISH, NOTICE } from "./shapes.ts";
import { aboutOf, choiceText, DOING, looked, type Why, whyOf } from "./tell.ts";
import type { Search, Tools } from "./tools.ts";
import { type Asked, begin, type Happening, readsList, type Talk, turn } from "./turn.ts";

/** So long the visitor waits before the page says how long it can take */
const SLOW = 3000;
/** So many songs show what somebody likes. The newest say most */
const LIKES = 3;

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
  question: { text: string; choices: Question["choices"]; beside: boolean } | null = null;
  sorry: { why: Why; text: string; again: number } | null = null;
  changes: Change[] = [];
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
  private stopping = new AbortController();
  private coming: Promise<Tools> | null = null;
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
  prepare(): void { void this.tools().catch(() => { /* the next wish tries again, and says so */ }); }
  private tools(): Promise<Tools> {
    const { page, lib } = this;
    this.coming ??= openTools(lib, placed(`/data/${lib.file.version}/ask`), async (rows) => { await page.fetched(rows); }, {
      searches: new Set(ASK_SEARCH.split(",") as Search[]), rest: () => new Promise((done) => setTimeout(done)),
    });
    this.coming.catch(() => { this.coming = null; });
    return this.coming;
  }

  /** A typed wish. After an answer it changes the wish before: "but older" */
  wish(words: string): void {
    const wish = Array.from(words.trim()).slice(0, MOST_WISH).join("");
    if (!wish || this.busy) return;
    this.text = "";
    const talk = this.steered();
    if (!talk) this.words = wish;
    void this.run(wish, talk ? { wish, talk } : { wish });
  }
  choose(choice: Choice): void { this.go(choiceText(this.lib, choice), (talk) => ({ choice, talk })); }
  change({ says, plan }: Change): void {
    this.go(says, (talk) => ({ choice: { is: "any" }, talk: { ...talk, plan, vague: false, wish: Array.from(`${talk.wish}, but ${says.toLowerCase()}`).slice(0, MOST_WISH).join("") } }));
  }
  more(): void { this.go("Other songs", (talk) => ({ more: true, talk })); }
  deeper(): void { this.go("Search deeper", (talk) => ({ more: true, talk }), true); }
  /** We begin with a question */
  help(): void { this.afresh(); void this.run("Ask me questions", { choice: { is: "any" }, talk: begin() }); }
  /** Our server gets the numbers of songs close to them, and not the likes */
  fromLikes(): void {
    this.afresh();
    const talk: Talk = { ...begin(), vague: false, near: this.likes, wish: "Songs like the ones I like" };
    void this.run(talk.wish, { more: true, talk: { ...talk, plan: { ...talk.plan, kind: "songs" } } });
  }
  get likes(): number[] { return rowsOf(this.lib, this.page.own?.mine.likes ?? []).filter((row) => row < this.lib.shop.shipped).slice(0, LIKES); }
  again(): void { if (this.last) void this.run(...this.last); }
  /** Songs that are on the page stay, and get a sentence of our own */
  stop(): void { this.stopping.abort(); }
  /** Forgets the talk. The box is empty again */
  afresh(): void {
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
    Object.assign(this, { slow: false, done: [], now: "", songs: null, sentence: null, question: null, sorry: null, changes: [], shallow: false });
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
      const tools = await Promise.race([this.tools(), stopped]);
      const send = (call: object, signal: AbortSignal) => fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(call), signal });
      for await (const h of turn(asked, { tools, send, sid, deep, signal })) {
        if (stopping !== this.stopping) return; // the visitor has begun anew
        this.take(h, { tools, before, deep, more: "more" in asked, stopped: signal.aborted });
        this.tell();
      }
    } catch {
      if (stopping === this.stopping) this.sorry = { why: signal.aborted ? "stopped" : "files", text: "", again: 0 };
    } finally {
      clearTimeout(timer);
      if (stopping === this.stopping) {
        Object.assign(this, { busy: false, slow: false, now: "" });
        this.tell();
      }
    }
  }
  private draw(of: AbortController): void { if (of === this.stopping) this.tell(); }

  private take(h: Happening, { tools, before, deep, more, stopped }: { tools: Tools; before: Talk | null; deep: boolean; more: boolean; stopped: boolean }): void {
    switch (h.is) {
      case "working": this.now = DOING[h.at]; break;
      case "looked": this.done = looked(h); break;
      case "songs": {
        const painted = this.page.painted(h.songs.map(({ row }) => row));
        this.songs = h.songs.flatMap(({ row, reasons, unsure }, i) => (painted[i] ? [{ song: painted[i], reason: whyOf(this.lib, row, reasons, unsure), about: aboutOf(this.lib, reasons, unsure), card: { row, reason: GUESS, because: -1, src: "engine" as const }, mark: "" as const }] : []));
        this.done = [...this.done, `chose ${h.songs.length}`];
        break;
      }
      case "sentence": this.sentence = h; break;
      case "question": this.question = { text: h.text, choices: h.question.choices, beside: h.beside }; break;
      case "sorry":
        this.sorry = stopped ? { why: "stopped", text: "", again: 0 } : { why: h.why, text: more && h.why === "none" ? "That was all we have for this wish." : h.text, again: h.again };
        break;
      case "end":
        // A wish that led nowhere is no good beginning for the next one. One that no song fits can still be changed
        this.talk = this.sorry && this.sorry.why !== "none" ? before : h.talk;
        if (this.talk && this.songs) {
          this.changes = changes(tools, this.talk, this.songs.map(({ song }) => song.row));
          this.shallow = !deep && readsList(this.talk.plan, this.talk.near);
        }
    }
  }
}

export { mayAsk };
