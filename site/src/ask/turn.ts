// One turn of "Ask for a song", from the wish to the songs. The page only draws what comes out of `turn`; the exam (tools/ask/exam.ts)
// runs the same function. Nothing is kept here: the page holds `Talk` in memory and hands it back with the next wish or tap.
import { withYears } from "./beside.ts";
import { shown, type Shown } from "./check.ts";
import { inDanger, type Tongue } from "./danger.ts";
import { vectorOf } from "./meaning.ts";
import { type Choice, type Question, question, tapped } from "./question.ts";
import { fill, maySay, missing, own, rightTongues } from "./say.ts";
import { type Call, EMPTY, type Line, linesOf, MOST_MS, MOST_SONGS, NOTICE, type Plan, type Trouble } from "./shapes.ts";
import { START } from "./talk.ts";
import type { Tools } from "./tools.ts";
import { voiceIn, withVoice } from "./voice.ts";

/** What a conversation has come to. It stays on the visitor's device */
export interface Talk {
  /** The newest wish in the visitor's words: request 2 needs it. Never more than the newest */
  wish: string;
  plan: Plan;
  near: number[];
  /** Rows that were shown or that were "neither" */
  hidden: number[];
  asked: Question["is"][];
  /** It began without anything to go by, so we may ask before we answer */
  vague: boolean;
  vector: Int8Array | null;
  /** "I meant a song", said of `wish` */
  meant?: true;
}

export type Happening =
  | { is: "working"; at: "plan" | "search" | "choose" | "host" }
  /** So many songs were looked at, so many surely fit, and so many may */
  | { is: "looked"; songs: number; sure: number; open: number; /** Would fit, but we do not know every voice on them */ left?: number; /** what was asked for, so that the page can name the facts that were checked */ plan: Plan }
  /** beside: there are songs too, the question is only an offer */
  | { is: "question"; question: Question; text: string; beside: boolean }
  | { is: "songs"; songs: Shown[] }
  /** ai: a model wrote it, and the page says so */
  | { is: "sentence"; text: string; ai: boolean }
  /** No songs. other: not a wish for songs. missing: names that we don't have. offline: no connection. refused: our server did not take the request */
  | { is: "sorry"; why: Trouble | "other" | "missing" | "unknown" | "none" | "offline" | "refused"; text: string; again: number }
  /** Somebody may be in danger: the card of care.ts, in this language, and no songs. Nothing was sent */
  | { is: "care"; in: Tongue }
  /** Always last */
  | { is: "end"; talk: Talk | null; calls: number; units: number; ms: number };

export type Asked = { wish: string; talk?: Talk; /** "I meant a song" */ meant?: boolean } | { choice: Choice; talk: Talk } | { more: true; talk: Talk };
export interface With {
  tools: Tools;
  /** POST /api/ask */
  send: (call: Call, signal: AbortSignal) => Promise<Response>;
  sid: string;
  /** "Search deeper" */
  deep?: boolean;
  now?: () => number;
  /** For "stop" and for leaving the page */
  signal?: AbortSignal;
}

/** Do our facts leave something to choose? Then a model reads the best songs, and "Search deeper" gives it more of them */
export const readsList = (plan: Plan, near: readonly number[]): boolean => plan.taste || plan.moods.length > 0 || (plan.like !== "" && !plan.same.length) || near.length > 0;

const LIST = 24; // songs that a model reads. "Search deeper": all that a request may hold

export async function* turn(asked: Asked, { tools, send, sid, deep = false, now = Date.now, signal }: With): AsyncGenerator<Happening> {
  const began = now(), used = { calls: 0, units: 0 }, version = tools.lib.file.version, { shop, places } = tools.lib;
  const over = AbortSignal.timeout(MOST_MS), stop = signal ? AbortSignal.any([signal, over]) : over;
  let talk: Talk | null = "talk" in asked && asked.talk ? { ...asked.talk } : null;
  let trouble: { why: Trouble | "offline" | "refused"; again: number } | null = null;

  /** Sends a request and gives its lines. Whatever goes wrong ends in `trouble`, nothing is thrown */
  async function* lines(call: Call): AsyncGenerator<Line> {
    trouble = null;
    let ended = false;
    try {
      const reply = await send(call, stop);
      if (!reply.ok || !reply.body) {
        const { error, again } = (await reply.json().catch(() => ({}))) as { error?: string; again?: number };
        trouble = { why: error === "limit" || error === "busy" ? error : reply.status === 429 || reply.status >= 500 ? "down" : "refused", again: again ?? 0 };
        return;
      }
      for await (const l of linesOf(reply.body)) {
        if (l.is === "trouble") trouble = { why: l.why, again: l.again };
        else if (l.is === "end") { ended = true; used.calls += l.calls; used.units += l.units; } else yield l;
      }
      if (!ended && !trouble) trouble = { why: "down", again: 0 };
    } catch {
      trouble = { why: over.aborted ? "slow" : "offline", again: 0 };
    }
  }
  const sorry = (why: Extract<Happening, { is: "sorry" }>["why"], text = "", again = 0): Happening => ({ is: "sorry", why, text, again });
  const end = (): Happening => ({ is: "end", talk, calls: used.calls, units: Math.round(used.units * 100) / 100, ms: now() - began });
  // By a rule of our own, before anything is sent. A tap would send the words of the wish again
  const words = "wish" in asked ? asked.wish : (talk?.wish ?? ""), meant = "wish" in asked ? asked.meant === true : talk?.meant === true, danger = meant ? null : inDanger(words);
  if (danger) {
    yield { is: "care", in: danger };
    yield end();
    return;
  }
  const common = { agreed: NOTICE, sid, version, ...(meant ? { meant: true as const } : {}) };

  // 1. What is asked for? A tap needs no model
  if ("wish" in asked) {
    yield { is: "working", at: "plan" };
    let got: { plan: Plan; vector: string; model: string } | null = null, care = false;
    // The voice is ours: the model has never heard of that field, so it stays here and comes back afterwards
    const { voice: kept, ...others } = talk?.plan ?? EMPTY, before: Plan | null = talk && others;
    for await (const l of lines({ ...common, step: "plan", wish: asked.wish, ...(before ? { before } : {}) })) if (l.is === "plan") got = l; else care ||= l.is === "care";
    if (care) {
      yield { is: "care", in: "en" };
      yield end();
      return;
    }
    const why = trouble as { why: Trouble | "offline" | "refused"; again: number } | null;
    if (!got) {
      yield sorry(why?.why ?? "down", "", why?.again);
      yield end();
      return;
    }
    const said = tools.hears ? voiceIn(asked.wish) : null, voice = said ?? (got.plan.singers.length ? "" : kept);
    const heard = voice ? withVoice(got.plan, voice) : got.plan, plan = withYears(tools, heard, asked.wish, talk?.plan);
    talk = { ...START, ...(talk ? { near: talk.near, hidden: talk.hidden, asked: talk.asked } : {}), wish: asked.wish, plan, vague: plan.kind === "unclear", vector: got.model === tools.meaning?.model ? vectorOf(got.vector) : null, ...(meant ? { meant } : {}) };
  } else if ("choice" in asked && talk) {
    const { choice } = asked;
    talk = { ...talk, ...tapped(talk.plan, talk.near, choice) };
  }
  if (!talk) throw new Error("a tap without a talk");
  const { plan } = talk, { speech } = plan;
  if (plan.kind === "other") {
    yield sorry("other", own("other", speech));
    yield end();
    return;
  }

  // 2. Our own search, on this device
  yield { is: "working", at: "search" };
  await Promise.race([tools.ready(plan), new Promise<void>((done) => { if (stop.aborted) done(); else stop.addEventListener("abort", () => done(), { once: true }); })]);
  const want = tools.understand(plan, talk.near);
  const title = (row: number) => (row < 0 ? "" : shop.song(row).title);
  if (want.missing.length) {
    yield sorry("missing", missing(want.missing, speech, talk.wish));
    yield end();
    return;
  }
  if (want.unknown.length) {
    yield sorry("unknown", own("unknown", speech, { like: title(want.like) }));
    yield end();
    return;
  }
  const found = await tools.find(want, talk.vector);
  yield { is: "looked", songs: shop.shipped, sure: found.sure, open: found.open, plan, ...(found.left ? { left: found.left } : {}) };
  const hidden = new Set(talk.hidden), left = found.rows.filter((row) => !hidden.has(row));
  const next = question(tools, left, want, talk.asked);
  const ask = (q: Question, beside: boolean): Happening => {
    if (talk) {
      talk.asked = [...talk.asked, q.is];
      // Whatever the answer is, these two were seen
      if (q.is === "closer") talk.hidden = [...talk.hidden, ...q.choices.flatMap((c) => (c.is === "song" ? [c.of] : []))];
    }
    return { is: "question", question: q, text: own(q.is, speech), beside };
  };
  if (talk.vague && next && !("more" in asked)) {
    yield ask(next, false);
    yield end();
    return;
  }
  const first = shown(tools, want, found, [], hidden);
  const unheard = found.left ? ` ${own("voices", speech, { n: found.left.toLocaleString("en-IN") })}` : "";
  if (!first.length) {
    if (found.missing) yield sorry("missing", missing([found.missing], speech, talk.wish));
    else yield sorry("none", (found.say || own("none", speech)) + unheard);
    yield end();
    return;
  }

  // 3. Where our facts decide, the songs are there at once. For moods, moments and "like …" a model reads the best ones first
  const pick = readsList(plan, talk.near);
  if (!pick) yield { is: "songs", songs: first };
  const list = pick ? [...new Set([...first.map((s) => s.row), ...left])].slice(0, deep ? MOST_SONGS : LIST) : first.map((s) => s.row);
  let songs = first, said = "";
  const call: Call = { ...common, step: "choose", wish: talk.wish, plan, songs: list, pick, deep, used: { calls: used.calls, ms: now() - began } };
  let there = !pick;
  for await (const l of lines(call)) {
    if (l.is === "working") yield l;
    if (l.is === "order" && pick && !there) {
      songs = shown(tools, want, found, l.songs.filter((row) => list.includes(row)), hidden);
      there = true;
      yield { is: "songs", songs };
    }
    if (l.is === "say") said = l.text;
  }
  // The model did not answer: our own order is good enough, and nobody has to be told
  if (!there) yield { is: "songs", songs };
  talk.hidden = [...talk.hidden, ...songs.map((s) => s.row)];

  const one = <T>(all: T[] | undefined): T | undefined => (all?.length === 1 ? all[0] : undefined);
  // {who} is somebody who sings on all of the songs. "The same singer" as on a duet can be the one or the other
  const singer = songs[0]?.reasons.find((r) => r.is === "singers" && songs.every((s) => s.reasons.some((o) => o.is === "singers" && o.of === r.of)))?.of, film = want.films && one([...want.films]);
  const text = maySay(said, speech, talk.wish, songs.flatMap((s) => [title(s.row), ...shop.song(s.row).singers.map((k) => places.singers[k] ?? "")]), [songs.length, plan.from, plan.to].filter(Boolean)) && rightTongues(said, plan.languages, songs.map((s) => shop.song(s.row).language))
    ? fill(said, { who: typeof singer === "string" ? singer : "", film: typeof film === "number" ? (places.films[film] ?? "") : "", like: title(want.like) }) : "";
  const note = songs.some((s) => s.unsure.some((o) => o !== "mood")) ? ` ${own("open", speech)}` : songs.some((s) => s.unsure.includes("mood")) ? ` ${own("moods", speech)}` : "";
  const loose = found.loose ? ` ${own("loose", speech)}` : "";
  yield { is: "sentence", text: (text || own(songs.length < 3 ? "few" : "found", speech)) + loose + unheard + note, ai: text !== "" };
  const beside = question(tools, left.filter((row) => !songs.some((s) => s.row === row)), want, talk.asked);
  if (pick && beside) yield ask(beside, true);
  yield end();
}

export { begin } from "./talk.ts";
