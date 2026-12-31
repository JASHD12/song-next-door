// One turn of "Ask for a song", from the wish to the songs. The page only draws what comes out of `turn`; the exam (tools/ask/exam.ts)
// runs the same function. Nothing is kept here: the page holds `Talk` in memory and hands it back with the next wish or tap.
import { fresh, whichFilm, withYears } from "./beside.ts";
import { shown, type Shown } from "./check.ts";
import { inDanger, type Tongue } from "./danger.ts";
import { DRIVING, furious, GENTLE, GYM, type Hint, hintsIn, isActor, justTitle, justWords, type LeftOut, leftOutOf, LOUD, meansOne, moodsMeant, moodsOfDay, OTHER_FILM, sameAsShown, saysMore, THEMES, titleIn, wantsAny, withoutGuess, withTitle, yearsMeant } from "./heard.ts";
import { vectorOf } from "./meaning.ts";
import { claims, goneOn, named, NO_NOTS, type Nots, speaksOfTime, withNots } from "./not.ts";
import { type Choice, type Question, question, tapped } from "./question.ts";
import { terms } from "./words.ts";
import { cannotSay, fill, hardly, lacks, maySay, own, rightTongues } from "./say.ts";
import { type Call, EMPTY, empty, FIVE, type Line, linesOf, MOODS, MOST_MS, MOST_SONGS, NOTICE, type Plan, type Speech, type Trouble } from "./shapes.ts";
import { START } from "./talk.ts";
import { tongueOf } from "./tongue.ts";
import { type Found, GOES, type Tools, type Want } from "./tools.ts";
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
  /** What our own rules heard in the wish: moods that come first, and what we cannot search for */
  prefer?: Hint[];
  left?: LeftOut[];
  /** What the wishes so far do not want, where the plan has no field for it */
  nots?: Nots;
  /** Years that the wish means without saying them. The page tells which */
  meantYears?: [from: number, to: number];
  /** The wish wants what is new. meantYears holds the last two years of our list then, and older songs come if those are too few */
  fresh?: true;
  /** The songs that were shown last: "more by the same music director" means theirs */
  last?: number[];
  /** "I meant a song", said of `wish` */
  meant?: true;
}

export type Happening =
  | { is: "working"; at: "plan" | "search" | "choose" | "host" }
  /** So many songs were looked at, so many surely fit, and so many may */
  | { is: "looked"; songs: number; sure: number; open: number; /** Would fit, but we do not know every voice on them */ left?: number; /** what was asked for, so that the page can name the facts that were checked */ plan: Plan; nots?: Nots }
  /** beside: there are songs too, the question is only an offer */
  | { is: "question"; question: Question; text: string; beside: boolean; /** The way of writing of the wish, for all that stands around the question */ speech: Speech }
  | { is: "songs"; songs: Shown[] }
  /** ai: a model wrote it, and the page says so */
  | { is: "sentence"; text: string; ai: boolean }
  /** No songs. other: not a wish for songs. missing: names that we don't have. offline: no connection. refused: our server did not take the request */
  | { is: "sorry"; why: Trouble | "other" | "missing" | "unknown" | "none" | "offline" | "refused"; text: string; again: number }
  /** Somebody may be in danger: the card of care.ts, in this language, and no songs. By our rule: then nothing was sent. Or our server has asked a model. beside: that answer came late, songs are there already, and the card goes above them */
  | { is: "care"; in: Tongue; beside?: true }
  /** Our server could not find out whether somebody may need help: one quiet line that leads to the card */
  | { is: "unheard"; in: Tongue }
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

const ENOUGH = 3; // of five songs that have what a word of the wish stands for. With fewer the page says how many
/** Whoever says this wants the voices on one song */
const TOGETHER = /(?<![\p{L}\p{M}])(?:duets?|together|sa+th|jugalbandi|both|dono|युगल|साथ|दोनों|डुएट)(?![\p{L}\p{M}])/iu;
type Given = "older" | "together" | "fame" | "moodless" | "loose" | "";
/**
 * Nothing fits all of it. What may go, the least important first, and what the page says then. Names, films, and the years and languages that the wish itself names
 * never go: "Arijit Singh songs from the 1970s" has the answer that there are none.
 */
function looser(want: Want, wish: string): [Given, (w: Want) => Want][] {
  const { plan } = want, without = (w: Want, less: Partial<Plan>): Want => ({ ...w, plan: { ...w.plan, ...less } }), ways: [Given, (w: Want) => Want][] = [];
  if (want.avoid.length) ways.push(["", (w) => ({ ...w, avoid: [] })]);
  if (plan.known) ways.push(["fame", (w) => without(w, { known: "" })]);
  if (want.singers.length > 1 && !TOGETHER.test(wish)) ways.push(["together", (w) => ({ ...w, singers: [], oneOf: new Set(w.singers.flatMap((who) => [...who])) })]);
  if (plan.moods.length) ways.push(["moodless", (w) => without(w, { moods: [] })]);
  if ((plan.from || plan.to) && !speaksOfTime(wish)) ways.push(["loose", (w) => ({ ...without(w, { from: 0, to: 0 }), from: 0, to: 0 })]);
  if (plan.languages.length && !named(wish, plan).length) ways.push(["loose", (w) => without(w, { languages: [] })]);
  return ways;
}
const LIST = 24; // songs that a model reads. "Search deeper": all that a request may hold

/** What our server says about somebody who may need help, after the songs have gone on without it */
interface Late { answer: Promise<"care" | "unheard" | null> | null }

export async function* turn(asked: Asked, given: With): AsyncGenerator<Happening> {
  const late: Late = { answer: null }, enough = new AbortController(), signal = given.signal ? AbortSignal.any([given.signal, enough.signal]) : enough.signal;
  const all = steps(asked, { ...given, signal }, late), tongue = "wish" in asked ? tongueOf(asked.wish) : "en";
  let shows = false, dropped = false, next = all.next();
  for (;;) {
    let { answer } = late;
    const wait = answer?.then((said) => ({ said })), got = wait ? await Promise.race([next, wait]) : await next;
    if (!("said" in got)) {
      if (got.done) return;
      ({ answer } = late); // it may have come with this very step
      if (got.value.is !== "end" || !answer) {
        if (got.value.is === "end" && dropped) yield { ...got.value, talk: ("talk" in asked && asked.talk) || null };
        else if (!dropped) yield got.value;
        shows ||= ["songs", "question", "sorry"].includes(got.value.is);
        next = all.next();
        continue;
      }
    }
    // The answer is there, or everything else is
    const said = "said" in got ? got.said : await answer;
    late.answer = null;
    if (said === "unheard") yield { is: "unheard", in: tongue };
    if (said === "care") {
      yield { is: "care", in: tongue, ...(shows ? { beside: true as const } : {}) };
      // Nothing is shown yet: then no songs come either
      if (!shows) { dropped = true; enough.abort(); }
    }
  }
}

async function* steps(asked: Asked, { tools, send, sid, deep = false, now = Date.now, signal }: With, late: Late): AsyncGenerator<Happening> {
  const began = now(), used = { calls: 0, units: 0 }, version = tools.lib.file.version, { shop, places } = tools.lib;
  const over = AbortSignal.timeout(MOST_MS), stop = signal ? AbortSignal.any([signal, over]) : over;
  let talk: Talk | null = "talk" in asked && asked.talk ? { ...asked.talk } : null;
  let silent = false;
  let trouble: { why: Trouble | "offline" | "refused"; again: number } | null = null;

  /** Sends a request and gives its lines. Whatever goes wrong ends in `trouble`, nothing is thrown */
  async function* lines(call: Call): AsyncGenerator<Line> {
    trouble = null;
    let ended = false, counted = { calls: 0, units: 0 };
    const count = (l: { calls: number; units: number }) => { used.calls += l.calls - counted.calls; used.units += l.units - counted.units; counted = l; };
    try {
      const reply = await send(call, stop);
      if (!reply.ok || !reply.body) {
        const { error, again } = (await reply.json().catch(() => ({}))) as { error?: string; again?: number };
        trouble = { why: error === "limit" || error === "busy" ? error : reply.status === 429 || reply.status >= 500 ? "down" : "refused", again: again ?? 0 };
        return;
      }
      for await (const l of linesOf(reply.body)) {
        if (l.is === "trouble") trouble = { why: l.why, again: l.again };
        else if (l.is === "end") { ended = true; count(l); } else { if (l.is === "open") count(l); yield l; }
      }
      if (!ended && !trouble) trouble = { why: "down", again: 0 };
    } catch {
      trouble = { why: over.aborted ? "slow" : "offline", again: 0 };
    } finally {
      // Cut off, refused or no connection: then nobody has looked for more than our own rule can see
      if (call.step === "plan") silent = !ended;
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
    let got: { plan: Plan; vector: string; model: string } | null = null, care = false, unheard = false, worked = false;
    // The voice is ours: the model has never heard of that field, so it stays here and comes back afterwards
    const { voice: kept, ...others } = talk?.plan ?? EMPTY, before: Plan | null = talk && others, all = lines({ ...common, step: "plan", wish: asked.wish, ...(before ? { before } : {}) });
    // Nothing but a title of ours: a name wins over what a model thinks of it, as in the search. Not over the rule
    const title = justTitle(asked.wish, tools.names), rest = async () => {
      for (let l = await all.next(); !l.done; l = await all.next()) {
        if (l.value.is === "open") return true;
        if (l.value.is === "plan") got = l.value;
        worked ||= l.value.is === "working";
        care ||= l.value.is === "care";
        unheard ||= l.value.is === "unheard";
      }
      unheard ||= silent && !meant && !care;
      if (care && worked && title) [care, unheard] = [false, true];
      return false;
    };
    if (await rest()) late.answer = rest().then(() => (care ? "care" : unheard ? "unheard" : null));
    else if (care) {
      yield { is: "care", in: tongueOf(asked.wish) };
      yield end();
      return;
    } else if (unheard) {
      yield { is: "unheard", in: tongueOf(asked.wish) };
      if (!got && title && worked && !trouble) got = { plan: { ...EMPTY, title }, vector: "", model: "" };
    }
    const why = trouble as { why: Trouble | "offline" | "refused"; again: number } | null;
    if (!got) {
      yield sorry(why?.why ?? "down", "", why?.again);
      yield end();
      return;
    }
    // A title of ours in the wish says more than a model that finds no wish for songs in it
    const known = got.plan.kind === "other" ? titleIn(asked.wish, tools.names) : "";
    if (known) got = { ...got, plan: { ...EMPTY, speech: got.plan.speech, title: known } };
    const same = talk?.last && sameAsShown(asked.wish, got.plan), who = same && talk?.last ? await tools.who(talk.last, same) : "";
    if (who && talk?.last) {
      const films = OTHER_FILM.test(asked.wish) ? [...new Set(talk.last.map((row) => shop.song(row).film).filter((f) => f >= 0))].map((f) => places.films[f] ?? "") : [];
      got = { ...got, plan: { ...got.plan, kind: "songs", films: [], singers: same === "singer" ? [who] : [], composers: same === "composer" ? [who] : [], notFilms: [...new Set([...got.plan.notFilms, ...films])] } };
    }
    const said = tools.hears ? voiceIn(asked.wish) : null, voice = said ?? (got.plan.singers.length ? "" : kept);
    const heard = voice ? withVoice(got.plan, voice) : got.plan, on = talk && !who ? goneOn(heard, asked.wish, talk.plan) : heard;
    // What the wish says no to goes last: nothing may bring it back
    const { plan: clean, nots } = withNots(tools.names, withTitle(withYears(tools, whichFilm(moodsMeant(on, asked.wish, talk?.plan), asked.wish), asked.wish, talk?.plan), asked.wish), asked.wish, talk ?? undefined);
    const today = new Date(now()).getFullYear(), isNew = clean.kind !== "other" && !clean.like && !clean.title && fresh(asked.wish) && !(empty(clean) && meansOne(asked.wish)), last = isNew ? tools.newest(today) : 0;
    const left = leftOutOf(asked.wish, clean), years: [number, number] | null = isNew ? [last - 1, last] : yearsMeant(asked.wish, clean, today), sure = withoutGuess(clean, asked.wish, left), told: Plan = years ? { ...sure, from: years[0], to: years[1] } : sure;
    if (years && left.includes("time")) left.splice(left.indexOf("time"), 1);
    // A model that writes an actor down as a singer: the rest of the wish still counts. Beside a film see below
    const actors = told.films.length ? [] : told.singers.filter((name) => isActor(name) && !tools.names.singer(name).length), plan: Plan = actors.length ? { ...told, singers: told.singers.filter((name) => !actors.includes(name)) } : told;
    if (actors.length && !left.includes("actor")) left.unshift("actor");
    const fury = left.includes("pace") && furious(asked.wish, plan);
    if (fury) plan.moods = [];
    plan.moods = moodsOfDay(plan, asked.wish, GOES);
    // The moods of the wish before stay, if the plan has kept them
    const old = talk?.plan.moods.every((m) => plan.moods.includes(m)) ? (talk.prefer ?? []) : [], hints = [...new Set([...old, ...hintsIn(asked.wish, plan)])].filter((h) => !nots.moods.includes(h)), bare = plan.kind !== "other" && empty(plan);
    const goes = left.includes("pace") ? (GYM.test(asked.wish) ? DRIVING : fury ? LOUD : ["happy", "party"]) : [...new Set(hints.flatMap((h) => (MOODS.some((m) => m === h) ? [h] : (GOES[h] ?? []))))];
    if (bare) [plan.kind, plan.moods] = goes.length || nots.moods.length || nots.years.length ? ["songs", goes.filter((m) => !nots.moods.includes(m))] : ["unclear", []];
    else if (plan.kind === "unclear") plan.kind = "songs";
    // A bride who leaves her parents is no broken heart, whatever a model thinks
    if (hints.includes("bidaai")) plan.moods = ["family"].filter((m) => !nots.moods.includes(m));
    if (fury) plan.moods = LOUD.filter((m) => !nots.moods.includes(m));
    // What a model writes down for a gym is any mood. Our own labels for it are three
    if (left.includes("pace") && GYM.test(asked.wish)) plan.moods = DRIVING.filter((m) => !nots.moods.includes(m));
    const prefer = hints.filter((h) => plan.moods.length !== 1 || plan.moods[0] !== h);
    talk = { ...START, ...(talk ? { near: talk.near, hidden: talk.hidden, asked: talk.asked } : {}), wish: asked.wish, plan, ...(prefer.length ? { prefer } : {}), ...(left.length ? { left } : {}), ...(nots.moods.length || nots.years.length || nots.songs?.length ? { nots } : {}), ...(years ? { meantYears: years } : {}), ...(isNew ? { fresh: true as const } : {}), vague: plan.kind === "unclear" && !left.length && meansOne(asked.wish), vector: got.model === tools.meaning?.model ? vectorOf(got.vector) : null, ...(meant ? { meant } : {}) };
  } else if ("choice" in asked && talk) {
    const { choice } = asked;
    talk = { ...talk, ...tapped(talk.plan, talk.near, choice) };
    if (choice.is === "language") talk.plan = { ...talk.plan, notLanguages: talk.plan.notLanguages.filter((l) => l !== choice.of) };
  }
  if (!talk) throw new Error("a tap without a talk");
  let { plan } = talk;
  const { speech } = plan, cannot = (talk.left ?? []).map((what) => cannotSay(what, speech)), prefer = talk.prefer ?? [];
  // A tap may ask for just what a wish did not want. Then the tap counts
  const { moods, years, songs: out } = talk.nots ?? NO_NOTS, nots: Nots = { ...(out ? { songs: out } : {}), moods: moods.filter((m) => !plan.moods.includes(m)), years: years.filter(([from, to]) => !((plan.from || plan.to) && plan.from >= from && (plan.to || 9999) <= to)) };
  const avoid = talk.left?.includes("pace") ? GENTLE.filter((m) => !plan.moods.includes(m)) : [], more = saysMore(plan, talk.wish) || prefer.length > 0 || talk.near.length > 0 || nots.moods.length > 0 || nots.years.length > 0;
  if (plan.kind === "other") {
    yield sorry("other", own("other", speech));
    yield end();
    return;
  }

  if (cannot.length && !more) {
    yield sorry("missing", cannot.join(" "));
    yield end();
    return;
  }

  if (plan.languages.length && !tools.speaks(plan.languages)) {
    yield sorry("missing", plan.languages.map((l) => lacks(tools.lib.file.languages[l] ?? "", speech)).join(" "));
    yield end();
    return;
  }

  // 2. Our own search, on this device
  yield { is: "working", at: "search" };
  await Promise.race([tools.ready(plan), new Promise<void>((done) => { if (stop.aborted) done(); else stop.addEventListener("abort", () => done(), { once: true }); })]);
  const look = (p: Plan) => tools.understand(p, talk?.near, prefer, nots, avoid);
  let want = look(plan), foreign = false, nameless = false;
  // The film is there and the singer is not on it, often because it is an actor: then the songs of the film, and it says so
  if (want.films && plan.singers.length && want.missing.every((name) => plan.singers.includes(name)) && (want.missing.length || !tools.sungIn(want))) {
    foreign = true;
    talk.plan = plan = { ...plan, singers: [] };
    want = look(plan);
  }
  const title = (row: number) => (row < 0 ? "" : shop.song(row).title);
  if (want.missing.length) {
    // A name that we don't have does not stop the rest of the wish, if there is something to go by
    const gone = new Set(want.missing), here = (names: string[]) => names.filter((n) => !gone.has(n));
    const rest: Plan = { ...plan, singers: here(plan.singers), composers: here(plan.composers), films: here(plan.films), ...(gone.has(plan.like) ? { like: "", by: "", same: [] } : {}), ...(gone.has(plan.title) ? { title: "" } : {}) };
    if (saysMore({ ...EMPTY, languages: rest.languages, from: rest.from, to: rest.to, moods: rest.moods, singers: rest.singers, composers: rest.composers, films: rest.films, like: rest.like, title: rest.title }, talk.wish)) {
      nameless = !justWords(talk.wish, plan, want.missing);
      talk.plan = plan = rest;
      want = look(plan);
    }
  }
  if (want.missing.length) {
    yield sorry("missing", own("name", speech));
    yield end();
    return;
  }
  if (want.unknown.length) {
    yield sorry("unknown", own("unknown", speech, { like: title(want.like) }));
    yield end();
    return;
  }
  let found: Found = await tools.find(want, talk.vector);
  const given = new Set<Given>(), seen = new Set(talk.hidden);
  // "New": the last two years. Are they too few, the newest of the others follow, and it says so
  if (talk.fresh && talk.meantYears && plan.from === talk.meantYears[0] && found.rows.filter((row) => !seen.has(row) && tools.year(row)).length < FIVE) {
    const wider: Want = { ...want, plan: { ...plan, from: 0, to: 0 }, from: 0, to: 0 }, got = await tools.find(wider, talk.vector), more = got.rows.filter((row) => !tools.year(row) || !found.rows.includes(row)).sort((a, b) => tools.year(b) - tools.year(a));
    if (more.length) {
      [want, plan, found] = [wider, wider.plan, { ...got, rows: [...found.rows.filter(tools.year), ...more] }];
      given.add("older");
    }
  }
  // Nothing to go by: well known songs, those in the language of the wish first. The question under them asks for more
  const open = plan.kind === "unclear" && !talk.vague;
  if (open) {
    want = look({ ...plan, known: "well" });
    found = await tools.find(want, null);
    if (speech !== "en") found = { ...found, rows: [...found.rows].sort((a, b) => Number(tools.isHindi(b)) - Number(tools.isHindi(a))) };
  }
  if (!found.rows.length && !found.missing && !found.say) {
    const ways = looser(want, talk.wish);
    for (const some of [...ways.map((way) => [way]), ...ways.slice(1).map((_, i) => ways.slice(0, i + 2))]) {
      const wider = some.reduce((w, [, less]) => less(w), want), got = await tools.find(wider, talk.vector);
      if (!got.rows.length) continue;
      [want, found, plan] = [wider, got, wider.plan];
      for (const [what] of some) if (what) given.add(what);
      break;
    }
  }
  yield { is: "looked", songs: shop.shipped, sure: found.sure, open: found.open, plan, ...(talk.nots ? { nots } : {}), ...(found.left ? { left: found.left } : {}) };
  const hidden = seen, left = found.rows.filter((row) => !hidden.has(row));
  const next = question(tools, left, want, talk.asked);
  const ask = (q: Question, beside: boolean): Happening => {
    if (talk) {
      talk.asked = [...talk.asked, q.is];
      // Whatever the answer is, these two were seen
      if (q.is === "closer") talk.hidden = [...talk.hidden, ...q.choices.flatMap((c) => (c.is === "song" ? [c.of] : []))];
    }
    return { is: "question", question: q, text: own(q.is, speech), beside, speech };
  };
  if (talk.vague && next && !("more" in asked)) {
    yield ask(next, false);
    yield end();
    return;
  }
  const first = shown(tools, want, found, [], hidden);
  const unheard = found.left ? ` ${own("voices", speech, { n: found.left.toLocaleString("en-IN") })}` : "";
  if (!first.length) {
    if (found.missing) yield sorry("missing", own("name", speech));
    else yield sorry("none", (found.say || own("none", speech)) + unheard);
    yield end();
    return;
  }

  if (open) {
    yield { is: "songs", songs: first };
    talk.hidden = [...talk.hidden, ...first.map((s) => s.row)];
    talk.last = first.map((s) => s.row);
    yield { is: "sentence", text: own(wantsAny(talk.wish) ? "famous" : "part", speech), ai: false };
    const beside = question(tools, left.filter((row) => !talk?.hidden.includes(row)), look(plan), talk.asked);
    if (beside) yield ask(beside, true);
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
      const chosen = l.songs.filter((row) => list.includes(row)), first = prefer.length > 0 && want.like < 0 && want.title < 0 && !want.near.length;
      // Songs of the last two years stand before the others, whatever the model likes best
      const recent = given.has("older") ? (talk?.meantYears?.[0] ?? 0) : 0, ordered = first ? [...chosen, ...left].sort((a, b) => tools.first(b, want, found.home) - tools.first(a, want, found.home)) : chosen;
      songs = shown(tools, want, found, recent ? [...ordered].sort((a, b) => Number(tools.year(b) >= recent) - Number(tools.year(a) >= recent)) : ordered, hidden);
      there = true;
      yield { is: "songs", songs };
    }
    if (l.is === "say") said = l.text;
  }
  // The model did not answer: our own order is good enough, and nobody has to be told
  if (!there) yield { is: "songs", songs };
  talk.hidden = [...talk.hidden, ...songs.map((s) => s.row)];
  talk.last = songs.map((s) => s.row);

  const one = <T>(all: T[] | undefined): T | undefined => (all?.length === 1 ? all[0] : undefined);
  // {who} is somebody who sings on all of the songs. "The same singer" as on a duet can be the one or the other
  const singer = songs[0]?.reasons.find((r) => r.is === "singers" && songs.every((s) => s.reasons.some((o) => o.is === "singers" && o.of === r.of)))?.of, film = want.films && one([...want.films]);
  const text = maySay(said, speech, talk.wish, songs.flatMap((s) => [title(s.row), ...shop.song(s.row).singers.map((k) => places.singers[k] ?? "")]), [songs.length, plan.from, plan.to].filter(Boolean)) && rightTongues(said, plan.languages, songs.map((s) => shop.song(s.row).language)) && !claims(said, plan, nots, songs.map((s) => tools.moods(s.row)))
    ? fill(said, { who: typeof singer === "string" ? singer : "", film: typeof film === "number" ? (places.films[film] ?? "") : "", like: title(want.like) }) : "";
  const note = songs.some((s) => s.unsure.some((o) => o !== "mood")) ? ` ${own("open", speech)}` : songs.some((s) => s.unsure.includes("mood")) ? ` ${own("moods", speech)}` : "";
  const loose = found.loose ? ` ${own("loose", speech)}` : "";
  // What was left out is said in our own words, in the place of the model's sentence: nothing may sound as if the whole wish had been followed
  const few = prefer.flatMap((hint) => { const n = songs.filter((s) => tools.stands(s.row, hint)).length; return n < (THEMES.includes(hint) ? songs.length : Math.min(ENOUGH, songs.length)) && !THEMES.some((other) => other !== hint && THEMES.includes(hint) && prefer.includes(other) && songs.every((s) => tools.stands(s.row, other) || tools.stands(s.row, hint))) ? [hardly(n, hint, speech)] : []; });
  // Words that a name should hold, and hardly one of these does: then nothing of ours says that the songs are about it
  const about = plan.words && !want.films && want.like < 0 && want.title < 0 && !cannot.length && !prefer.length ? terms(plan.words).filter((w) => w.length > 2) : [];
  if (about.length && songs.filter((s) => terms(title(s.row)).some((w) => about.includes(w))).length < Math.min(ENOUGH, songs.length)) cannot.push(own("theme", speech));
  const short = [...cannot, ...(nameless ? [own("name", speech)] : []), ...[...given].map((what) => own(what || "loose", speech))];
  const plain = foreign ? [own("foreign", speech)] : [...short, ...few, ...(short.length && !given.has("together") && !given.has("loose") ? [own("rest", speech)] : [])];
  const era = talk.meantYears && plan.from === talk.meantYears[0] && plan.to === talk.meantYears[1] ? ` ${own("meant", speech, { from: String(plan.from), to: String(plan.to) })}` : "";
  yield { is: "sentence", text: (plain.join(" ") || text || own(songs.length < 3 ? "few" : "found", speech)) + era + loose + unheard + note, ai: text !== "" && !plain.length };
  const beside = question(tools, left.filter((row) => !songs.some((s) => s.row === row)), want, talk.asked);
  if (pick && beside) yield ask(beside, true);
  yield end();
}

export { begin } from "./talk.ts";
