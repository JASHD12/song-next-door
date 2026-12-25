// The watchman's round: node tools/watch.ts. Asks the site, applies the rules of watchman.ts, and keeps the one report on GitHub.
// Without the word "--report" it only prints what it would do. .github/workflows/watchman.yml is the only place that says it.
// It needs no packages, so the round takes a few seconds. It only reads from the site and never writes there.
import { readFileSync } from "node:fs";
import path from "node:path";
import { setting } from "./ready.ts";
import { bodyOf, faults, type Report, type Seen, statusOf, step, TITLE } from "./watchman.ts";

/** Read as text, because that file also holds switches that only the build understands */
const ADDRESS = setting(readFileSync(path.join(import.meta.dirname, "../site/src/settings.ts"), "utf8"), "ADDRESS");
const LABEL = "watchman";
const PATIENCE = 20_000;
const FEWEST_SONGS = 10_000;
export type Get = (address: string, init?: RequestInit) => Promise<Response>;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Asks again, one and two minutes later, before it says that something is away: a short fault on the way is no news. */
async function patient<T>(ask: () => Promise<T | null>, rest: (ms: number) => Promise<void>): Promise<T | null> {
  for (let i = 1; ; i++) {
    const answer = await ask().catch(() => null);
    if (answer !== null || i === 3) return answer;
    await rest(i * 60_000);
  }
}

export async function look(get: Get = fetch, rest = wait, address = ADDRESS): Promise<Seen> {
  const ask = (path: string) => get(address + path, { signal: AbortSignal.timeout(PATIENCE), headers: { "user-agent": "song-next-door-watchman/1.0" } });
  const json = async (path: string): Promise<unknown> => { const reply = await ask(path); return reply.ok ? reply.json() : null; };
  const site = await patient(async () => { const reply = await ask("/"); return reply.ok && (await reply.text()).includes("Song Next Door") ? true : null; }, rest);
  if (!site) return { site: false, songs: false, status: "away" };
  const songs = await patient(async () => {
    const { version } = await json("/data/version.json") as { version?: unknown };
    if (typeof version !== "string" || !/^[0-9a-f]{10}$/.test(version)) return null;
    const file = await json(`/data/${version}/songs.json`) as { songs?: unknown };
    return Array.isArray(file.songs) && file.songs.length >= FEWEST_SONGS ? true : null;
  }, rest);
  const status = await patient(async () => {
    const reply = await ask("/api/status");
    const body: unknown = await reply.json();
    if (reply.status === 503 && (body as { error?: unknown } | null)?.error === "tables") return "tables" as const;
    return reply.ok ? statusOf(body) : null;
  }, rest);
  return { site: true, songs: songs === true, status: status ?? "away" };
}

/** GitHub's own interface, for the issues of this repo only */
export function github(repo: string, token: string, get: Get = fetch) {
  const call = async (method: string, path: string, body?: object): Promise<unknown> => {
    const reply = await get(`https://api.github.com/repos/${repo}/issues${path}`, {
      method, signal: AbortSignal.timeout(PATIENCE),
      headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "x-github-api-version": "2022-11-28", "user-agent": "song-next-door-watchman/1.0" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!reply.ok) throw new Error(`GitHub answered ${reply.status} to ${method} issues${path.split("?")[0]}`);
    return reply.json();
  };
  return {
    /** The watchman's own report, open or closed. Only issues that the workflow itself opened count: anybody may write one with the same words. */
    async find(): Promise<Report | null> {
      const list = await call("GET", `?labels=${LABEL}&state=all&sort=created&direction=asc&per_page=100`) as { number: number; state: string; body: string | null; user: { login: string } | null; pull_request?: unknown }[];
      const own = list.find((issue) => issue.user?.login === "github-actions[bot]" && !issue.pull_request);
      return own ? { number: own.number, open: own.state === "open", body: own.body ?? "" } : null;
    },
    open: (body: string) => call("POST", "", { title: TITLE, body, labels: [LABEL] }), // GitHub makes the label if there is none
    change: (number: number, fields: object) => call("PATCH", `/${number}`, fields),
    /** A new text alone sends no mail. A comment does. */
    say: (number: number, body: string) => call("POST", `/${number}/comments`, { body }),
  };
}

/** Looks and brings the report up to date. Gives back what it did. */
export async function round(hub: ReturnType<typeof github> | null, seen: Seen, now: number, print: (line: string) => void): Promise<string> {
  const found = faults(seen, now);
  for (const { rule, text } of found) print(`${rule}: ${text}`);
  if (!found.length) print("All is well.");
  if (!hub) return "looked";
  const report = await hub.find();
  const next = step(report, found, now);
  const body = bodyOf(found, now, report?.body);
  if (next === "open") await hub.open(body);
  if (report && next === "renew") {
    await hub.change(report.number, { body });
    await hub.say(report.number, "Still not well. The text above is new.");
  }
  if (report && next === "reopen") {
    await hub.change(report.number, { body, state: "open" });
    await hub.say(report.number, "Something needs a look again. The text above is new.");
  }
  if (report && next === "close") await hub.change(report.number, { body, state: "closed", state_reason: "completed" });
  if (report && next === "forget") await hub.change(report.number, { body });
  print(`Report: ${next}.`);
  return next;
}

if (import.meta.main) {
  const { GITHUB_REPOSITORY, GITHUB_TOKEN } = process.env;
  const report = process.argv.includes("--report");
  if (report && (!GITHUB_REPOSITORY || !GITHUB_TOKEN)) throw new Error("--report works only on GitHub's machines");
  await round(report ? github(GITHUB_REPOSITORY!, GITHUB_TOKEN!) : null, await look(), Date.now(), console.log);
}
