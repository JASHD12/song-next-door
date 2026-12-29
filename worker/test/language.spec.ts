import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHARTS } from "../../site/src/charts.ts";
import { GENRES, hourly, languageSongs } from "../src/chart.ts";
import { broken, call, env, freshTables, rows } from "./tools.ts";

const DAY = 86_400_000;
const TODAY = Math.floor(Date.now() / DAY) * DAY; // midnight UTC
const at = (hour: number, days = 0) => TODAY - DAY + hour * 3_600_000 + 23 * 60_000 + days * DAY;
const KANNADA = 4; // its hour
beforeEach(freshTables);

const ids = (n: number, from = 1000) => Array.from({ length: n }, (_, i) => from + i);
const list = (numbers: number[]) => ({ feed: { entry: numbers.map((id) => ({ id: { label: "x", attributes: { "im:id": String(id) } } })) } });
const facts = (numbers: number[]) => ({ results: numbers.map((id) => ({
  kind: "song", trackId: id, trackName: `Song ${id}`, artistName: "A & B", collectionName: "Film", releaseDate: "2026-07-17T12:00:00Z", primaryGenreName: "Kannada", trackExplicitness: id === 1001 ? "explicit" : "notExplicit",
})) });

/** A pretend Apple. A number is answered as that status. */
function apple(chart: unknown, details: unknown) {
  const calls: string[] = [];
  const get = async (address: string, init: RequestInit) => {
    calls.push(address);
    if (!new Headers(init.headers).get("user-agent")) return new Response("Bad Request", { status: 400 });
    const answer = address.includes("/lookup?") ? details : chart;
    return typeof answer === "number" ? new Response("no", { status: answer }) : Response.json(answer);
  };
  return { get, calls };
}
async function run(now: number, chart: unknown, details: unknown) {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  const { get, calls } = apple(chart, details);
  try {
    await hourly(env, now, get);
    return { calls, said: error.mock.calls.map((c) => c.join(" ")) };
  } finally { error.mockRestore(); log.mockRestore(); }
}
const good = (now: number, numbers: number[]) => run(now, list(numbers), facts(numbers));
const saved = () => rows<{ chart: string; id: number; place: number; first_seen: number; last_seen: number }>("SELECT chart, id, place, first_seen, last_seen FROM chart_songs ORDER BY chart, place, id");
const asked = async (query: string) => (await (await call(`/api/new?${query}`)).json<{ songs: { id: number }[] }>()).songs.map((song) => song.id);

describe("the job of each hour", () => {
  it("reads one language an hour, each with two calls, and the Top 100 at its old time", async () => {
    const read: string[] = [];
    for (let hour = 0; hour < 24; hour++) {
      const { calls } = await good(at(hour), ids(60));
      if (calls.length) expect(calls.length).toBe(hour === 21 ? 1 : 2); // the pretend Top 100 has the wrong form
      read.push(calls[0] ?? "");
    }
    expect(read.slice(0, 14)).toEqual(GENRES.map(([, genre]) => `https://itunes.apple.com/in/rss/topsongs/limit=60/genre=${genre}/json`));
    expect(read[21]).toContain("rss.marketingtools.apple.com");
    expect(read.filter(Boolean).length).toBe(15);
    expect(new Set((await saved()).map((s) => s.chart))).toEqual(new Set(CHARTS));
  });

  it("the page asks for the same languages that the server reads", () => {
    expect(GENRES.map(([code]) => code)).toEqual([...CHARTS]);
  });

  it("the next day a song keeps its first day and gets its new place", async () => {
    await good(at(KANNADA, -1), ids(30));
    await good(at(KANNADA), ids(30, 1010).reverse());
    const all = await saved();
    expect(all.length).toBe(40);
    expect(all.find((s) => s.id === 1010)).toEqual({ chart: "kn", id: 1010, place: 30, first_seen: at(KANNADA, -1), last_seen: at(KANNADA) });
  });

  it.each<[string, unknown, unknown]>([
    ["the chart is refused", 403, facts(ids(60))],
    ["the chart is empty", { feed: {} }, facts(ids(60))],
    ["the chart has one song only", { feed: { entry: list(ids(1)).feed.entry[0] } }, facts(ids(60))],
    ["the chart has another form", list([]).feed, facts(ids(60))],
    ["entries have another form", { feed: { entry: [null, { id: 5 }, "x"] } }, facts(ids(60))],
    ["the chart is short", list(ids(19)), facts(ids(19))],
    ["the details are refused", list(ids(60)), 403],
    ["too few details are usable", list(ids(60)), facts(ids(19))],
  ])("keeps yesterday's songs and says why when %s", async (_, chart, details) => {
    await good(at(KANNADA, -1), ids(25));
    const before = await saved();
    const { said } = await run(at(KANNADA), chart, details);
    expect(said.length).toBe(1);
    expect(said[0]).toContain("chart kn: kept yesterday's list");
    expect(await saved()).toEqual(before);
  });

  it("the daily job deletes songs that were last seen more than 60 days ago, and old reports of wrong videos", async () => {
    await good(at(KANNADA, -61), ids(20));
    await good(at(KANNADA, -59), ids(20, 2000));
    await env.DB.prepare("INSERT INTO wrong_videos (sid, song_id, video, at) VALUES ('old', 1, 'v', ?1), ('young', 1, 'v', ?2)").bind(at(21, -31), at(21, -29)).run();
    await run(at(KANNADA), 500, 500); // only the daily job cleans
    expect((await rows("SELECT sid FROM wrong_videos")).length).toBe(2);
    await run(at(21), 500, 500);
    expect(await rows("SELECT sid FROM wrong_videos")).toEqual([{ sid: "young" }]);
    expect((await saved()).map((s) => s.id)).toEqual(ids(20, 2000));
  });
});

describe("GET /api/new?chart=", () => {
  it("gives the songs of this language as Apple writes them, newest chart first, 60 at most", async () => {
    await good(at(KANNADA, -1), ids(40, 3000));
    await good(at(KANNADA), ids(40));
    await good(at(KANNADA + 1), ids(30, 5000)); // Marathi
    const reply = await call("/api/new?chart=kn");
    expect([reply.status, reply.headers.get("cache-control")]).toEqual([200, "public, max-age=3600"]);
    const { songs } = await reply.json<{ songs: object[] }>();
    expect(songs[1]).toEqual({ id: 1001, title: "Song 1001", credit: "A & B", album: "Film", year: 2026, genre: "Kannada", explicit: true });
    expect(await asked("chart=kn")).toEqual([...ids(40), ...ids(20, 3000)]);
    expect(await asked("chart=mr")).toEqual(ids(30, 5000));
  });

  it("puts the song of a shared link first, also when it has left the chart, but not one of another language", async () => {
    await good(at(KANNADA, -1), ids(60, 3000));
    await good(at(KANNADA), ids(60));
    await good(at(KANNADA + 1), ids(30, 5000));
    expect(await asked("chart=kn")).not.toContain(3050);
    expect((await asked("chart=kn&song=3050")).slice(0, 2)).toEqual([3050, 1000]);
    for (const song of ["5000", "x", "", "1e99", "-1"]) expect(await asked(`chart=kn&song=${song}`), song).toEqual(ids(60));
  });

  it("reads the database once an hour for each language, also for numbers that somebody made up, and anew after a job", async () => {
    await good(at(KANNADA), ids(60));
    await good(at(KANNADA + 1), ids(30, 5000));
    const given = async (chart: string, song: number, now: number) => (await (await languageSongs(env, chart, song, now)).json<{ songs: { id: number }[] }>()).songs.map(({ id }) => id);
    const now = Date.now();
    expect([await given("kn", 0, now), await given("mr", 0, now)]).toEqual([ids(60), ids(30, 5000)]);
    const read = vi.spyOn(env.DB, "prepare");
    for (let i = 0; i < 50; i++) expect((await given("kn", 7000 + i, now + i))[0]).toBe(1000);
    expect((await given("kn", 1050, now))[0]).toBe(1050);
    expect((await given("kn", 0, now))[0]).toBe(1000); // the link of one visitor changes nothing for the next
    expect(read).not.toHaveBeenCalled();
    await given("kn", 0, now + 3_600_000);
    expect(read).toHaveBeenCalledTimes(1);
    read.mockRestore();
    await good(at(KANNADA), [9000, ...ids(59)]);
    expect((await given("kn", 0, now + 3_600_000))[0]).toBe(9000);
  });

  it("the Top 100 stays apart", async () => {
    await good(at(KANNADA), ids(60));
    expect(await (await call("/api/new")).json()).toEqual({ songs: [] });
  });

  it("knows no other language, takes no other method, and says later when the database fails", async () => {
    for (const chart of ["", "xx", "ur", "KN", "kn'--"]) {
      const reply = await call(`/api/new?chart=${encodeURIComponent(chart)}`);
      expect([reply.status, await reply.json()], chart).toEqual([400, { error: "chart" }]);
    }
    expect((await call("/api/new?chart=kn", { method: "POST", body: "x" })).status).toBe(405);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const reply = await call("/api/new?chart=kn", {}, broken);
    error.mockRestore();
    expect([reply.status, reply.headers.get("cache-control")]).toEqual([503, "no-store"]);
  });
});
