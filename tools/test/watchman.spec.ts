import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { type Get, github, look, round } from "../watch.ts";
import { bodyOf, faults, HOUR, median, memoryOf, type Report, type Seen, statusOf, step } from "../watchman.ts";
import { chance, normalHours, START, statusAt, watch, type World } from "./weeks.ts";

const DAY = 24 * HOUR;
const NOW = START + 20 * DAY + 14 * HOUR; // 19:30 in India
const quiet = new Array<number>(20 * 24 + 14).fill(0);
const fine = statusAt(quiet, NOW);
const seen = (more: object = {}): Seen => ({ site: true, songs: true, status: { ...fine, ...more } });
const rules = (what: Seen, now = NOW) => faults(what, now).map(({ rule }) => rule);

describe("the rules", () => {
  it("say nothing about a site that works and has no visitors yet", () => {
    expect(faults(seen(), NOW)).toEqual([]);
  });

  it("name only the site when it is away, because all else follows from that", () => {
    expect(rules({ site: false, songs: false, status: "away" })).toEqual(["site"]);
  });

  it("name the list of songs, the status and the missing tables", () => {
    expect(rules({ ...seen(), songs: false })).toEqual(["songs"]);
    expect(rules({ site: true, songs: false, status: "away" })).toEqual(["songs", "status"]);
    expect(faults({ site: true, songs: true, status: "tables" }, NOW)[0]?.text).toContain("docs/OWNER.md");
  });

  it("a chart may be 26 hours old, not older, and the reason is in plain words", () => {
    const chart = (age: number, error = "") => seen({ charts: { ...fine.charts, hi: { good: NOW - age, error } } });
    expect(rules(chart(26 * HOUR, "chart_403"))).toEqual([]);
    const [fault] = faults(chart(26 * HOUR + 1, "chart_403"), NOW);
    expect(fault?.rule).toBe("charts");
    expect(fault?.text).toContain("1 of 15 charts");
    expect(fault?.text).toContain("`hi` is 26 hours old: Apple refuses the list of songs (`chart_403`)");
    expect(faults(chart(30 * HOUR), NOW)[0]?.text).toContain("the job did not run");
  });

  it("knows the status of today, which has only the Top 100", () => {
    const top = (good: number, error = "") => seen({ charts: { top: { good, error } } });
    expect(rules(top(NOW - 20 * HOUR))).toEqual([]);
    expect(faults(top(NOW - 27 * HOUR, "details_403"), NOW)[0]?.text).toMatch(/^Apple's Top 100 is older than 26 hours\. `top` is 27 hours old: Apple gives the list, but refuses the details/);
  });

  it("a chart that never came counts from the first job, so a new site has its first day", () => {
    const none = Object.fromEntries(Object.keys(fine.charts).map((name) => [name, null]));
    expect(rules(seen({ charts: none, since: NOW - 26 * HOUR }))).toEqual([]);
    expect(rules(seen({ charts: none, since: null, counted: null }))).toEqual([]);
    const [fault] = faults(seen({ charts: none, since: NOW - 27 * HOUR }), NOW);
    expect(fault?.text).toMatch(/^15 of 15 .*`top` never came.*and 7 more/);
  });

  it("notice when the timed job stands still", () => {
    expect(rules(seen({ counted: NOW - 4 * HOUR }))).toEqual([]);
    expect(rules(seen({ counted: NOW - 5 * HOUR }))).toEqual(["jobs"]);
    expect(rules(seen({ counted: null, since: NOW - 5 * HOUR }))).toEqual(["jobs"]);
  });

  it("over 80 percent of any daily limit, today or yesterday, also one that comes later", () => {
    const limits = (today: number, yesterday: number) => seen({ limits: { database: { today, yesterday }, assistant: null } });
    expect(rules(limits(80, 80))).toEqual([]);
    expect(faults(limits(81, 95), NOW)[0]?.text).toContain('"database" was used to 81 percent today');
    expect(faults(limits(3, 95), NOW)[0]?.text).toContain("95 percent yesterday");
    expect(rules(seen({ limits: { database: { today: 1, yesterday: 1 }, assistant: { today: 90, yesterday: 0 } } }))).toEqual(["limit"]);
  });
});

describe("votes", () => {
  /** 20 days with 100 votes in the hour of now and its neighbours, 10 at night */
  const steady = Array.from({ length: 20 * 24 + 13 }, (_, i) => (i % 24 >= 2 && i % 24 <= 18 ? 100 : 10));
  const with_ = (hours: number[], now = NOW): Seen => ({ site: true, songs: true, status: statusAt(hours, now) });
  const changed = (back: number, votes: number) => with_(steady.map((n, i) => (i === steady.length - back ? votes : n)));

  it("a wave is far above the usual, and is seen for six hours", () => {
    expect(rules(with_(steady))).toEqual([]);
    expect(rules(changed(1, 390))).toEqual([]);
    const [fault] = faults(changed(1, 1000), NOW);
    expect(fault?.rule).toBe("wave");
    expect(fault?.text).toContain("about 1000 in the hour from 2027-01-24 12:00 UTC. About 100 are usual");
    expect(rules(changed(6, 1000))).toEqual(["wave"]);
    expect(rules(changed(7, 1000))).toEqual([]);
  });

  it("at night a smaller number is a wave, but one eager visitor is none", () => {
    const night = START + 20 * DAY + 23 * HOUR + 40 * 60_000; // hour 22 is the newest counted one
    const hours = (votes: number) => Array.from({ length: 20 * 24 + 23 }, (_, i) => (i === 20 * 24 + 22 ? votes : i % 24 >= 20 ? 10 : 100));
    expect(rules(with_(hours(320), night), night)).toEqual(["wave"]);
    expect(rules(with_(hours(290), night), night)).toEqual([]);
  });

  it("silence is strange in the evening, not at night, and not on a site with few votes", () => {
    const silent = steady.map((n, i) => (i >= steady.length - 6 ? 0 : n));
    expect(rules(with_(silent))).toEqual(["silence"]);
    expect(rules(with_(silent.map((n) => n / 10)))).toEqual([]);
    const morning = Array.from({ length: 20 * 24 + 1 }, (_, i) => (i % 24 >= 2 && i % 24 <= 18 ? 100 : 0));
    const early = START + 20 * DAY + 1.4 * HOUR;
    expect(rules(with_(morning, early), early)).toEqual([]);
  });

  it("nobody knows what is usual in the first week", () => {
    const early = (days: number) => { const now = START + (days * 24 + 6.5) * HOUR; return rules(with_([...steady.slice(0, days * 24 + 5), 1000], now), now); };
    expect(early(6)).toEqual([]);
    expect(early(8)).toEqual(["wave"]);
  });

  it("the median of nothing, one, two and three", () => {
    expect([[], [4], [4, 2], [9, 1, 5]].map(median)).toEqual([0, 4, 3, 5]);
  });
});

describe("made-up weeks", () => {
  const alarms = (world: World, runs: number, seed: number) => {
    let n = 0;
    for (let i = 0; i < runs; i++) {
      const random = chance(seed + i);
      n += watch(normalHours(world, 6, random), random).filter(({ did }) => ["open", "renew", "reopen"].includes(did)).length;
    }
    return n / (runs * 5); // the first of the six weeks is not judged
  };
  // MEASURE=1 npx vitest run tools/test/watchman.spec.ts --reporter=default prints the table of docs/NOTES.md
  const many = process.env["MEASURE"] ? 200 : 8;
  it.each<[number, number, number]>([[50, 0, 0.1], [50, 0.3, 0.1], [300, 0, 0.1], [300, 0.3, 0.15], [1000, 0, 0.15], [1000, 0.1, 0.2], [1000, 0.3, 0.3], [5000, 0, 0.2], [5000, 0.1, 0.2]])(
    "%i votes a day, growing by %f a week: false alarms are rare", (day, growth, most) => {
      const rate = alarms({ day, growth }, many, 9000);
      if (many > 8) console.log(`${day} votes a day, growth ${growth}: ${rate.toFixed(3)} false alarms a week`);
      expect(rate).toBeLessThanOrEqual(most);
    }, 120_000);

  it("a chart that never comes back for 12 days gives one report, at most one word a day, and nothing else", () => {
    const did = watch(new Array<number>(21 * 24).fill(0), chance(3), START + 9 * DAY);
    expect(did[0]?.did).toBe("open");
    expect(new Set(did.slice(1).map((x) => x.did))).toEqual(new Set(["renew"]));
    expect(did.length).toBeGreaterThan(5);
    did.slice(1).forEach((x, i) => expect(x.time - did[i]!.time).toBeGreaterThanOrEqual(DAY));
    expect(did[0]!.time - (START + 9 * DAY)).toBeLessThan(30 * HOUR);
  });
});

describe("the one report", () => {
  const bad = faults(seen({ counted: NOW - 9 * HOUR }), NOW);
  const other = faults({ ...seen(), songs: false }, NOW);
  const report = (open: boolean, body: string): Report => ({ number: 7, open, body });
  const told = (ago: number) => bodyOf(bad, NOW - ago);

  it("remembers in its own text", () => {
    expect(memoryOf(told(0))).toEqual({ told: NOW, alarm: true, rules: ["jobs"] });
    expect(memoryOf(bodyOf([], NOW, told(DAY)))).toEqual({ told: NOW - DAY, alarm: false, rules: [] });
    for (const text of ["", "<!-- watchman {} -->", "<!-- watchman {broken -->", '<!-- watchman {"told":-1,"alarm":true,"rules":[]} -->']) expect(memoryOf(text)).toBeNull();
  });

  it("is opened, renewed after a day, closed when all is well, and comes back at most once a day", () => {
    expect(step(null, [], NOW)).toBe("nothing");
    expect(step(null, bad, NOW)).toBe("open");
    expect(step(report(true, told(DAY - 1)), other, NOW)).toBe("nothing");
    expect(step(report(true, told(DAY)), bad, NOW)).toBe("renew");
    expect(step(report(true, told(HOUR)), [], NOW)).toBe("close");
    const closed = (ago: number) => report(false, bodyOf([], NOW, told(ago)));
    expect([step(closed(HOUR), [], NOW), step(closed(HOUR), bad, NOW), step(closed(DAY), bad, NOW)]).toEqual(["nothing", "nothing", "reopen"]);
  });

  it("closed by hand it stays closed, until all was well once or something else breaks", () => {
    const byHand = report(false, told(3 * DAY));
    expect([step(byHand, bad, NOW), step(byHand, other, NOW), step(byHand, [], NOW)]).toEqual(["nothing", "reopen", "forget"]);
  });

  it("a report whose text somebody changed is written anew", () => {
    expect([step(report(true, "x"), bad, NOW), step(report(true, "x"), [], NOW), step(report(false, "x"), [], NOW)]).toEqual(["renew", "close", "nothing"]);
  });
});

describe("the answer of /api/status is outside text", () => {
  const raw = (): Record<string, unknown> => JSON.parse(JSON.stringify(fine)) as Record<string, unknown>;
  it("takes the right form", () => {
    expect(statusOf(raw())).toEqual(fine);
  });
  it.each<[string, unknown]>([
    ["nothing", null], ["a list", []], ["a word", "x"], ["no charts", { ...fine, charts: {} }], ["words in a code", { ...fine, charts: { hi: { good: 1, error: "@somebody [click](https://x.test)" } } }],
    ["a name with code", { ...fine, charts: { "<b>": null } }], ["a limit in words", { ...fine, limits: { database: { today: "9", yesterday: 1 } } }],
    ["votes below 0", { ...fine, votes: { from: 0, hours: [-1] } }], ["endless votes", { ...fine, votes: { from: 0, hours: new Array(1001).fill(0) } }], ["a time in words", { ...fine, counted: "now" }],
  ])("refuses %s", (_, x) => { expect(statusOf(x)).toBeNull(); });
});

describe("the round", () => {
  const rest = () => Promise.resolve();
  const pages = (more: Record<string, () => Response> = {}) => {
    const asked: string[] = [];
    const all: Record<string, () => Response> = {
      "/": () => new Response("<h1>Song Next Door</h1>"), "/data/version.json": () => Response.json({ version: "0123456789" }),
      "/data/0123456789/songs.json": () => Response.json({ songs: new Array(12_000).fill(0) }), "/api/status": () => Response.json(fine), ...more,
    };
    const get: Get = async (address, init) => { asked.push(`${init?.method ?? "GET"} ${new URL(address).pathname}`); return all[new URL(address).pathname]?.() ?? new Response("no", { status: 404 }); };
    return { get, asked };
  };

  it("asks four addresses and only reads", async () => {
    const { get, asked } = pages();
    expect(await look(get, rest, "https://x.test")).toEqual({ site: true, songs: true, status: fine });
    expect(asked).toEqual(["GET /", "GET /data/version.json", "GET /data/0123456789/songs.json", "GET /api/status"]);
  });

  it("asks three times before it says that something is away", async () => {
    let n = 0;
    const waited: number[] = [];
    const twice = pages({ "/": () => { if (++n < 3) throw new Error("away"); return new Response("Song Next Door"); } });
    expect((await look(twice.get, async (ms) => { waited.push(ms); }, "https://x.test")).site).toBe(true);
    expect(waited).toEqual([60_000, 120_000]);
    const down = pages({ "/": () => new Response("no", { status: 500 }) });
    expect(await look(down.get, rest, "https://x.test")).toEqual({ site: false, songs: false, status: "away" });
    expect(down.asked).toEqual(["GET /", "GET /", "GET /"]);
  });

  it.each<[string, Record<string, () => Response>, Partial<Seen>]>([
    ["a short list of songs", { "/data/0123456789/songs.json": () => Response.json({ songs: [1] }) }, { songs: false }],
    ["a strange version", { "/data/version.json": () => Response.json({ version: "../x" }) }, { songs: false }],
    ["an old server without a status", { "/api/status": () => Response.json({ error: "not_found" }, { status: 404 }) }, { status: "away" }],
    ["a database without the tables", { "/api/status": () => Response.json({ error: "tables" }, { status: 503 }) }, { status: "tables" }],
    ["a status in another form", { "/api/status": () => new Response("<html>") }, { status: "away" }],
  ])("sees %s", async (_, more, want) => {
    expect(await look(pages(more).get, rest, "https://x.test")).toMatchObject(want);
  });

  it("keeps one issue on GitHub through trouble, more trouble and quiet, and leaves the issues of others alone", async () => {
    interface Issue { number: number; state: string; title?: string; body: string; user: { login: string }; labels: string[] }
    const issues: Issue[] = [{ number: 1, state: "open", body: told(), user: { login: "somebody" }, labels: ["watchman"] }];
    const calls: string[] = [];
    function told() { return bodyOf([{ rule: "site", text: "a copy" }], NOW - 9 * DAY); }
    const get: Get = async (address, init) => {
      const { pathname, searchParams } = new URL(address);
      const path = pathname.replace("/repos/a/b/issues", "");
      const body = init?.body ? JSON.parse(String(init.body)) as Partial<Issue> : {};
      if (init?.method === "GET") return Response.json(issues.filter((issue) => issue.labels.includes(searchParams.get("labels")!)));
      calls.push(`${init?.method} ${path}`);
      if (path === "") issues.push({ number: 2, state: "open", user: { login: "github-actions[bot]" }, ...body } as Issue);
      else if (init?.method === "PATCH") Object.assign(issues.find(({ number }) => `/${number}` === path)!, body);
      return Response.json({});
    };
    const hub = github("a/b", "t", get);
    const go = (what: Seen, now: number) => round(hub, what, now, () => {});
    const bad: Seen = { ...seen(), songs: false }, away: Seen = { site: false, songs: false, status: "away" };
    expect([await go(bad, NOW), await go(bad, NOW + 3 * HOUR), await go(away, NOW + DAY)]).toEqual(["open", "nothing", "renew"]);
    expect(issues[1]).toMatchObject({ state: "open", body: expect.stringContaining("does not answer") });
    const well: Seen = { site: true, songs: true, status: statusAt(new Array<number>(40 * 24).fill(0), NOW + DAY + HOUR) };
    expect(await go(well, NOW + DAY + HOUR)).toBe("close");
    expect(issues[1]).toMatchObject({ state: "closed", body: expect.stringContaining("All is well again") });
    expect([await go(bad, NOW + DAY + 4 * HOUR), await go(away, NOW + 2 * DAY + HOUR)]).toEqual(["nothing", "reopen"]);
    expect(calls).toEqual(["POST ", "PATCH /2", "POST /2/comments", "PATCH /2", "PATCH /2", "POST /2/comments"]);
    expect(issues.length).toBe(2);
    expect(issues[0]?.state).toBe("open");
    expect(await round(null, bad, NOW, () => {})).toBe("looked"); // without GitHub it only prints
  });

  it("fails aloud when GitHub refuses, and does not print the token", async () => {
    const hub = github("a/b", "secret-token", async () => new Response("no", { status: 403 }));
    await expect(round(hub, seen(), NOW, () => {})).rejects.toThrow(/^GitHub answered 403 to GET issues$/);
  });

  it("runs only on main, and may write nothing but issues", () => {
    const file = readFileSync(path.join(import.meta.dirname, "../../.github/workflows/watchman.yml"), "utf8");
    expect(file).toContain("if: github.ref == 'refs/heads/main'");
    expect(file).toMatch(/permissions:\n {2}contents: read\n {2}issues: write\n\n/);
    expect(file).not.toMatch(/\n {2}(push|pull_request)/);
  });
});
