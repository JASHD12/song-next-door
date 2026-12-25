// Made-up weeks for the watchman: votes as they might come on a normal site in India, and a watchman who looks at them as the real one does.
// The numbers behind them are guesses, because the site has no visitors to measure yet. Look again when it has.
import { bodyOf, faults, type Report, type Status, step } from "../watchman.ts";

const HOUR = 3_600_000, DAY = 24 * HOUR;
export const START = Date.UTC(2027, 0, 4); // a Monday
/** Votes of each UTC hour as parts of a day: quiet from 19 to 1 (night in India), most at 14 to 17 (evening) */
const SHAPE = [0.5, 1, 1.5, 2.5, 3, 3.5, 4, 4.5, 4.5, 4, 4, 4.5, 5.5, 7, 9, 10, 9.5, 8, 5.5, 3, 1.5, 0.8, 0.4, 0.3];
const WHOLE = SHAPE.reduce((a, b) => a + b, 0);

/** The same chances at each run */
export function chance(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296; };
}
const normal = (random: () => number) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
const poisson = (mean: number, random: () => number) => {
  if (mean > 50) return Math.max(0, Math.round(mean + Math.sqrt(mean) * normal(random)));
  let n = 0;
  for (let left = Math.exp(-mean), p = random(); p > left; p *= random()) n++;
  return n;
};

export interface World { day: number; growth: number }
/** Votes per hour. day: votes of a usual day at the start. growth: per week, 0.3 is 30 percent more. Weekends have 40 percent more, some days and hours are better than others, and a few visitors vote very much. */
export function normalHours({ day, growth }: World, weeks: number, random: () => number): number[] {
  const hours: number[] = [];
  for (let d = 0; d < weeks * 7; d++) {
    const mood = Math.exp(0.2 * normal(random)) * (d % 7 >= 5 ? 1.4 : 1) * (1 + growth) ** (d / 7);
    for (const part of SHAPE) {
      const visitors = poisson(day * part / WHOLE * mood * Math.exp(0.15 * normal(random)) / 8, random);
      let votes = 0;
      for (let i = 0; i < visitors; i++) votes += Math.min(600, Math.round(4.85 * Math.exp(normal(random)))); // 8 on average, one in a hundred gives 50 and more
      hours.push(votes);
    }
  }
  return hours;
}

const NAMES = ["top", "hi", "ta", "te", "ml", "kn", "mr", "gu", "as", "bh", "hr", "or", "ra", "pa", "bn"];
/** What /api/status would say at this time if all charts came, each at its hour. broken: from this time on none came */
export function statusAt(votes: number[], now: number, broken = Infinity): Status {
  const count = Math.floor((now - 23 * 60_000) / HOUR) * HOUR; // the last minute 23
  const to = (count - START) / HOUR;
  const from = Math.max(0, to - 336);
  const charts = Object.fromEntries(NAMES.map((name, i) => {
    const clock = (i === 0 ? 21 : i - 1) * HOUR + 23 * 60_000;
    let good = Math.floor((now - clock) / DAY) * DAY + clock;
    while (good >= broken) good -= DAY;
    return [name, good < START ? null : { good, error: good + DAY <= now ? "chart_403" : "" }];
  }));
  const taps = (day: number) => votes.slice(Math.max(0, (day - START) / HOUR), Math.max(0, Math.min(to, (day - START) / HOUR + 24))).reduce((a, b) => a + b, 0);
  const today = Math.floor(now / DAY) * DAY, share = (day: number) => Math.round(taps(day) * 3 / 1000);
  return {
    since: START + 23 * 60_000, counted: count + 23 * 60_000, charts, limits: { database: { today: share(today), yesterday: share(today - DAY) }, assistant: null },
    votes: { from: START + from * HOUR, hours: votes.slice(from, to).map((n) => Math.floor(n / 10) * 10) },
  };
}

/** The watchman through all these weeks. GitHub starts late, up to an hour, and leaves out one round of 30. Gives back each thing he did with his report, with the rules behind it. */
export function watch(votes: number[], random: () => number, broken = Infinity): { time: number; did: string; rules: string[] }[] {
  const done: { time: number; did: string; rules: string[] }[] = [];
  let report = null as Report | null;
  for (let clock = START + 2 * HOUR + 41 * 60_000; clock < START + votes.length * HOUR; clock += 3 * HOUR) {
    const now = clock + Math.floor(random() * HOUR);
    if (random() < 1 / 30) continue;
    const found = faults({ site: true, songs: true, status: statusAt(votes, now, broken) }, now);
    const did = step(report, found, now);
    if (did === "nothing") continue;
    const before: string = report?.body ?? "";
    report = { number: 1, open: did !== "close" && did !== "forget", body: bodyOf(found, now, before) };
    done.push({ time: now, did, rules: found.map(({ rule }) => rule) });
  }
  return done;
}
