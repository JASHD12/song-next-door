import { beforeEach, describe, expect, it, vi } from "vitest";
import { daily, hourly, newSongs } from "../src/chart.ts";
import { broken, call, env, freshTables, rows } from "./tools.ts";

const DAY = 86_400_000;
const NOW = Date.now();
beforeEach(freshTables);

const track = (id: number, more: object = {}) => ({
  wrapperType: "track", kind: "song", trackId: id, trackName: `Song ${id}`, artistName: "A, B & C", collectionName: "Film (Original Motion Picture Soundtrack)",
  releaseDate: "2026-07-17T12:00:00Z", primaryGenreName: "Bollywood", trackExplicitness: "notExplicit", ...more,
});
const ids = (n: number, from = 1000) => Array.from({ length: n }, (_, i) => from + i);
const list = (numbers: number[]) => ({ feed: { results: numbers.map((id) => ({ id: String(id), name: "x" })) } });

/** A pretend Apple. A number is answered as that status, an Error as a failed call. */
function apple(chart: unknown, details: unknown) {
  const calls: string[] = [];
  const get = async (address: string, init: RequestInit) => {
    calls.push(address);
    if (!new Headers(init.headers).get("user-agent")) return new Response("Bad Request", { status: 400 }); // the real one does that
    const answer = address.startsWith("https://rss.marketingtools.apple.com/") ? chart : details;
    if (answer instanceof Error) throw answer;
    if (typeof answer === "number") return new Response("no", { status: answer });
    return typeof answer === "string" ? new Response(answer) : Response.json(answer);
  };
  return { get, calls };
}
const quiet = async (run: () => Promise<unknown>) => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try { await run(); return error.mock.calls.map((c) => c.join(" ")); } finally { error.mockRestore(); log.mockRestore(); }
};
const saved = () => rows<{ id: number; place: number; first_seen: number; last_seen: number }>("SELECT id, place, first_seen, last_seen FROM new_songs ORDER BY place, id");

describe("the daily job", () => {
  it("saves the chart with two calls, every field as Apple writes it", async () => {
    const numbers = ids(100);
    const { get, calls } = apple(list(numbers), { results: [...numbers].reverse().map((id) => track(id, id === 1001 ? { trackExplicitness: "explicit", collectionName: undefined, releaseDate: undefined } : {})) });
    expect(await quiet(() => daily(env, NOW, get))).toEqual([]);
    expect(calls.length).toBe(2);
    expect(calls[1]).toContain("country=IN");
    expect((await saved()).map((s) => [s.id, s.place])).toEqual(numbers.map((id, i) => [id, i + 1]));
    const reply = await call("/api/new");
    expect([reply.status, reply.headers.get("cache-control")]).toEqual([200, "public, max-age=3600"]);
    const { songs } = await reply.json<{ songs: object[] }>();
    expect(songs.slice(0, 2)).toEqual([
      { id: 1000, title: "Song 1000", credit: "A, B & C", album: "Film (Original Motion Picture Soundtrack)", year: 2026, genre: "Bollywood", explicit: false },
      { id: 1001, title: "Song 1001", credit: "A, B & C", album: "", year: 0, genre: "Bollywood", explicit: true },
    ]);
  });

  it("the next day a song keeps its first day and gets its new place", async () => {
    await quiet(() => daily(env, NOW - DAY, apple(list(ids(60)), { results: ids(60).map((id) => track(id)) }).get));
    const today = ids(60, 1010).reverse();
    await quiet(() => daily(env, NOW, apple(list(today), { results: today.map((id) => track(id)) }).get));
    const all = await saved();
    expect(all.length).toBe(70);
    expect(all.find((s) => s.id === 1010)).toEqual({ id: 1010, place: 60, first_seen: NOW - DAY, last_seen: NOW });
    expect(all.find((s) => s.id === 1000)).toEqual({ id: 1000, place: 1, first_seen: NOW - DAY, last_seen: NOW - DAY });
    const { songs } = await (await call("/api/new")).json<{ songs: { id: number }[] }>();
    expect([songs[0]?.id, songs[60]?.id]).toEqual([1069, 1000]); // today's chart first, then yesterday's
  });

  it("leaves out what is no song and cuts long texts", async () => {
    const numbers = ids(60);
    const odd = [track(1000, { kind: "music-video" }), track(1001, { trackName: "" }), track(1002, { artistName: 5 }), track(5), track(1003, { trackName: "<b>".repeat(500) }), null];
    await quiet(() => daily(env, NOW, apple(list(numbers), { results: [...odd, ...numbers.slice(4).map((id) => track(id))] }).get));
    expect((await saved()).map((s) => s.id)).toEqual(numbers.slice(3));
    expect(await rows("SELECT length(title) AS n FROM new_songs WHERE id = 1003")).toEqual([{ n: 300 }]);
  });

  const fine = { results: ids(100).map((id) => track(id)) };
  it.each<[string, unknown, unknown]>([
    ["the chart does not answer", new Error("timed out"), fine],
    ["the chart answers with an error", 503, fine],
    ["the chart is no JSON", "<html>", fine],
    ["the chart has another form", { songs: [] }, fine],
    ["the chart is null", null, fine],
    ["the chart is short", list(ids(49)), fine],
    ["the details are refused", list(ids(100)), 403],
    ["the details are no JSON", list(ids(100)), "oops"],
    ["the details have another form", list(ids(100)), { resultCount: 0 }],
    ["too few details are usable", list(ids(100)), { results: ids(49).map((id) => track(id)) }],
  ])("keeps yesterday's list and says why when %s", async (_, chart, details) => {
    await quiet(() => daily(env, NOW - DAY, apple(list(ids(55)), { results: ids(55).map((id) => track(id)) }).get));
    const before = await saved();
    const said = await quiet(() => daily(env, NOW, apple(chart, details).get));
    expect(said.length).toBe(1);
    expect(said[0]).toContain("kept yesterday's list");
    expect(await saved()).toEqual(before);
  });

  // As Apple's Top 100 writes a song (29 December 2026). "Explict" is Apple's own spelling
  const listed = (id: number, more: object = {}) => ({
    artistName: "A & B", id: String(id), name: `Song ${id}`, releaseDate: "2026-09-25", kind: "songs",
    genres: [{ genreId: "34", name: "Music" }, { genreId: "1264", name: "Tamil" }], url: "x", ...more,
  });
  it.each<[string, unknown]>([["refused", 403], ["no JSON", "oops"], ["in another form", {}], ["too few", { results: ids(9).map((id) => track(id)) }]])(
    "when the details are %s, the chart's own words are enough, and it is a good day", async (_, details) => {
      const results = [listed(1000), listed(1001, { contentAdvisoryRating: "Explict", genres: [{ name: "Music" }] }), listed(1002, { name: "", artistName: null }), null, ...ids(60, 1003).map((id) => listed(id))];
      const said = await quiet(() => daily(env, NOW, apple({ feed: { results } }, details).get));
      expect(said.length).toBe(1);
      expect(said[0]).toContain("without the details");
      const { songs } = await (await call("/api/new")).json<{ songs: object[] }>();
      expect(songs.length).toBe(62);
      expect(songs.slice(0, 2)).toEqual([
        { id: 1000, title: "Song 1000", credit: "A & B", album: "", year: 2026, genre: "Tamil", explicit: false },
        { id: 1001, title: "Song 1001", credit: "A & B", album: "", year: 2026, genre: "Music", explicit: true },
      ]);
      expect(await rows("SELECT error FROM jobs WHERE name = 'top'")).toEqual([{ error: "" }]);
    });

  it("a song that first came without its album gets it from the first day with details", async () => {
    const chart = { feed: { results: ids(60).map((id) => listed(id)) } };
    await quiet(() => daily(env, NOW - DAY, apple(chart, 403).get));
    await quiet(() => daily(env, NOW, apple(chart, fine).get));
    await quiet(() => daily(env, NOW + 1, apple(chart, 403).get)); // and keeps it
    expect(await rows("SELECT DISTINCT album FROM new_songs")).toEqual([{ album: "Film (Original Motion Picture Soundtrack)" }]);
  });

  it("deletes old rows on a good day and on a bad one", async () => {
    for (const good of [true, false]) {
      await freshTables();
      const event = (id: number, at: number) => env.DB.prepare("INSERT INTO events VALUES (?, 'a', 'like', 1, ?, 2, 'engine', 'v', ?)").bind(id, id, at);
      const song = (id: number, seen: number) => env.DB.prepare("INSERT INTO new_songs VALUES (?, 't', 'c', '', 0, '', 0, 1, ?, ?)").bind(id, seen, seen);
      await env.DB.batch([event(1, NOW - 181 * DAY), event(2, NOW - 179 * DAY), song(1, NOW - 61 * DAY), song(2, NOW - 59 * DAY)]);
      const numbers = ids(60);
      await quiet(() => daily(env, NOW, apple(good ? list(numbers) : 500, { results: numbers.map((id) => track(id)) }).get));
      expect(await rows("SELECT id FROM events")).toEqual([{ id: 2 }]);
      expect((await rows<{ id: number }>("SELECT id FROM new_songs WHERE id < 1000")).map((s) => s.id)).toEqual([2]);
    }
  });
});

describe("GET /api/new", () => {
  it("gives 200 songs at most, none older than 60 days", async () => {
    await env.DB.batch(ids(230).map((id, i) => env.DB.prepare("INSERT INTO new_songs VALUES (?, 't', 'c', '', 0, '', 0, ?, ?, ?)").bind(id, i, 1, i < 10 ? NOW - 61 * DAY : NOW)));
    const { songs } = await (await call("/api/new")).json<{ songs: { id: number }[] }>();
    expect([songs.length, songs[0]?.id]).toEqual([200, 1010]);
  });

  it("is empty before the first chart, and says later when the database fails", async () => {
    expect(await (await call("/api/new")).json()).toEqual({ songs: [] });
    let reply: Response | undefined;
    await quiet(async () => { reply = await call("/api/new", {}, broken); });
    expect([reply?.status, reply?.headers.get("cache-control"), await reply?.json()]).toEqual([503, "no-store", { error: "later" }]);
  });

  it("reads the database once an hour, and anew after the daily job", async () => {
    const add = (id: number) => env.DB.prepare("INSERT INTO new_songs VALUES (?1, 't', 'c', '', 0, '', 0, ?1, 1, ?2)").bind(id, NOW).run();
    const given = async (now: number) => (await (await newSongs(env, now)).json<{ songs: { id: number }[] }>()).songs.map(({ id }) => id);
    expect(await given(NOW)).toEqual([]); // no songs are not kept: the first chart shows at once
    await add(1);
    expect(await given(NOW)).toEqual([1]);
    await add(2);
    const asked = vi.spyOn(env.DB, "prepare");
    for (let i = 0; i < 50; i++) expect(await given(NOW + i)).toEqual([1]);
    expect(asked).not.toHaveBeenCalled();
    asked.mockRestore();
    expect(await given(NOW + 3_600_000)).toEqual([1, 2]);
    await add(3);
    await quiet(() => daily(env, NOW + 1, apple(500, 500).get));
    expect(await given(NOW + 3_600_001)).toEqual([1, 2, 3]);
  });

  it("Apple is asked at 21 UTC only, for the Top 100, and never for the chart of a language, which it does not give to our server", async () => {
    const { get, calls } = apple(list(ids(60)), { results: ids(60).map((id) => track(id)) });
    const midnight = Math.floor(NOW / DAY) * DAY;
    for (let hour = 0; hour < 24; hour++) {
      await quiet(() => hourly(env, midnight + hour * 3_600_000 + 23 * 60_000, get));
      expect(calls.length, `after hour ${hour}`).toBe(hour < 21 ? 0 : 2);
    }
    expect(calls[0]).toContain("rss.marketingtools.apple.com");
  });

  it("has no songs for a language: the page reads that chart from Apple. The app and pages that are still open ask, and get none", async () => {
    await env.DB.prepare("INSERT INTO new_songs VALUES (1, 't', 'c', '', 0, '', 0, 1, 1, ?)").bind(NOW).run();
    const read = vi.spyOn(env.DB, "prepare");
    for (const query of ["chart=kn", "chart=kn&song=1", "chart=", "chart=xx"]) {
      const reply = await call(`/api/new?${query}`);
      expect([reply.status, reply.headers.get("cache-control"), await reply.json()], query).toEqual([200, "public, max-age=3600", { songs: [] }]);
    }
    expect(read).not.toHaveBeenCalled();
    read.mockRestore();
  });

  it("takes no other method", async () => {
    expect((await call("/api/new", { method: "POST", body: "x" })).status).toBe(405);
  });
});
