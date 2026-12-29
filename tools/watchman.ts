// The watchman's rules: plain functions without network or files. tools/watch.ts asks the site and GitHub, .github/workflows/watchman.yml starts it.
// It sees only what everybody may see: if the site answers, and the times and counts of GET /api/status. Section 8.6 of HANDOVER.md.

export const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const OLDEST_CHART = 26 * HOUR; // each chart is new once a day. Two hours more for a late start
const OLDEST_COUNT = 4 * HOUR; // the timed job runs every hour
export const FULLEST = 80; // percent of a day's limit

// Votes. The numbers are chosen with the made-up weeks in tools/test/weeks.ts.
const LATEST = 6; // hours that are judged at each look. The looks are three hours apart, and GitHub leaves one out now and then
const LEAST_HISTORY = 7 * 24; // hours. With less nobody knows what is usual
const WAVE = 300; // fewer votes in an hour are never a wave: one eager visitor can do that. It is also 1 percent of the day's limit
const FAR = 6; // so many times the usual spread
const QUIET = 300; // silence is only strange if so many votes were usual in these hours
const QUIET_SHARE = 0.1;
const ALIKE = 0.35; // days differ by so much of the usual number, also when the last two weeks did not: weekends, growth, a mention somewhere
const BUNCH = 25; // votes come in bunches, because one visitor gives several. Their chance spread is the root of BUNCH times the usual number
const BUSIEST = 3; // a busy day before makes more votes usual, but at most so many times more
const MANY_CHARTS = 8;

export interface Chart { good: number; error: string }
export interface Status {
  since: number | null;
  counted: number | null;
  charts: Record<string, Chart | null>;
  limits: Record<string, { today: number; yesterday: number } | null>;
  votes: { from: number; hours: number[] };
}
/** What the watchman found. status: a word if it could not be read */
export interface Seen { site: boolean; songs: boolean; status: Status | "tables" | "away" }
export type Rule = "site" | "songs" | "status" | "jobs" | "charts" | "limit" | "wave" | "silence";
export interface Fault { rule: Rule; text: string }

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const isCount = (x: unknown): x is number => Number.isSafeInteger(x) && (x as number) >= 0;
const isTime = (x: unknown): x is number | null => x === null || isCount(x);
const NAME = /^[a-z]{1,20}$/;
const CODE = /^[a-z]{0,10}(_[a-z0-9]{1,10})?$/;

/** The answer of /api/status, or null if it has another form. The report is public, so only numbers and short plain words get through. */
export function statusOf(x: unknown): Status | null {
  if (!isObject(x) || !isTime(x["since"]) || !isTime(x["counted"]) || !isObject(x["charts"]) || !isObject(x["limits"]) || !isObject(x["votes"])) return null;
  const { from, hours } = x["votes"];
  if (!isCount(from) || !Array.isArray(hours) || hours.length > 1000 || !hours.every(isCount)) return null;
  const charts: Status["charts"] = {}, limits: Status["limits"] = {};
  for (const [name, chart] of Object.entries(x["charts"])) {
    if (!NAME.test(name)) return null;
    if (chart === null) { charts[name] = null; continue; }
    if (!isObject(chart) || !isCount(chart["good"]) || typeof chart["error"] !== "string" || !CODE.test(chart["error"])) return null;
    charts[name] = { good: chart["good"], error: chart["error"] };
  }
  for (const [name, limit] of Object.entries(x["limits"])) {
    if (!NAME.test(name)) return null;
    if (limit === null) { limits[name] = null; continue; }
    if (!isObject(limit) || !isCount(limit["today"]) || !isCount(limit["yesterday"])) return null;
    limits[name] = { today: limit["today"], yesterday: limit["yesterday"] };
  }
  if (!Object.keys(charts).length) return null;
  return { since: x["since"], counted: x["counted"], charts, limits, votes: { from, hours } };
}

export const median = (numbers: number[]): number => {
  const row = [...numbers].sort((a, b) => a - b), half = row.length >> 1;
  return row.length === 0 ? 0 : row.length % 2 ? row[half]! : (row[half - 1]! + row[half]!) / 2;
};

const sumOf = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);

/** How busy the last 24 hours were against a usual day, 1 to 3: weekends and growth last longer than a day. */
export function busy(before: number[]): number {
  const days: number[] = [];
  for (let end = before.length; end >= 24; end -= 24) days.push(sumOf(before.slice(end - 24, end)));
  const normal = median(days);
  return normal ? Math.min(BUSIEST, Math.max(1, days[0]! / normal)) : 1;
}

/** What is usual at this hour of the day: the same hour and its two neighbours on the days before. */
export function usual(before: number[], place: number, level = 1): { middle: number; spread: number } {
  const same = before.filter((_, i) => { const apart = (((place - i) % 24) + 24) % 24; return apart <= 1 || apart === 23; }).map((n) => n * level);
  const middle = median(same);
  // 1.4826 makes the median distance comparable with a standard deviation. The others hold when all days were alike by chance.
  return { middle, spread: Math.max(1.4826 * median(same.map((n) => Math.abs(n - middle))), ALIKE * middle, Math.sqrt(BUNCH * middle), 10) };
}

const day = (time: number) => new Date(time).toISOString().slice(0, 16).replace("T", " ") + " UTC";
const ago = (time: number, now: number) => { const hours = Math.floor((now - time) / HOUR); return hours < 48 ? `${hours} hours` : `${Math.floor(hours / 24)} days`; };

function oddVotes({ from, hours }: Status["votes"]): Fault[] {
  const before = hours.slice(0, -LATEST), latest = hours.slice(-LATEST);
  if (before.length < LEAST_HISTORY) return [];
  const faults: Fault[] = [];
  const expected = latest.map((_, i) => usual(before, before.length + i));
  const level = busy(before);
  const high = latest.map((n, i) => { const { middle, spread } = usual(before, before.length + i, level); return n >= WAVE && n > middle + FAR * spread ? i : -1; }).filter((i) => i >= 0);
  if (high.length) {
    const most = high.reduce((a, b) => latest[b]! > latest[a]! ? b : a);
    faults.push({ rule: "wave", text: `Unusually many votes: about ${latest[most]} in the hour from ${day(from + (before.length + most) * HOUR)}. About ${Math.round(expected[most]!.middle)} are usual at that time of day. Somebody may have shared the site, or a program may be voting. Before you trust \`npm run report\`, look at the votes of these hours.` });
  }
  const sum = sumOf(latest), should = sumOf(expected.map(({ middle }) => middle));
  if (should >= QUIET && sum < QUIET_SHARE * should) {
    faults.push({ rule: "silence", text: `Almost no votes: about ${sum} in the last ${LATEST} counted hours, and about ${Math.round(should)} are usual. The site answers, so look if Like and Skip still work on a phone.` });
  }
  return faults;
}

const WHY: [form: RegExp, meaning: string][] = [
  [/^chart_(401|403)$/, "Apple refuses the list of songs"], [/^details_(401|403)$/, "Apple gives the list, but refuses the details of the songs"],
  [/_429$/, "Apple says that too many calls come from there"], [/_5\d\d$/, "Apple has a fault of its own"], [/_timeout$/, "Apple does not answer in time"],
  [/_failed$/, "Apple cannot be reached"], [/_form$/, "Apple's answer has a new form"], [/_short$/, "too few songs in Apple's answer"], [/^save$/, "our database did not take the songs"],
];
const why = (code: string) => code === "" ? "the job did not run" : `${WHY.find(([form]) => form.test(code))?.[1] ?? "unknown reason"} (\`${code}\`)`;

function oldCharts({ charts, since }: Status, now: number): Fault[] {
  // A chart that never came counts from the first job, so a new site gets its first day.
  const old = Object.entries(charts).filter(([, chart]) => now - Math.max(chart?.good ?? 0, since ?? now) > OLDEST_CHART);
  if (!old.length) return [];
  const all = Object.keys(charts).length;
  const lines = old.slice(0, MANY_CHARTS).map(([name, chart]) => `\`${name}\` ${chart?.good ? `is ${ago(chart.good, now)} old` : "never came"}: ${why(chart?.error ?? "")}`);
  if (old.length > lines.length) lines.push(`and ${old.length - lines.length} more`);
  return [{ rule: "charts", text: `${all === 1 ? "Apple's Top 100 is older than 26 hours" : `${old.length} of ${all} charts of Apple are older than 26 hours (\`top\` is the Top 100)`}. ${lines.join("; ")}. The site works without them. If Apple refuses, do not look for a way around it.` }];
}

/** Every rule that is broken, the worst first. */
export function faults({ site, songs, status }: Seen, now: number): Fault[] {
  if (!site) return [{ rule: "site", text: "The site does not answer. Look at Cloudflare, Workers & Pages, `listen`: was the last build red, is the account in order?" }];
  const found: Fault[] = [];
  if (!songs) found.push({ rule: "songs", text: "The site answers, but its list of songs does not arrive or is not whole. Without it there are no picks and no search. Build the last good version again." });
  if (status === "tables") found.push({ rule: "status", text: "The database does not have the tables of the watchman yet. Section 4 of `docs/OWNER.md` has the lines to paste." });
  if (typeof status === "string") return status === "tables" ? found : [...found, { rule: "status", text: "`/api/status` does not answer as it should, so the charts and limits cannot be seen. Votes are perhaps not saved either. Look at Cloudflare, `listen`, Logs." }];
  if (status.since !== null && now - Math.max(status.counted ?? 0, status.since) > OLDEST_COUNT) {
    found.push({ rule: "jobs", text: `The timed job has not finished since ${day(Math.max(status.counted ?? 0, status.since))}. Look at Cloudflare, \`listen\`, Settings, Trigger Events: \`23 * * * *\` has to be there.` });
  }
  found.push(...oldCharts(status, now));
  for (const [name, limit] of Object.entries(status.limits)) {
    if (!limit || Math.max(limit.today, limit.yesterday) <= FULLEST) continue;
    const [when, share] = limit.today > FULLEST ? ["today", limit.today] : ["yesterday", limit.yesterday];
    found.push({ rule: "limit", text: `The daily limit "${name}" was used to ${share} percent ${when}. At 100 percent the rest of the day is not saved. It begins anew at midnight UTC, 5:30 in India.` });
  }
  return [...found, ...oddVotes(status.votes)];
}

// The one report on GitHub

/** What the watchman writes into the report for itself. told: when it last raised or renewed the alarm. alarm: if one is on */
export interface Memory { told: number; alarm: boolean; rules: string[] }
export interface Report { number: number; open: boolean; body: string }
export type Step = "nothing" | "open" | "renew" | "reopen" | "close" | "forget";

export const TITLE = "Watchman: something needs a look";
const MARK = /<!-- watchman (\{[^\n]{1,500}\}) -->/;

export function memoryOf(body: string): Memory | null {
  try {
    const x: unknown = JSON.parse(MARK.exec(body)?.[1] ?? "");
    return isObject(x) && isCount(x["told"]) && typeof x["alarm"] === "boolean" && Array.isArray(x["rules"]) && x["rules"].every((rule) => typeof rule === "string") ? { told: x["told"], alarm: x["alarm"], rules: x["rules"] } : null;
  } catch {
    return null;
  }
}

/**
 * What to do with the report. At most one alarm in 24 hours, whether it is a new one, a renewed one or one that comes back.
 * Whoever closes the report by hand has peace until all was well once, or until something else breaks.
 */
export function step(report: Report | null, found: Fault[], now: number): Step {
  if (!report) return found.length ? "open" : "nothing";
  const memory = memoryOf(report.body) ?? { told: 0, alarm: report.open, rules: [] }; // somebody changed the text
  if (!found.length) return report.open ? "close" : memory.alarm ? "forget" : "nothing";
  if (now - memory.told < DAY) return "nothing";
  if (report.open) return "renew";
  if (memory.alarm && found.every(({ rule }) => memory.rules.includes(rule))) return "nothing";
  return "reopen";
}

/** The text of the report. An empty list means that all is well again. before: the text that stands there, whose history is kept */
export function bodyOf(found: Fault[], now: number, before = ""): string {
  const old = memoryOf(before);
  const memory: Memory = found.length ? { told: now, alarm: true, rules: found.map(({ rule }) => rule) } : { told: old?.told ?? 0, alarm: false, rules: [] };
  return [
    found.length ? `**Seen at ${day(now)}:**` : `**All is well again,** seen at ${day(now)}.`, "",
    ...found.map(({ text }) => `- ${text}`), ...(found.length ? [""] : []),
    "The watchman (`.github/workflows/watchman.yml`) looks every three hours at what everybody can see: the site and `/api/status`, times and counts, nothing about a visitor. This is its only report. It writes here at most once a day and closes the report when all is well. If you close it by hand, it stays closed until something else breaks.", "",
    `<!-- watchman ${JSON.stringify(memory)} -->`,
  ].join("\n");
}
