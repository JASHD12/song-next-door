// The words, the quick changes and the session behind the page of "Ask for a song". What it looks like: browser tests 95 to 95j.
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { changes } from "../src/ask/changes.ts";
import { Meaning } from "../src/ask/meaning.ts";
import { Session } from "../src/ask/session.ts";
import { type Call, EMPTY, type Line, NOTICE, type Plan } from "../src/ask/shapes.ts";
import { checked, choiceText, looked, sorryText, when, whyOf } from "../src/ask/tell.ts";
import { type MoodFile, openWords, Tools } from "../src/ask/tools.ts";
import { begin, type Talk } from "../src/ask/turn.ts";
import { type Library, openLibrary } from "../src/library.ts";
import type { Page } from "../src/page.ts";
import type { SongFile } from "../src/types.ts";
import { factsOf } from "../src/words.ts";

const root = path.join(import.meta.dirname, "../.."), json = (file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8"));
const { version } = json("site/public/data/version.json") as { version: string };
const moods = json(`ask/${version}/moods.json`) as MoodFile;
let lib: Library, tools: Tools, bits: ArrayBuffer;
beforeAll(async () => {
  lib = await openLibrary(json(`site/public/data/${version}/songs.json`) as SongFile);
  const b = readFileSync(path.join(root, `ask/${version}/vectors-256-1.bin`));
  bits = b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer;
  tools = new Tools(lib, moods, await openWords(lib), new Meaning(bits), async () => {});
}, 60_000);
const plan = (p: Partial<Plan>): Plan => ({ ...EMPTY, ...p });

describe("words", () => {
  it("names the facts that were checked, and says so if none fits for sure", () => {
    expect(checked(plan({ languages: ["hi"], to: 1989, moods: ["sad"] }))).toBe("language, years and mood");
    expect(looked({ is: "looked", songs: 14634, sure: 214, open: 9, plan: plan({ languages: ["hi"], to: 1989 }) })).toEqual(["Looked at 14,634 songs", "checked language and years: 214 fit"]);
    expect(looked({ is: "looked", songs: 14634, sure: 0, open: 3, plan: plan({ composers: ["X"] }) })[1]).toBe("checked composer: 3 may fit");
    expect(looked({ is: "looked", songs: 14634, sure: 9, open: 3, plan: plan({}) })).toHaveLength(1);
  });
  it("gives two reasons that are facts of the song, and what we do not know about it", () => {
    const row = lib.shop.songs.findIndex((_, r) => { const s = lib.shop.song(r); return s.language === "hi" && s.year === 1994; });
    expect(whyOf(lib, row, [{ is: "language", of: "hi" }, { is: "years", of: [1990, 1999] }, { is: "known", of: "well" }], ["mood"])).toBe("In Hindi · From 1994 · Mood not known");
    expect(whyOf(lib, row, [{ is: "mood", of: "sad" }, { is: "mood", of: "rain" }, { is: "language", of: "hi" }], [])).toBe("Our mood label: sad and rain · In Hindi");
    const a = lib.shop.rowOf.get(1073359419) ?? -1;
    expect(whyOf(lib, row, [{ is: "often played with", of: 1073359419 }], [])).toBe(`Often played with ${factsOf(lib, a).title}`);
    expect(whyOf(lib, row, [{ is: "often played with", of: 1 }], [])).toBe("");
  });
  it("has words for every answer and every failure", () => {
    expect(([[0, 1989], [1990, 2009], [2010, 0]] as [number, number][]).map((of) => choiceText(lib, { is: "years", of }))).toEqual(["1989 and before", "1990 to 2009", "2010 and later"]);
    expect([choiceText(lib, { is: "mood", of: "sad" }), choiceText(lib, { is: "language", of: "ta" }), choiceText(lib, { is: "neither" })]).toEqual(["Sad", "Tamil", "Neither"]);
    for (const why of ["limit", "busy", "down", "slow", "offline", "refused", "stopped", "files"] as const) expect(sorryText(why)).not.toBe("");
    // Minutes while it is a matter of minutes, and never "today", because the day is opened bit by bit
    const at = Date.UTC(2026, 11, 25, 9);
    expect(sorryText("limit", at + 6.2 * 60_000, at)).toContain("Come back in about 7 minutes.");
    expect(sorryText("limit", at + 1000, at)).toContain("Come back in about 1 minute.");
    expect(sorryText("limit", at + 5 * 3_600_000, at)).toMatch(/It goes on (tomorrow )?at \d+:\d\d/);
    const now = new Date(2026, 11, 25, 22), morning = new Date(2026, 11, 26, 5, 30);
    expect(when(+morning, now)).toMatch(/^tomorrow at 5:30/);
    expect(when(+morning, new Date(2026, 11, 26, 1))).toMatch(/^at 5:30/);
  });
});

describe("quick changes", () => {
  const talk = (p: Partial<Plan>, hidden: number[] = []): Talk => ({ ...begin(), plan: plan(p), hidden });
  const some = (ok: (row: number) => boolean) => lib.shop.songs.flatMap((_, row) => (ok(row) ? [row] : [])).slice(0, 5);
  it("offers only what our facts can do, never women's voices", () => {
    const rows = some((r) => lib.shop.song(r).language === "hi" && lib.shop.song(r).year === 1994);
    const all = changes(tools, talk({ languages: ["hi"], from: 1990, to: 1999, moods: ["sad", "rain"] }, rows), rows);
    expect(all.map(({ says }) => says)).toEqual(["Older", "Newer", "Happier", "Calmer", "Less known"]);
    expect(all.map(({ plan: { from, to } }) => [from, to]).slice(0, 2)).toEqual([[0, 1993], [1995, 0]]);
    expect(all[2]?.plan.moods).toEqual(["rain", "happy"]); // another feeling, the rain stays
  });
  it("leaves out what has fewer than five songs left", () => {
    const rows = some((r) => lib.shop.song(r).language === "ta" && lib.shop.song(r).year === 2012);
    const older = lib.shop.songs.flatMap((_, r) => (lib.shop.song(r).year < 2012 ? [r] : []));
    expect(changes(tools, talk({ languages: ["ta"] }, older), rows).map(({ says }) => says)).not.toContain("Older");
  });
});

describe("the session", () => {
  const calls: Call[] = [], files: string[] = [];
  let answer: (call: Call) => Line[] | Promise<Line[]>;
  const reply = (lines: Line[]) => new Response([...lines, { is: "end", calls: 2, ms: 5, units: 1 }].map((l) => `${JSON.stringify(l)}\n`).join(""));
  beforeEach(() => {
    calls.length = files.length = 0;
    answer = (c) => (c.step === "plan" ? [{ is: "plan", plan: plan({ singers: ["Kumar Sanu"], from: 1990, to: 1999 }), vector: "", model: "" }] : []);
    vi.stubGlobal("fetch", async (address: string, init?: { body: string; signal: AbortSignal }) => {
      if (address === "/api/ask" && init) {
        const call = JSON.parse(init.body) as Call;
        calls.push(call);
        return reply(await Promise.race([answer(call), new Promise<never>((_, no) => init.signal.addEventListener("abort", () => no(new Error("aborted"))))]));
      }
      files.push(address);
      return address.endsWith(".json") ? new Response(JSON.stringify(moods)) : new Response(bits);
    });
  });
  const open = (likes: { id: number }[] = []) => {
    const mine = { wishes: NOTICE as number | undefined, likes };
    const page = {
      forgotten: 0, own: { mine, set: (x: object) => Object.assign(mine, x) }, fetched: async () => true, player: null, apple: null,
      painted: (rows: number[]) => rows.map((row) => ({ id: lib.shop.song(row).id, row, facts: factsOf(lib, row), colour: 0, page: "" })),
    };
    return { s: new Session(page as unknown as Page, lib), mine };
  };
  const rest = (s: Session) => vi.waitFor(() => { if (s.busy) throw new Error("busy"); }, 10_000);

  it("a wish, five songs, a change without a model for the plan, and a typed change with the plan before", async () => {
    const { s } = open();
    s.wish("  Kumar Sanu in the nineties ");
    await rest(s);
    expect([s.asks, s.songs?.length, s.sorry]).toEqual([["Kumar Sanu in the nineties"], 5, null]);
    expect(s.done.at(-1)).toBe("picked 5 for you");
    const first = s.songs?.map(({ song }) => song.row) ?? [], older = s.changes.find(({ says }) => says === "Older");
    if (!older) throw new Error("no change");
    calls.length = 0;
    s.change(older);
    await rest(s);
    expect(calls.map((c) => c.step)).toEqual(["choose"]);
    expect(calls[0]?.wish).toBe("Kumar Sanu in the nineties, but older");
    expect(s.songs?.every(({ song }) => Number(song.facts.year) <= older.plan.to && !first.includes(song.row))).toBe(true);
    s.wish("only sad ones");
    await rest(s);
    expect(calls.at(-2)).toMatchObject({ step: "plan", before: { to: older.plan.to } });
    expect(s.asks).toEqual(["Kumar Sanu in the nineties", "Older", "only sad ones"]);
  });
  it("nobody could look whether somebody needs help: a quiet line, which opens the card. A late yes puts the card above the songs, which stay", async () => {
    const WISH = "sabko mere jaane ke baad chain milega", HINDI: Line = { is: "plan", plan: plan({ languages: ["hi"] }), vector: "", model: "" };
    answer = (c) => (c.step === "plan" ? [{ is: "working", at: "plan" }, { is: "unheard" }, HINDI] : []);
    const { s } = open();
    s.wish(WISH);
    await rest(s);
    expect([s.unheard, s.care, s.songs?.length]).toEqual(["hi-Latn", null, 5]);
    s.hand();
    expect([s.unheard, s.care, s.songs?.length]).toEqual([null, "hi-Latn", 5]);
    s.song(true);
    expect([s.care, s.busy]).toEqual([null, false]);
    answer = (c) => (c.step === "plan" ? [{ is: "working", at: "plan" }, HINDI, { is: "open", calls: 3, units: 1 }, { is: "care" }] : []);
    let called = 0;
    const two = open().s;
    two.tell = () => { if (two.called) called++; two.called = false; };
    two.wish(WISH);
    await rest(two);
    // This server answers at once, so it may come before the songs. Either way the card is there once, and the reading position goes to it
    expect([two.care, two.unheard, called]).toEqual(["hi-Latn", null, 1]);
    expect(two.songs ? two.asks : two.text).toEqual(two.songs ? [WISH] : WISH);
  });
  it("Stop while the answer about help is still open: the quiet line stands there, wherever it stopped. Not after a no, a tap or \"I meant a song\"", async () => {
    const WISH = "sabko mere jaane ke baad chain milega", HINDI: Line = { is: "plan", plan: plan({ languages: ["hi"] }), vector: "", model: "" }, WORKS: Line = { is: "working", at: "plan" }, pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const stopAt = async (at: (s: Session) => boolean, go = (s: Session) => s.wish(WISH), { s } = open()) => { go(s); await vi.waitFor(() => { if (!at(s)) throw new Error("not yet"); }, 10_000); s.stop(); await rest(s); return s; };
    // Our own lists are still loading, and nothing was sent
    const early = await stopAt(() => true);
    expect([early.unheard, early.care, early.sorry?.why, calls.length]).toEqual(["hi-Latn", null, "stopped", 0]);
    early.hand();
    expect([early.unheard, early.care]).toEqual([null, "hi-Latn"]);
    // The request is on its way
    answer = () => pause(3000).then(() => []);
    const sent = await stopAt(() => calls.length > 0);
    expect([sent.unheard, sent.sorry?.why]).toEqual(["hi-Latn", "stopped"]);
    // The songs are there, and the answer about help is not
    const slow = (lines: Line[]) => (_: string, init?: { body: string; signal: AbortSignal }) => {
      if (!init) return Promise.resolve(new Response(bits));
      const call = JSON.parse(init.body) as Call, text = (l: object) => new TextEncoder().encode(`${JSON.stringify(l)}\n`);
      calls.push(call);
      return Promise.resolve(new Response(new ReadableStream({ start(c) { for (const l of call.step === "plan" ? lines : []) c.enqueue(text(l)); init.signal.addEventListener("abort", () => c.error(new Error("aborted"))); } })));
    };
    const files = fetch as unknown as (address: string) => Promise<Response>;
    vi.stubGlobal("fetch", (address: string, init?: { body: string; signal: AbortSignal }) => (init ? slow([WORKS, HINDI, { is: "open", calls: 3, units: 1 }])(address, init) : files(address)));
    const late = await stopAt((s) => s.songs !== null);
    expect([late.unheard, late.songs?.length, late.care]).toEqual(["hi-Latn", 5, null]);
    // Words of our own and "I meant a song" say nothing about the visitor
    const tap = await stopAt(() => true, (s) => s.help());
    expect([tap.unheard, tap.sorry?.why]).toEqual([null, "stopped"]);
    const { s: meant } = open();
    meant.text = WISH;
    expect((await stopAt(() => true, (s) => s.song(true), { s: meant, mine: {} as never })).unheard).toBeNull();
  });
  it("Stop after our server has said no: no quiet line", async () => {
    answer = (c) => (c.step === "plan" ? [{ is: "working", at: "plan" }, { is: "plan", plan: plan({ languages: ["hi"] }), vector: "", model: "" }] : new Promise((done) => setTimeout(() => done([]), 3000)));
    const { s } = open();
    s.wish("hindi songs");
    await vi.waitFor(() => { if (!s.songs) throw new Error("not yet"); }, 10_000);
    s.stop();
    await rest(s);
    expect([s.unheard, s.songs?.length]).toEqual([null, 5]);
  });
  it("Like leads to more like it, and Skip leaves out its film and singer", async () => {
    answer = (c) => (c.step === "plan" ? [{ is: "plan", plan: plan({ languages: ["hi"], from: 2000, to: 2010 }), vector: "", model: "" }] : []);
    const { s } = open();
    s.wish("x");
    await rest(s);
    const [skipped, liked] = s.songs ?? [];
    if (!skipped || !liked) throw new Error("no songs");
    [skipped.mark, liked.mark] = ["skipped", "liked"];
    s.more();
    await rest(s);
    const gone = lib.shop.song(skipped.song.row);
    expect(s.songs).toHaveLength(5);
    expect(s.songs?.some(({ song }) => { const t = lib.shop.song(song.row); return t.singers[0] === gone.singers[0] || (gone.film >= 0 && t.film === gone.film); })).toBe(false);
    expect(s.shallow).toBe(true); // a model reads the list now
  });
  it("after a failure the wish before still counts, and the failed one is gone", async () => {
    const { s } = open();
    s.wish("first");
    await rest(s);
    const good = answer;
    answer = () => [{ is: "trouble", why: "down", again: 0 }];
    s.wish("second");
    await rest(s);
    expect([s.sorry?.why, s.songs]).toEqual(["down", null]);
    answer = good;
    s.again();
    await rest(s);
    expect([s.asks, s.sorry]).toEqual([["first", "second"], null]);
  });
  it("keeps the words of the wish for the search, and says after 3 seconds how long it can take", async () => {
    answer = () => new Promise<Line[]>((done) => { setTimeout(() => done([{ is: "trouble", why: "slow", again: 0 }]), 3300); });
    const { s } = open();
    s.wish("like Kesariya but older");
    await vi.waitFor(() => expect(calls).toHaveLength(1), 10_000);
    expect(s.slow).toBe(false);
    await vi.waitFor(() => expect(s.slow).toBe(true), 3200);
    await rest(s);
    expect([s.sorry?.why, s.words]).toEqual(["slow", "like Kesariya but older"]);
    s.afresh();
    expect(s.words).toBe("");
  }, 15_000);
  it("a further wish such as \"but older\" says nothing by itself: the search gets the wish before it", async () => {
    const { s } = open();
    s.wish("rain");
    await rest(s);
    answer = () => [{ is: "trouble", why: "slow", again: 0 }];
    s.wish("but older");
    await rest(s);
    expect([s.sorry?.why, s.words]).toEqual(["slow", "rain"]);
  });
  it("Stop ends it, and what comes after \"Start again\" is not drawn", async () => {
    let go = () => {};
    answer = () => new Promise<Line[]>((done) => { go = () => done([{ is: "plan", plan: plan({ languages: ["hi"] }), vector: "", model: "" }]); });
    const { s } = open();
    s.wish("slow");
    await vi.waitFor(() => expect(calls).toHaveLength(1), 10_000);
    s.stop();
    await rest(s);
    expect(s.sorry?.why).toBe("stopped");
    s.again();
    await vi.waitFor(() => expect(calls).toHaveLength(2));
    s.afresh();
    go();
    await new Promise((done) => setTimeout(done, 50));
    expect([s.asks, s.songs, s.sorry, s.busy, s.done]).toEqual([[], null, null, false, []]);
  });
  it("sends no liked song, only songs close to them", async () => {
    const { s } = open([{ id: 1073359419 }]);
    s.fromLikes();
    await rest(s);
    expect(s.songs).toHaveLength(5);
    expect(calls.map((c) => c.step)).toEqual(["choose"]);
    expect(JSON.stringify(calls)).not.toContain("1073359419");
    expect(calls.some((c) => c.step === "choose" && c.songs.includes(lib.shop.rowOf.get(1073359419) ?? -1))).toBe(false);
  });
  it("loads nothing before the yes, and remembers it", async () => {
    const { s, mine } = open();
    mine.wishes = undefined;
    expect([s.agreed, files]).toEqual([false, []]);
    s.agree();
    expect([s.agreed, mine.wishes]).toEqual([true, NOTICE]);
    await vi.waitFor(() => expect(files).toHaveLength(2)); // after the script that reads them
  });
});
