// The phone app uses the same two addresses as the website. It is no page, so it sends no Origin: section 7.5 of HANDOVER-APP.md.
import { beforeEach, expect, it } from "vitest";
import { call, env, freshTables, rows } from "./tools.ts";

beforeEach(freshTables);

const VOTE = JSON.stringify({ sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", kind: "skip", from: 1635014240, to: 1073359419, card: 2, src: "popular", version: "37b1fa3af4" });
// What Android's and the iPhone's own network code adds to a call
const PHONES = { "10.1.0.1": "okhttp/4.12.0", "10.1.0.2": "SongNextDoor/1 CFNetwork/1568.100.1 Darwin/24.0.0" };
const headers = (address: string, agent: string) => ({ "cf-connecting-ip": address, "user-agent": agent, accept: "*/*", "content-type": "application/json", "content-length": String(VOTE.length) });

it("saves a like or a skip from the app, which sends no Origin", async () => {
  for (const [address, agent] of Object.entries(PHONES)) {
    await freshTables();
    const reply = await call("/api/event", { method: "POST", body: VOTE, headers: headers(address, agent) });
    expect([reply.status, await reply.text()], agent).toEqual([204, ""]);
    expect(await rows("SELECT kind, from_id, to_id, card, src FROM events")).toEqual([{ kind: "skip", from_id: 1635014240, to_id: 1073359419, card: 2, src: "popular" }]);
  }
});

it("still refuses another website with the same words", async () => {
  const reply = await call("/api/event", { method: "POST", body: VOTE, headers: { ...headers("10.1.0.3", "Mozilla/5.0"), origin: "https://evil.test" } });
  expect([reply.status, await reply.json()]).toEqual([403, { error: "origin" }]);
  expect(await rows("SELECT id FROM events")).toEqual([]);
});

it("gives the app the new songs of the chart", async () => {
  await env.DB.prepare("INSERT INTO new_songs VALUES (?, 'A song', 'A singer', '', 0, '', 0, ?, ?, ?)").bind(123, 1, 1, Date.now()).run();
  for (const agent of Object.values(PHONES)) {
    const reply = await call("/api/new", { headers: { "user-agent": agent, accept: "*/*" } });
    const { songs } = await reply.json<{ songs: { id: number }[] }>();
    expect([reply.status, songs.map(({ id }) => id)], agent).toEqual([200, [123]]);
  }
});
