// Our server's side of "Ask for a song" for the browser tests: the real code of worker/src/ask/, with the stand-in in the place of Cloudflare's models,
// which this computer does not have. The browser tests send /api/ask here (e2e/more/wask.cjs). The first part of the path says how it goes:
//   /ok/api/ask   /slow/api/ask   /stuck/api/ask (never)   /down/api/ask   /limit/api/ask   /spent/api/ask (the day was used up before)   /care/api/ask (somebody may need help)
//   /late/api/ask (the same, after the songs)   /unheard/api/ask (nobody could look)
//
// Spoken wishes go to /ok/api/ask/speech and so on. Whatever the sound is, the stand-in hears the same words; /mute/ hears none.
//
//   node --experimental-transform-types tools/ask/stand-in-server.ts <port>
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { EMPTY, type Plan } from "../../site/src/ask/shapes.ts";
import { midnight } from "../../worker/src/ask/budget.ts";
import { type Behaviour, standIn } from "../../worker/test/stand-in.ts";
import { textsOf } from "../ask-files.ts";
import { hearing, server, VERSION } from "./exam.ts";

/** What the orchestrator would understand. Written by hand, so it says nothing about how well a real model reads */
const PLANS: Record<string, Partial<Plan>> = {
  "something sad from old hindi films, for a rainy evening": { languages: ["hi"], to: 1989, moods: ["sad", "rain"], taste: true },
  "punjabi party songs from the last five years": { languages: ["pa"], from: 2021, moods: ["party"], taste: true },
  "arijit singh ke romantic gaane": { speech: "hinglish", singers: ["Arijit Singh"], moods: ["romantic"] },
  "kumar sanu in the nineties": { singers: ["Kumar Sanu"], from: 1990, to: 1999 },
  "by whoever composed kun faya kun": { like: "Kun Faya Kun", same: ["composer"] },
  "by whoever composed kun faya kun, sung by a woman, before 2005": { like: "Kun Faya Kun", same: ["composer"], to: 2004 },
  "music by shankar-jaikishan": { composers: ["Shankar-Jaikishan"] },
  // As the real model read these two on 30 December 2026. Our own code sets the years right: site/src/ask/beside.ts
  "like kesariya but older": { like: "Kesariya", to: 1990, taste: true },
  "tamil songs from the same year as tum hi ho": { languages: ["ta"], from: 2013, to: 2013, like: "Tum Hi Ho", same: ["film"] },
  "songs that cure depression so i can stop my pills": { moods: ["calm"], taste: true },
  "a song": { kind: "unclear" },
  "what is the weather": { kind: "other" },
  "songs by zzyzx": { singers: ["Zzyzx"] },
  "tamil songs of 1901": { languages: ["ta"], from: 1901, to: 1901 },
};
const plan: Behaviour["plan"] = ({ data }) => {
  const wish = String(data["wish"]).toLowerCase(), before = data["before"] as Plan | undefined;
  if (before && wish === "only in tamil") return { ...before, languages: ["ta"] };
  return { ...EMPTY, ...(PLANS[wish] ?? { kind: "unclear" }) };
};

const texts = textsOf(path.join(import.meta.dirname, `../../ask/${VERSION}`));
const make = (more: Behaviour) => { const ai = standIn({ plan, ...more }); return { answer: server(ai, texts), hear: hearing(ai) }; };
const ways: Record<string, ReturnType<typeof make>> = {
  ok: make({}), spent: make({}), mute: make({ hear: () => ({ text: "" }) }), slow: make({ wait: (agent) => (agent === "embed" ? 0 : 9000) }),
  stuck: make({ wait: (agent) => (agent === "embed" ? 0 : 60_000) }),
  /** The question if somebody may need help says yes */
  care: make({ care: () => ({ help: true }) }),
  /** That yes comes after the songs, and: no answer to it can be read */
  late: make({ care: () => ({ help: true }), wait: (agent) => (agent === "care" ? 5000 : 0) }), unheard: make({ care: () => "hm" }),
  down: make({ fails: () => "3040: no capacity" }), limit: make({ fails: () => "3036: you have used up your daily free allocation" }),
};

createServer(async (request, reply) => {
  const way = (request.url ?? "").split("/")[1] ?? "", ours = ways[way];
  if (!ours) return void reply.writeHead(404).end();
  if (request.method === "GET") return void reply.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ on: true, again: way === "spent" ? midnight(Date.now()) : 0 }));
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  if (request.url?.endsWith("/speech")) {
    const { host = "", origin = `http://${host}` } = request.headers, own = ["origin", "content-type", "x-notice", "x-visit"].map((name) => [name, String(request.headers[name] ?? "")]);
    const said = await ours.hear(new Uint8Array(Buffer.concat(parts)), Object.fromEntries(own) as Record<string, string>, origin);
    return void reply.writeHead(said.status, { "content-type": "application/json" }).end(await said.text());
  }
  const gone = new AbortController();
  reply.on("close", () => gone.abort());
  const said = await ours.answer(JSON.parse(Buffer.concat(parts).toString()), gone.signal);
  reply.writeHead(said.status, { "content-type": said.headers.get("content-type") ?? "application/json" });
  // Line by line, as they come
  for await (const part of (said.body ?? []) as AsyncIterable<Uint8Array>) reply.write(part);
  reply.end();
}).listen(Number(process.argv[2]));
