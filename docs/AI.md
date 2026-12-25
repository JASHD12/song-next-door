# "Ask for a song": how it works, and the contract between page and server

Written on 25 December 2026. Server, search and page are built. **Switched off** (`ASK` in `site/src/ask/settings.ts`): without it the built pages and scripts are the same byte for byte, no file of it is online, and `/api/ask` is an unknown address.
No real model has answered yet. All tests use a stand-in with answers written by hand.

## 1. For whoever changes the page

**Where it is.** `site/src/ask-page.tsx` and `ask.css` draw it, at `/?my=ask`. `ask/session.ts` holds what stands there and calls `turn`, `ask/tell.ts` has its words, `ask/changes.ts` the quick changes. The button in the search is `AskDoor` in `search-box.tsx`. The yes to the notice is `wishes` in the record on the device (`mine.ts`). `wanted` in `page.ts` knows the address only where the feature is on.
- **Quick changes** change the plan on the device, so they cost no reading of a wish. One is offered only if at least five songs surely fit. "Only women's voices" is missing: our data does not say who sings with which voice.
- **Like and Skip** on the five songs count for the rest of the talk: a liked song is a start for the search, songs of a skipped film or singer stay out.
- **The words** are only in memory and in the requests: not in the address, the history or the record. So Back finds the answer, and a reload does not.
- **Browser tests** 95 to 95j. Behind them stands the real code of our server with the stand-in: `tools/ask/stand-in-server.ts`.

The contract:

Everything that thinks is a function; the page only draws. Load it only when somebody opens the feature (`import()`): 10.5 KB packed, plus `moods.json` (58 KB, 10 KB packed) and `vectors-256-1.bin` (0.47 MB). Read them after the notice, not before.

1. Is `ASK_ON` (`site/src/settings.ts`) true? If not: nothing, no button.
2. When somebody opens the feature: `GET /api/ask` gives `{"on":true,"again":0}`. `on:false`: the owner has not made the tables yet, so say that it is not there today. `again` over 0: the day is used up until then (milliseconds since 1970).
3. **The notice, before the first question.** Nothing may be sent before the visitor accepts it. It must say: a language model at Cloudflare reads the typed words; do not write anything private; we do not store them, only for a week and unreadable what the model understood; answers can be wrong. `NOTICE` in `shapes.ts` is its number. New words with a new meaning: raise it. The page remembers the accepted number like its other choices, `turn` sends it, and the server refuses anything else.
4. `const tools = await openTools(lib, "/data/" + version + "/ask", next)`. `next(rows)` must load the "often played with" lists of these songs, as the page does for picks. Give `searches` from `ASK_SEARCH`. `rest` is called now and then while the word index is built (about 0.14 s on this machine, more on a phone), so that taps are answered.
5. For every wish or tap: `for await (const h of turn(asked, { tools, send, sid, deep, signal }))`, and draw each `h`.
   - `send`: `(call, signal) => fetch("/api/ask", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(call), signal })`
   - `sid`: the random number of this page load, the same as for votes. `deep`: "Search deeper". `signal`: for "Stop" and for closing.
   - `asked`: `{ wish, talk? }`, `{ choice, talk }` for a tap on an answer, `{ more: true, talk }` for other songs. `talk` comes with the last `end`; keep it in memory only. For "start again" leave it out. `begin()` gives a talk that starts with a question.

| `h.is` | What to draw |
|---|---|
| `working` (`at`: plan, search, choose, check, host) | What is being done right now, truthfully. It can come several times |
| `looked` (`songs`, `sure`, `open`, `plan`) | "Looked at 14,634 songs, 212 fit". `open`: songs of which our facts cannot tell |
| `songs` | Up to five, `{row, id, reasons, unsure}`. Draw them as everywhere else, by `row`. Reasons are facts that our code checked. `unsure` names what is not known (`mood`, `composer` …): say so at the song |
| `sentence` (`text`, `ai`) | One or two sentences. `ai: true`: a model wrote it, mark it as such |
| `question` (`question.choices`, `text`, `beside`) | Buttons. `beside: true`: songs are there too, the question is an offer below them. A choice is `language`, `years`, `mood` (`of`), `any`, or for "Which is closer?" `song` (`of` is a row) and `neither`. At most three in one talk |
| `sorry` (`why`, `text`, `again`) | No songs. `text` is ready for `other`, `missing`, `unknown`, `none`. It is empty for `limit` (say when it goes on: `again`), `down`, `slow`, `offline`, `refused` (old page: ask to load it again), so the page needs words for those. Offer the usual search |
| `end` (`talk`, `calls`, `units`, `ms`) | Always the last one |

Order: `working … looked`, then `songs`, `sentence`, perhaps `question`; or `sorry`; or only a `question`. Where facts decide, `songs` comes before the server is asked a second time.
**Show every text as text, never as page code.** `sorry` can hold a name that the visitor typed.
If the model fails after the plan, songs and sentence come from our own code and no error is shown.

Try it without an account: `VITE_ASK=on npm run build`, `npx wrangler d1 migrations apply DB --local`, `npx wrangler dev --local --var ASK:on`. Models are missing there, so the answer is `sorry` / `down`. For browser tests answer `**/api/ask` yourself with the lines of section 2.

## 2. The server

`POST /api/ask`, JSON, at most 8,192 bytes. A turn has at most two requests, both answered as lines of JSON (`application/x-ndjson`) that come one by one. `linesOf` in `shapes.ts` reads them. In all requests: `agreed` (1), `sid`, `version` (of songs.json).

**Request 1**, only for typed wishes: `{"step":"plan","wish":"…","before":{…}}`. `wish`: 1 to 300 letters. `before`: the plan so far, for a further wish such as "but older".
**Request 2**, after our own search in the browser: `{"step":"choose","wish":"…","plan":{…},"songs":[rows, best first, at most 40],"doubt":[rows among them],"pick":true,"deep":false,"used":{"calls":2,"ms":900}}`. `pick:false`: our facts have decided, only the sentence is wanted. `used` is what request 1 cost, so that both stay inside one limit.

| Line | Meaning |
|---|---|
| `{"is":"working","at":"plan"}` | plan, choose, check or host has begun |
| `{"is":"plan","plan":{…},"vector":"…","model":"…"}` | What was understood (`Plan` in `shapes.ts`), and the wish as 256 numbers from -127 to 127, base64. Empty if that failed |
| `{"is":"order","songs":[rows],"own":false}` | Only rows that were sent. `own:true`: the model did not help, this is our order |
| `{"is":"say","text":"…"}` | Checked sentence, or empty. `{who}`, `{film}`, `{like}` are filled in by the page |
| `{"is":"trouble","why":"limit","again":0}` | limit, slow or down |
| `{"is":"end","calls":2,"ms":900,"units":1.5,"kept":false}` | Always last. Without it the answer was cut off |

Errors before the lines: 400 `bad_ask`, 403 `origin` or `notice`, 404 (off), 405 `method`, 409 `version` (the page is older than the site), 411 and 413 `size`, 429 `busy` (too many requests) or `limit` with `again`, 503 `off` (tables missing) or `later`.

## 3. Who does what

| Part | Where | What |
|---|---|---|
| Orchestrator | server, `plan.ts` | Wish to plan (JSON by schema, checked field by field by `cleanPlan`). One second try if it was no JSON |
| Tools | browser, `tools.ts` | Names, filters, word search, search by meaning, "often played with", joined by rank |
| Interviewer | browser, `question.ts` | No model. For each possible question we work out how much it is likely to tell (in bits) and ask the best one, or none under a minimum |
| Searcher | server, `plan.ts` | Reads at most 24 songs (40 with "deeper") and gives numbers of the list. Only for moods, moments and likeness |
| Checker | browser, `check.ts`; server | First our code: in the list, facts right, no song twice, a true reason. A model looks only at songs that our facts leave open, and may only take songs out |
| Host | server, `plan.ts` | One or two sentences. It never sees the wish, a name or a song, only fields that our code understood. `maySay` in `say.ts` checks the sentence twice; if it fails, ours is used |
| Budget | server, `budget.ts` | 4 calls and 20 seconds a turn, 9,000 units a day |

**Why the search runs in the browser.** Cloudflare's free plan gives a request 10 ms of computing. Measured in Node on this machine: reading songs.json 12 to 54 ms, opening the library 430 to 510 ms, texts.json 11 to 41 ms, one word search 3 to 21 ms, vectors with 8 bits 6 to 22 ms. The page has the songs already. There a whole search takes 8 ms and the best question 36 ms. The comparison of searches (`docs/ask-results.json`) lost nothing with 1 bit a number, so the browser gets the small file.
**What the server computes**, measured in Cloudflare's runtime on this machine, with the local database and all of its own work inside: an empty request 5.2 ms; request 1 9.4; with a kept plan 6.7; request 2 6.9; only the sentence 7.1. So ours is 1.5 to 4.2 ms on top. The first request after a start took about 30 ms in all, because it reads the texts of the songs (1.4 MB). Cloudflare forgives single requests over the limit, but only its own numbers will tell: look at "CPU time" after switching it on.
**Why songs go to the server as numbers.** Models get our own open facts (`texts.bin` from `ask/<version>/texts.json`). songs.json holds Apple's facts, and those never go to a model.

Not used, on purpose: AI Gateway (keeps prompts by default), Vectorize (a packed file is enough for 14,634 songs), a reranker (measured without gain), agent libraries.

## 4. Safety and privacy

- **Injection:** wishes and song names stand only in the data part of a prompt. More important, a model that obeys an attack gains nothing: it can only name numbers of the list, take open songs out, and write a sentence that is checked. `tools/ask/attacks.spec.ts` runs 50 attacks with a model that always obeys. What stays possible: with `ASK_AGENTS` "one" the sentence comes from a model that has read the wish, so it could say something odd about songs, to the very visitor who asked for it.
- **Not stored, not logged:** words, addresses, page loads. Logs hold only codes such as `ask: model: down`. A test looks for the words in all tables and logs.
- **Kept plans:** the same wish again costs nothing. `ask_plans` holds a keyed hash and an encrypted plan that only opens with the wish in hand. The key is made by the server itself, lives a week, and then goes with all its lines.
- **Weak:** the day's units are shared by everybody. The rate limits (60 requests a minute for a page load, 600 for an address) stop accidents, not a person with a script who wants to use up the day. Then everybody sees "limit", but nobody pays. `used` comes from the browser, so a changed page could get more than 4 calls a turn, never more units a day.

## 5. Switches, and comparing for step 4

`site/src/ask/settings.ts`: `ASK`, `ASK_AGENTS` ("several" or "one"), `ASK_MODEL` (qwen, gemma, gptoss, glm), `ASK_SEARCH`. Server variables `ASK`, `ASK_AGENTS`, `ASK_MODEL` take their place for a try.

    npm run ask-exam -- --out one.jsonl --agents one       # the stand-in, no model
    VITE_ASK=on npm run build && npx wrangler dev --var ASK:on --var ASK_MODEL:glm --var ASK_AGENTS:one    # real models, needs a login
    npm run ask-exam -- --at http://localhost:8787 --out glm-one.jsonl
    cd engine && python -m evals score ../glm-one.jsonl --each

Plain `wrangler dev` uses up real units of the day; `--local` never does. For the kinds of search: `--searches words,played`. Start each comparison with a fresh local database, or kept plans hide the work of the model (each model has its own kept plans, "one" and "several" share theirs).
With the stand-in, 100 of 100 tuning wishes come out right (99.7% of the songs fit, about 5 units a wish). **That says nothing about real models:** the plans were written by hand by the one who built the search and saw these wishes. It shows that search, checks and sentences do not spoil a good plan.
Another prompt: raise `VERSION` in `prompts.ts`.

**The music graph** (`worker/src/graph.ts`, branch ai-graph) has its place: `Graph` in `tools.ts` takes the steps of a plan and gives rows or a sentence; `steps` in `Plan`; `GRAPH` in `prompts.ts` for its instructions; "graph" in `ASK_SEARCH`. Run it in the browser too: reading its file takes 6 ms.

## 6. Prices and limits

Cloudflare gives 10,000 units (neurons) a day for nothing, from 0:00 UTC (5:30 in India), then every call fails (error 3036). On the free plan nothing can cost money. We stop at 9,000: the dearest case is put on the day's account before a call and the real cost after it. By our estimate a wish takes 4 to 10 units, so roughly 900 to 2,000 wishes a day; only real answers will show it.
`/api/status` tells the watchman the used share of the 9,000 in percent.

## 7. For the owner, before it is switched on

1. Cloudflare, **D1 SQL database**, `song-next-door`, **Console**. Paste this and press **Execute**. (Cloudflare's build does not make tables. Without them the site works and the assistant stays off.)

```sql
CREATE TABLE IF NOT EXISTS ask_days (day TEXT PRIMARY KEY, units INTEGER NOT NULL DEFAULT 0, asks INTEGER NOT NULL DEFAULT 0, kept INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ask_keys (week INTEGER PRIMARY KEY, key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ask_plans (id TEXT PRIMARY KEY, week INTEGER NOT NULL, body TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ask_plans_week ON ask_plans (week);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0005_ask.sql');
```

2. Nothing else has to be made: the models come with the account, through the line `"ai"` in `wrangler.jsonc`. After the next build look at **Workers & Pages**, `listen`, **Settings**, **Bindings**: "Workers AI" should stand there.
3. The switch itself (`ASK`) is one line in the code. It comes last: after the exam with real models, the page, and the text in Privacy.
4. In the first days look at **AI**, **Workers AI** for the used units, and at `listen`, **Metrics** for "CPU time" and "Exceeded CPU".

## 8. Not checked

Real models: whether they keep to the schema (Cloudflare's page on JSON mode does not name these four, their own pages do), how well they read Hindi and Hinglish, how long they take, what they cost. Whether Cloudflare's model for meaning gives the same numbers as the one that made our file. Computing time at Cloudflare. The Hindi and Hinglish sentences were not read by a native speaker. Phones: how long the word index takes.
