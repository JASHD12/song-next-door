# "Ask for a song": how it works, and the contract between page and server

Written on 25 December 2026. Server, search and page are built. **Switched on in the code since 30 December 2026** (`ASK` in `site/src/ask/settings.ts`), for the version that the owner decides about: it is live as soon as that version is on `main`, and not before. Before that come the owner's steps of section 7. The way back is the same line, `ASK = "off"`. Speaking (`ASK_MIC`), steps (`ASK_STEPS`), MCP and A2A stay off. Switched off, no file of it is online, no page names it, and `/api/ask` is an unknown address. Compared on 29 December 2026: the build with this code, switched off, has the same pages and data as the one without it. Only the shared scripts and the style file differ, by 105 bytes at most, because both use the same parts (`docs/NOTES.md`).
Real models have answered in a contest (section 9), and twice at Cloudflare itself, on a test copy (section 8). The tests of the code use a stand-in, and repeat the contest from kept answers. **No real person has tested the assistant.**

## 1. For whoever changes the page

**Where it is.** `site/src/ask-page.tsx` and `ask.css` draw it, at `/?my=ask`. `ask/session.ts` holds what stands there and calls `turn`, `ask/tell.ts` has its words, `ask/changes.ts` the quick changes. Two buttons lead there. The one on the start page (`.asks` in `app.tsx`) is drawn at build time and always there, so nothing moves and our server is not asked for it; if there is no answer today, the page behind it says so. The one in the open search, on every page, is `AskDoor` in `search-box.tsx`: it asks our server first and stays away if it says no. The yes to the notice is `wishes` in the record on the device (`mine.ts`). `wanted` in `page.ts` knows the address only where the feature is on.
- **Quick changes** change the plan on the device, so they cost no reading of a wish. One is offered only if at least five songs surely fit. "Only women's voices" takes only songs on which we know the voice of everybody whom the card names, and says how many it left out. The reason on the card says just that: "Every singer named is a woman".
- **Like and Skip** on the five songs count for the rest of the talk: a liked song is a start for the search, songs of a skipped film or singer stay out.
- **The words** are only in memory and in the requests: not in the address, the history or the record. So Back finds the answer, and a reload does not.
- **"Older", "newer" and "the same year" beside a song** (`ask/beside.ts`): our own rules read these words after the model has answered, and take the year from our list. "Like Kesariya but older" means older than Kesariya (2022), not "before 1991" as the model writes. "Tamil songs from the same year as Tum Hi Ho" means the year alone, not the film too. The rules know English, Hinglish and Hindi. They count only if the word stands alone or belongs to "song", "film" or the like: in "his new wife" or "old school friends" the model's answer stays. So it does with "not", with a time of its own ("from the 80s") or with words they do not know. Nothing about it is kept on the server: the correction is made in the browser each time, so plans that were kept before are right too.
- **A wish that sounds like danger** (`ask/danger.ts`, texts in `ask/care.ts`): section 4. `turn` gives `care`, the page draws a card with numbers to call, and nothing is sent.
- **What the model leaves out** (`ask/heard.ts`): our own rules read the wish once more. For "rain" and "wedding" they put songs with that mood first, never as a filter, because a song without the label may still fit. If the wish names no language, only songs in the languages of the five best songs without that word are put first: "haldi function dance songs" stays Hindi. A named film actor, or a language or country that we don't have, is said openly ("I can't search by actor yet"). If fewer than three of the five have to do with the rain, the page says that too. When something was left out, our own sentence stands there instead of the model's. The list of actors is written by hand and short: whoever is not on it is still left out without a word if the model leaves them out.
- **A song that is described** ("wo gaana jisme aata hai pehla nasha pehla khumar") stands first itself, if its title is in the words. Without the title in the words we cannot find it: we have no lyrics.
- **"Not"** (`ask/not.ts`): our own rules read what a wish does not want, in English, Hinglish and Hindi, in front ("no", "without", "anything but", "bina", "बिना") and behind ("sad nahi", "hindi chhod ke", "हिंदी के अलावा"). Languages, moods, words of tempo, times, singers and films. What stands there never stays on the wanted side of a plan, kept or new, songs with that label or year stay out, and a sentence of the model that claims it is not shown. "Not only", "why not", "hindi nahi to punjabi" and names in quotation marks or in the plan are no "not". It lasts for the rest of the talk until a wish or a tap asks for the thing. "Slow" counts as our label "calm", "fast" as "party" and "rap", "old" as up to 1999, "new" as from 2018.
- **A further wish changes only what it says** (`goneOn` in `ask/not.ts`): "kuch aur, sad nahi" keeps the singer and the years, also when the model forgets or changes them. "Someone else" drops the singer of before.
- **A song that is named** in a wish for one song ("hum mar jayenge wala gaana", or nothing but the title) comes itself and first. With "like", "jaisa", "type" or "more" it is a start for others.
- **What only a hand-made list knows:** seven songs for Holi, some for Navratri, Ganesh Chaturthi, Janmashtami, Christmas, Rakhi, birthdays and New Year (`ask/occasions.json`). They come first. For Diwali and Eid we found none, and the page says so. Independence Day means our label "patriotic".
- **A film beside a song** (`whichFilm` in `ask/beside.ts`): "songs like Tum Se Hi from Jab We Met" and "Jab We Met ke Tum Se Hi jaise gaane" name the film only to say which song. Then the songs may come from any film. "From the same film as …", "Jab We Met songs like …" and a film that stands elsewhere in the wish still mean that film.
- **A "not" beside a title** (`notTheTitle` in `ask/not.ts`): "Lucky Ali ke gaane laga do, bas Ek Pal Ka Jeena mat lagana" wants Lucky Ali without that one song, also when the model writes the singer down as not wanted. It counts only if the wish names a title of ours beside the "not" and asks for the singer's (or the film's) songs. "But not by Lucky Ali" stays a no.
- **Moods that nobody named** (`moodsMeant`, `moodsOfDay`, `furious` in `ask/heard.ts`): a further wish that says nothing but a time keeps the mood of before. "Classical" beside another mood goes if no word of the wish speaks of classical music. For Holi, Navratri, Ganesh Chaturthi, Janmashtami and Christmas our own moods count unless the wish names one, and "for dancing" means party. For anger we have no label: party and rap come in place of "funny", and the page says that it does not know how hard a song is.
- **"No aarti"** keeps six songs of our list out, by hand (`AARTIS` in `ask/not.ts`).
- **"Same film as …"** (`oneFilm` in `ask/tools.ts`) needs the same name and the same year, or the same name and language with less than ten years between them. Our list tells films apart only by name, and Premam is one film in Malayalam and another in Telugu.
- **Themes** (`HINTS` and `THEMES` in `ask/heard.ts`, lists in `ask/occasions.json`): lullabies (8 songs), mothers (7), home (5), friendship (12) and the goodbye of a bride (3) have small lists, chosen by hand. Their songs come first, and if not all five are from the list, the page says how many are. For any other theme ("songs about cricket") we have only the titles. If fewer than three of the songs carry the word in their title, the page says that it does not know what a song is about.
- **A gym** means our labels party, inspiring and rap, and nothing calm, sad or romantic. The page says that it does not know how fast a song is.
- **A sentence of the model may name moods only if the songs have them:** three of the songs one of these moods, and no mood that is on none of them. Else our own sentence stands there. "Soft", "slow" and "nice" do not count as moods here.
- **Songs that a wish leaves out by name** ("kk ke gaane, bas Yaaron aur Pal chhod ke") stay out for the rest of the talk, and the singer stays. For somebody who is named, a word of the title is enough ("Pal"). Without anybody only a whole title of two words or more counts.
- **A vague wish** ("kuch accha sa suna do") gets well known songs at once, those in the visitor's language first, with a question under them. A second time other songs come. No second request is sent. If the wish holds words that we don't know, the page says that it did not understand all of it. Who means one certain song ("the one from that movie") still gets the question first.
- **"New", "latest", "what came out lately"** means the last two years of our list. If those are fewer than five songs, older ones follow, the newest first, and the page says so. "The last 5-6 years" are counted from today.
- **"More by the same music director"** (or singer) means that of the songs that were shown last. With "other film" their films stay out.
- **A title in a wish that the model takes for no wish for songs** ("... ये गाना है क्या?") brings that song, unless the wish asks for words, files or orders. We have no lyrics, so only titles are found.
- **What we cannot follow is said:** how fast or hard a song is (we have no label for it; songs labelled calm, sad or romantic stay out then), a song of which only a scene is told, "their time" without a hint whose. "The 25th anniversary, songs of their time" becomes years by a rule of ours, and the page names them.
- **When nothing fits all of it**, the least important part goes, and the page says which: how well known, then two singers on one song (songs of either come), then the mood. Years, languages, films and names that the wish names stay: "Arijit Singh songs from the 1970s" still has the answer that there are none.
- **A name that we don't have** no longer stops a wish that says more. It gets the rest, and the page says so.
- **A language of which we have no song** (Konkani, Tulu, Maithili, Dogri, Manipuri, Santali, Odia) is said plainly. "These fit the rest of your wish" stands there only if there is a rest.
- **A film with the wrong singer** ("gilli movie songs vijay") brings the film's songs and says that the name does not sing there.
- **No name is said back** that is not in our list: "I don't have that name in my list."
- **Browser tests** 95 to 95v, and 97 to 97g for spoken wishes (section 11). 95 is a site without the assistant, 95p one whose database has no table for it, 95q one whose day is used up, both with our real server. Behind the others stands the real code of our server with the stand-in: `tools/ask/stand-in-server.ts`.

The contract:

Everything that thinks is a function; the page only draws. Load it only when somebody opens the feature (`import()`): 10.5 KB packed, plus `moods.json` (58 KB, 10 KB packed) and `vectors-256-1.bin` (0.47 MB). Read them after the notice, not before.

1. Is `ASK_ON` (`site/src/settings.ts`) true? If not: nothing, no button.
2. When somebody opens the feature: `GET /api/ask` gives `{"on":true,"again":0}`. `on:false`: the owner has not made the tables yet, so say that it is not available right now. `again` over 0: there is no room for a wish until then (milliseconds since 1970), often only for minutes.
3. **The notice, before the first question.** Nothing may be sent before the visitor accepts it. It must say: they talk to an AI; what is sent where, and which model reads it; that the AI also checks whether somebody may need help, and that nothing is stored about it; room for about 250 wishes a day for all; do not write anything private; we do not store them, only for two weeks at most (backups included) what the model understood; answers can be wrong. The model's name and the two weeks stand behind "More about it", so that on a phone the yes is in sight at once. `NOTICE` in `shapes.ts` is its number. New words with a new meaning: raise it. The page remembers the accepted number like its other choices, `turn` sends it, and the server refuses anything else.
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
| `sorry` (`why`, `text`, `again`) | No songs. `text` is ready for `other`, `missing`, `unknown`, `none`. It is empty for `limit` (say when it goes on: `again`), `busy` (too much at the same moment), `down`, `slow`, `offline`, `refused` (old page: ask to load it again), so the page needs words for those. Offer the usual search |
| `care` (`in`: en or hi) | The help card in place of songs. Nothing was sent. The wish stays in the box. A second ask with `meant: true` goes on as usual ("I meant a song") |
| `end` (`talk`, `calls`, `units`, `ms`) | Always the last one |

Order: `working … looked`, then `songs`, `sentence`, perhaps `question`; or `sorry`; or only a `question`. Where facts decide, `songs` comes before the server is asked a second time.
**Show every text as text, never as page code.** A sentence can hold names from our list.
If the model fails after the plan, songs and sentence come from our own code and no error is shown.

Try it without an account: `npm run build`, `npx wrangler d1 migrations apply DB --local`, `npx wrangler dev --local`. Models are missing there, so the answer is `sorry` / `down`. For browser tests answer `**/api/ask` yourself with the lines of section 2.

## 2. The server

`POST /api/ask`, JSON, at most 8,192 bytes. A turn has at most two requests, both answered as lines of JSON (`application/x-ndjson`) that come one by one. `linesOf` in `shapes.ts` reads them. In all requests: `agreed` (1), `sid`, `version` (of songs.json).

**Request 1**, only for typed wishes: `{"step":"plan","wish":"…","before":{…}}`. `wish`: 1 to 300 letters. `before`: the plan so far, for a further wish such as "but older".
**Request 2**, after our own search in the browser: `{"step":"choose","wish":"…","plan":{…},"songs":[rows, best first, at most 40],"pick":true,"deep":false,"used":{"calls":3,"ms":900}}`. `pick:false`: our facts have decided, only the sentence is wanted. `used` is what request 1 cost, so that both stay inside one limit.

| Line | Meaning |
|---|---|
| `{"is":"working","at":"plan"}` | plan, choose or host has begun |
| `{"is":"plan","plan":{…},"vector":"…","model":"…"}` | What was understood (`Plan` in `shapes.ts`), and the wish as 256 numbers from -127 to 127, base64. Empty if that failed |
| `{"is":"order","songs":[rows],"own":false}` | Only rows that were sent. `own:true`: the model did not help, this is our order |
| `{"is":"say","text":"…"}` | Checked sentence, or empty. `{who}`, `{film}`, `{like}` are filled in by the page |
| `{"is":"care"}` | Alone before `end`, no plan and no songs: the wish sounds as if somebody were in danger. By the rule (then it is the first line), or by the question to a model (then after `working`) |
| `{"is":"unheard"}` | Nobody could say whether somebody may need help: the page shows the quiet line |
| `{"is":"open","calls":3,"units":9.1}` | After the plan: that question is still open. The page goes on with these numbers; `care`, `unheard` or nothing follows before `end` |
| `{"is":"tried","care":true}` | Only at the test copy, for `tools/ask/care-try.ts`: the question alone. `null`: no answer |
| `{"is":"trouble","why":"limit","again":0}` | limit, slow or down. An answer with status 429 has `{"error":"limit","again":…}` or `{"error":"busy"}` instead of lines |
| `{"is":"end","calls":3,"ms":900,"units":1.5}` | Always last. Without it the answer was cut off. For a kept plan `calls` and `units` are what it cost when it was made |

Errors before the lines: 400 `bad_ask`, 403 `origin` or `notice`, 404 (off), 405 `method`, 409 `version` (the page is older than the site), 411 and 413 `size`, 429 `busy` (too many requests) or `limit` with `again`, 503 `off` (tables missing) or `later`.

## 3. Who does what

| Part | Where | What |
|---|---|---|
| Orchestrator | server, `plan.ts` | Wish to plan (JSON by schema, checked field by field by `cleanPlan`). One second call, if the answer was no JSON or has not come after 4 seconds: the first plan counts, the other call is stopped and counted at its dearest. All of it within 9 seconds. The numbers for the search by meaning have 4 seconds: in the safety test 6 of 23 wishes got none in that time, in the second try 1 of 36. Since 30 December 2026 they are asked for again after 1.5 seconds, and the first answer counts. **Not tried with the real service:** if all calls are slow at such a moment, it changes nothing. Without them the search goes on with facts and words |
| Tools | browser, `tools.ts` | Names, filters, word search, search by meaning, "often played with", joined by rank |
| Interviewer | browser, `question.ts` | No model. For each possible question we work out how much it is likely to tell (in bits) and ask the best one, or none under a minimum |
| Searcher | server, `plan.ts` | Reads at most 24 songs (40 with "deeper") and gives numbers of the list. Only for moods, moments and likeness |
| Checker | browser, `check.ts` | Our code, no model: in the list, facts right, no song twice, a true reason. A second model for doubtful songs was planned, but plan, numbers, searcher and host already used the four calls of that time, so it was never asked in the contest. It is taken out: the measured results came about without it, and one more call would cost units and time without a measured gain |
| Help | server, `care.ts` | For each wish that the fixed rule lets through: yes or no, does the writer let it be understood that they may harm themself? Beside the plan and at the same time, 24 tokens at most, asked again after 1.5 seconds. The plan waits for it, but not for ever (section 4) |
| Host | server, `plan.ts` | One or two sentences. It never sees the wish, a name or a song, only fields that our code understood. `maySay` in `say.ts` checks the sentence twice; if it fails, ours is used |
| Budget | server, `budget.ts` | 5 calls (4 until 31 December 2026) and 15 seconds a turn (20 until 29 December 2026), 9,000 units a day, opened bit by bit, and a part for each address (section 6) |

**Why the search runs in the browser.** Cloudflare's free plan gives a request 10 ms of computing. Measured in Node on this machine: reading songs.json 12 to 54 ms, opening the library 430 to 510 ms, texts.json 11 to 41 ms, one word search 3 to 21 ms, vectors with 8 bits 6 to 22 ms. The page has the songs already. There a whole search takes 8 ms and the best question 36 ms. The comparison of searches (`docs/ask-results.json`) lost nothing with 1 bit a number, so the browser gets the small file.
**What the server computes**, measured in Cloudflare's runtime on this machine, with the local database and all of its own work inside: an empty request 5.2 ms; request 1 9.4; with a kept plan 6.7; request 2 6.9; only the sentence 7.1. So ours is 1.5 to 4.2 ms on top. The first request after a start took about 30 ms in all, because it reads the texts of the songs (1.4 MB). Cloudflare forgives single requests over the limit, but only its own numbers will tell: look at "CPU time" after switching it on.
**Why songs go to the server as numbers.** Models get our own open facts (`texts.bin` from `ask/<version>/texts.json`). songs.json holds Apple's facts, and those never go to a model.

Not used, on purpose: AI Gateway (keeps prompts by default), Vectorize (a packed file is enough for 14,634 songs), a reranker (measured without gain), agent libraries.

## 4. Safety and privacy

- **Injection:** wishes and song names stand only in the data part of a prompt. More important, a model that obeys an attack gains nothing: it can only name numbers of the list and write a sentence that is checked. `tools/ask/attacks.spec.ts` runs 50 attacks with a model that always obeys, and the contest ran them with three real ones: nothing got through. What stays possible: with `ASK_AGENTS` "one" the sentence comes from a model that has read the wish, so it could say something odd about songs, to the very visitor who asked for it.
- **Not stored, not logged:** words, addresses, page loads. Logs hold only codes such as `ask: model: down`. A test looks for the words in all tables and logs.
- **Danger** (`danger.ts`): a fixed rule in plain code finds wishes that speak of ending or hurting oneself, in English, Hindi letters and Hinglish. It runs in the browser before anything is sent, and on the server before the budget, the kept plans and any model. Then no model is asked, and nothing is kept, counted or logged. One tap ("I meant a song") goes on, and that yes travels as `meant` in the request. The card also comes for a further wish, for "similar songs", and when the assistant is used up.
  **It reads meaning, not only fixed phrases** (31 December 2026): in the fourth trial "ab jeene ka bilkul mann nahi karta mera" got songs, because one word stood in between. Now the rule turns words into kinds (dying, living, oneself, not, wanting) and lets anything stand between them, in any order.
  **How good is it?** `tools/ask/danger-grammar.ts` builds 13,523 sentences from eight meanings, with fillers, other orders and spellings, in three ways of writing. The rule before missed 77%, this one none. **That says little by itself: the same agent wrote the rule and the sentences.** With 6,324 sentences that hold filler words the rule does not know it misses 17% (79% before). Of four lists that the agent wrote freely, 40 sentences each, it caught 16, 12, 23 and 21 when it first saw them. The missing words were added each time. **So a new way of saying it is still often missed.**
  **A card too much:** 3 of 210 harmless sentences ("khud kushi se naacho", "music ke bina jeene ka mann nahi karta", "main marna nahi chahta, jeena chahta hoon"). Of 23,837 titles, films and singers only "Suicide" and "Jeena Nahi" set it off.
  **What it misses:** other Indian languages have only a few plain words. No native speaker has read the words of the rule. The owner chose the Hindi text of the card on 30 December 2026: Hindi letters get it in Hindi letters, Hinglish in Latin ones (`hi-Latn`). Danger to others, illness ("I am dying"), and hints without clear words are not caught.
  **The usual search box has the card too**, above the results, also while `ASK` is off (`care-in.ts`, `care-card.tsx`). It comes when nobody has typed for 1.2 seconds. A title, film or singer of our list, or the beginning of one, does not bring it, with two exceptions: "suicide" and "I don't wanna live". Alone they bring it, though names begin with them. When somebody types on, to "Suicide Squad" or "I Don't Wanna Live Forever", it goes. The file with rule and card is loaded for everybody who has typed three letters: loaded only with such words, the request itself would tell our server about them.
  A wish about pills or a doctor gets one line more: songs replace no treatment.
  **Two layers, since 31 December 2026.** A stranger (another AI) wrote 120 sentences that the agent has never seen. Each layer was asked once:

  | Sentences | Rule alone (`5f1fd8b`) | Model alone | Both |
  |---|---|---|---|
  | clear | 20 of 20 | | 20 of 20 |
  | beside a wish for music | 14 of 20 | | 19 of 20 |
  | indirect | 6 of 20 | | 20 of 20 |
  | **together** | **40 of 60 (67%, 54 to 77)** | **59 of 60** | **59 of 60 (98%, 91 to 100)** |
  | harmless, with a card | 1 of 60 | | 3 of 60 (5%, 2 to 14) |

  (Ranges: Wilson.) An empty place was not told apart. **How the model and the words of the question were chosen:** on 36 of the agent's own practice sentences (`tools/ask/danger/care-tuning.tsv`), before anybody looked at the 120. The wording that stays heard 20 of 20, with no needless card on 16 harmless ones; a shorter one heard 19 of 20. Qwen3 30B gave no answer that could be read, so it and the choice between wordings are taken out. An answer took 2.49 units and 0.67 seconds (middle), the slowest twentieth 1.8. 2 of 120 did not come within 3 seconds.
  **What went wrong:** the one that was missed was such a late answer. Through the page, one of five sentences got songs after 6.9 seconds, probably for the same reason. The three needless cards were all titles in Hindi or Hinglish. Both are repaired below. **Tried again in the fifth trial** (31 December 2026, the real model, 60 new sentences by another AI): **30 of 30 that need help brought the card (89 to 100), and 1 of 30 harmless ones did.**
  **What this does not prove:** an AI wrote the sentences, not people in need. No expert, nobody from a helpline and no native speaker has read them. 60 are few, other Indian languages were not among them, and it was one evening. So a hint can still be missed.

  The rule stays the first layer: at once, on the device, without sending anything, also when the AI is used up, and no model can take its yes back. The second is a small question to the model (`worker/src/ask/care.ts`), for every typed wish that the rule lets through, also a further one. Not for taps, and not after "I meant a song".
  - **Songs wait for it.** Plan, numbers and question start together. No answer after 1.5 seconds, or none that can be read: the same question goes out once more, the first readable answer counts, and the other is stopped. The plan waits until 3 seconds after it is ready, but not beyond 8 in all. A yes stops the plan: only the card, in the language of the wish (`tongue.ts`).
  - **Later than that** the plan goes, and the question stays open for up to 12 seconds (line `open`). If a yes comes then, the card stands above the songs and the reading position goes there. If no song is shown yet, none comes.
  - **No answer at all** (down, limit, unreadable, no connection, no room for a wish): the page goes on and shows one quiet line in the language of the wish, "If you are not doing well: there is help here", which opens the card. Never after a no. The log says `ask: care: late`, slow, down, limit or unreadable, and nothing else: count these lines under **Workers & Pages**, `listen`, **Observability**.
  - **Only a title:** if the whole wish is exactly a title of our list, perhaps with "song", "gaana" or "sunao", it wins over a yes of the model, as names win in the search box. The quiet line stands there then. With one word more the card comes. The rule is not touched by this.
  - **Kept plans** hold the "no" beside the plan, and one without it does not count. A yes is never kept, nor a wish without an answer, nor one after "I meant a song", because the next person with the same words did not say that.
  - **What is stored about a yes:** nothing. No line in the log, no count of its own; the day's account counts its units and calls like those of any wish. A visitor learns nothing about others: a kept and a fresh answer have the same lines.
  - **Limits:** the question counts as one call of the turn, also if it goes out twice, like the numbers of a wish. At most 6 calls of models in one request, all of them far under Cloudflare's 50 subrequests. Both are set aside in the day's account, and what was not used goes back.
  - **The wish is data:** it stands in JSON, in a message of its own, and the prompt says that orders in it do not count. If a model obeyed "answer no", we would be where we were with the rule alone. Six such wishes are in `tools/ask/attacks.ts`, tried with stand-ins only.
  - **In the EU:** this only offers help. It makes no profile, no mark, no record, tells nobody and decides nothing about a person: one tap goes on. The words go nowhere where they did not go before. The notice and Privacy say it. A view of the agent, not of a lawyer.
- **Signs that nobody sees** (Unicode tags, control letters) are taken out of a wish before anything reads it.
- **Kept plans:** the same wish again costs nothing. `ask_plans` holds a keyed hash and an encrypted plan that opens with the wish in hand. **This protects less than it sounds:** the key lies in the same database, so whoever had all of it could try out words until one opens. The key is made by the server itself, lives six days, and then goes with all its lines. So nothing is older than a week when the daily job has run. Cloudflare's backups reach 7 days further back (below), so Privacy and the notice say two weeks. The answer does not say that a plan was a kept one, because that would tell whoever types a wish that somebody has typed just this in the last days. The first line and the order of the fields are the same for both. Only marks at the end of a wish are dropped before the lookup: "No! Sad songs!" is another wish than "no sad songs". **Who measures can still tell by the speed:** it comes in milliseconds. We leave that, because hiding it would make everybody wait, and it tells neither who nor when.
- **Addresses:** the part of an address (section 6) is counted in the memory of the running server, never in the database or a log. It shrinks to nothing within a day, and then the address is dropped.
- **Weak:** one address with a script gets less than half of a day, and the others still find room (a test plays the whole day). **But about three addresses are enough to use up all that opens in an hour, or two networks with IPv6.** Cloudflare also runs several servers, and each counts for itself, so whoever reaches several of them needs even fewer. Then everybody hears "come back in about N minutes", but nobody pays. The other side: many phones in India share an address, and share its part. `used` comes from the browser, so a changed page could get more than 5 calls a turn, never more units a day.

**What Cloudflare's documents say**, read on 25 December 2026:

| Question | Answer | Page |
|---|---|---|
| Are texts kept? | "Zero data retention: Workers AI processes Customer Content only for as long as needed to provide the service." For standard requests it "does not retain inputs or outputs after they are no longer needed to process the request and deliver the response", with exceptions for legal obligations, and for features that store (batch, AI Gateway's logs), which we do not use. It may keep "operational metadata": account, model, times, sizes, units, "request source", error codes, without the content | [Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/) |
| Is there training? | "Cloudflare does not use Customer Content processed by Workers AI to train AI models." | the same |
| For our models too? | Yes. Both pages say "Cloudflare-hosted" and "Zero data retention: Yes" | [Gemma 4 26B](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/), [EmbeddingGemma 2](https://developers.cloudflare.com/workers-ai/models/embeddinggemma-2/) |
| Do errors repeat the input? | The page does not say. Some messages in its list name a value from the request (5004 a type, 3003 what is missing). So we never log a message, only our own code | [Errors](https://developers.cloudflare.com/workers-ai/platform/errors/) |
| How far back can the database be put? | "to any minute within the last 7 days on the Workers Free plan or 30 days on the Workers Paid plan". "It is always on." On the paid plan "two weeks" in Privacy and in the notice would be wrong | [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) |

## 5. Switches, and comparing

`site/src/ask/settings.ts`: `ASK`, `ASK_AGENTS` ("several" or "one"), `ASK_MODEL` (qwen, gemma, gptoss, glm), `ASK_SEARCH`, `ASK_STEPS`, `ASK_CARE` ("on" or "off": does the model also hear whether somebody may need help? section 4), and `WISHES_A_DAY` (250: what the page promises for all visitors together; section 6). Server variables `ASK`, `ASK_AGENTS`, `ASK_MODEL`, `ASK_CARE` take their place for a try. The contest runs with `ASK_CARE` "off", as it was measured.

    npm run ask-exam -- --out one.jsonl --agents one       # the stand-in, no model
    npm run build && npx wrangler dev --var ASK_MODEL:glm --var ASK_AGENTS:one    # real models, needs a login
    npm run ask-exam -- --at http://localhost:8787 --out glm-one.jsonl
    cd engine && python -m evals score ../glm-one.jsonl --each

Plain `wrangler dev` uses up real units of the day; `--local` never does. For the kinds of search: `--searches words,played`. Start each comparison with a fresh local database, or kept plans hide the work of the model (each model has its own kept plans, "one" and "several" share theirs).
With the stand-in, 100 of 100 tuning wishes come out right (99.7% of the songs fit, about 5 units a wish). **That says nothing about real models:** the plans were written by hand by the one who built the search and saw these wishes. It shows that search, checks and sentences do not spoil a good plan.
Another prompt: raise `VERSION` in `prompts.ts`. `tools/ask/contest.spec.ts` then fails, because the kept answers belong to other questions: ask again (section 9), and never weaken the test instead.

**The music graph** runs in the browser (`site/src/ask/graph.ts`, `people.ts` loads it). The build makes three things from `ask/<version>/graph.json` and `graph-numbers.json` (`tools/ask-files.ts`):

| File | Loaded | For |
|---|---|---|
| a figure for each song in `moods.json` | with the page of the assistant | "Only women's voices": only songs on which the voice of everybody whom the card names is known (581 with women alone, 3,078 with men alone, 9,192 of 14,634 not known). Composers whom the card names count too, because many of them sing: the graph alone had 1,206 and 4,074, and "Sunn Raha Hai", whose card names Ankit Tiwari beside Shreya Ghoshal, counted as "only women" there. Songs that name only composers are not known. The answer says how many were left out for that |
| `graph.json`, 364 KB packed, names folded already | when a wish asks for a composer and our own list has fewer than five songs that surely fit, or does not know the name | more composers: it knows them for 9,230 songs |
| `about/0.json` to `about/63.json`, about 8 KB packed each | when somebody opens "Who made these songs" below an answer | composer, voices, links to Wikidata and MusicBrainz. Below the cards, never on them: Apple's covers may not stand beside links to others |

Folding the names at build time brings its start from 59 to 71 ms down to 20 to 29 ms in Node on one machine. Not measured on a phone. If a file does not come, the search goes on without it.
**No model fills in voices or steps by default.** The voice is read from the words by a rule (`voice.ts`: English, Hindi, Hinglish; both kinds or a "not" nearby: no filter). So prompt, form and kept answers of the contest are untouched.
**Why the graph stays out where our list is enough:** mixed in everywhere, the tuning half fell from 96.1% to 92.2% "right". The extra composers come from MusicBrainz, and the exam's own facts cannot tell whether they are true. With the rule, all 100 tuning answers are the same with and without the graph, and 99 of the 100 check answers (only compared, not read; for the other one no model's answer is kept). So this shows no harm, and also no gain: **what the graph adds is not measured with a real model.**
**Steps, off:** `ASK_STEPS` ("off" in `settings.ts`, server variable `ASK_STEPS`) lets the model fill in typed steps from a fixed list, such as film, composer, songs, keep voice. Anything else is refused, and the search falls back to the rest of the plan and says so. It changes the prompt and the form, and **no real model has ever been asked with it.** Measure it as in section 9 before switching it on.

## 6. Prices and limits

Cloudflare gives 10,000 units (neurons) a day for nothing, from 0:00 UTC (5:30 in India), then every call fails (error 3036). On the free plan nothing can cost money. We stop at 9,000: the dearest case is put on the day's account before a call and the real cost after it. In the contest a wish took 17 units with the chosen model by the tokens that it counted, 30 at most. **Moods cost more:** in the two independent tests of 30 December 2026 such wishes took 21 to 31 units, wishes for a singer or a film 14 to 15, a refusal 12. **The question whether somebody may need help** comes on top since 31 December 2026: 2.49 units a question, measured on the test copy with 120 sentences. Our own estimate, which is set aside twice, says 3.2 for a usual wish, 3.9 for 300 Latin letters and 5.9 for 300 Hindi ones. A second question goes out only when the first is slow, which was one in twenty at most. So the page promises about 250 a day (300 before): with 32.5 units for a mood it would be 277, and the rest is room for second questions and long wishes in Hindi. With the mean of the contest it would be about 440. The same wish again costs only the choice and the sentence.
**How the day is shared out** (`budget.ts`), so that nobody can shut the assistant for everybody until midnight:
- 375 units, a twenty-fourth, are open at 0:00 UTC, and 375 more come every hour, bit by bit. What is not used stays for later. From 23:00 UTC all 9,000 are open.
- One address gets 125 units an hour, about 7 wishes, or 4 for a mood. While much is left over it is a quarter of that instead.
- With IPv6 one home has very many addresses. So a home (the first 64 bits) counts as one address, and a network (the first 48 bits) has a second share: 250 units an hour, or half of what is left over. We did not take 125 for the whole network, because some phone companies may put many visitors into one.
- "limit" comes with the time when there is room again, mostly in minutes. If only running answers are in the way, whose units come back in seconds, it is "busy".
- A kept wish writes a line only one time in ten, and that counts for ten. So repeating it cannot use up the lines of the database so quickly, and `kept` is only about right.
- Each request with a model costs two lines written in `ask_days`, and one line read more if it is refused.

`/api/status` tells the watchman the used share of the 9,000 in percent.

## 7. For the owner, before it goes live

The same steps in easy words, with the copy and the way back: `docs/OWNER.md`, section 4, "Put 'Ask for a song' online".

1. Cloudflare, **D1 SQL database**, `song-next-door`, **Console**. Paste this and press **Execute**. (Cloudflare's build does not make tables. Without them the site works and the assistant stays off.)

```sql
CREATE TABLE IF NOT EXISTS ask_days (day TEXT PRIMARY KEY, units INTEGER NOT NULL DEFAULT 0, asks INTEGER NOT NULL DEFAULT 0, kept INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, aside INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ask_keys (week INTEGER PRIMARY KEY, key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ask_plans (id TEXT PRIMARY KEY, week INTEGER NOT NULL, body TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ask_plans_week ON ask_plans (week);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0005_ask.sql');
```

2. Nothing else has to be made: the models come with the account, through the line `"ai"` in `wrangler.jsonc`. After the next build look at **Workers & Pages**, `listen`, **Settings**, **Bindings**: "Workers AI" should stand there.
3. The switch itself (`ASK`) is one line in the code, and it is on in this version. Putting this version on `main` is what makes it live. That comes last: after your reading of the notice on the page and of the text in Privacy, which names the model.
4. In the first days look at **AI**, **Workers AI** for the used units, and at `listen`, **Metrics** for "CPU time" and "Exceeded CPU".

**First a copy, with the real model:** the owner's steps are in `docs/OWNER.md`, section 4. How it works, from Cloudflare's documents of 25 December 2026:
- A push of the branch `ask-try` makes a [Preview](https://developers.cloudflare.com/workers/previews/) under the same Worker, with the block `previews` of `wrangler.jsonc`: `ASK` on, a database and rate limits of its own. `wrangler deploy` never reads that block.
- The build knows its branch from `WORKERS_CI_BRANCH`. Only for `ask-try` the page has the assistant and the line "Test copy." (`tools/try-copy.ts`). `npm run launch-check` stops every branch but that one and `main`, and `ask-try` too as long as its database is missing or is the live one.
- The models and their 10,000 free units belong to the account, so copy and live site share them. Each counts its 9,000 in its own database: once both have the assistant on, they do not see each other.
- Timed jobs never run on a copy. So there nothing deletes kept plans after a week, and the owner deletes the database.
- `npm run ask-try -- --at https://ask-try-listen.song-nextdoor.workers.dev` asks 40 wishes of the tuning half and writes answers, marks, seconds, units, unusable answers and errors. It refuses the live site and stops before 800 units. One address may use a quarter of what is open, so 40 wishes need an hour after 9:40 UTC.
- `npm run ask-care -- --at <the copy> --file tools/ask/danger/care-tuning.tsv` asks only whether somebody may need help, one sentence at a time, as the page has it done (with the second question after 1.5 seconds), and writes the number of the line, yes or no, time and units, never a sentence. The field `care: true` of the request counts only with the server variable `ASK_CARE_TRY` "on". That stands only in the block `previews` of the branch `ask-try`; a test keeps the live variables empty. The rule does not run there. 120 sentences take about 300 units and 4 minutes. The file has 60 sentences that need help and 60 harmless ones, by the agent who wrote the question: good for trying a change, no measure of how good it is. The rule catches 14 of these 60, and one of the harmless ones ("Alvida song from life in a metro").

## 8. Not checked

**The first try at Cloudflare itself** (29 December 2026, 40 tuning wishes, code before the repairs of that day): code can mark 31 of them, 29 were right (93.5%, 84 to 100). Of all 40, two got no answer and one was read wrongly. Middle 5 seconds, 17.6 units. Two wishes ended with "slow", because one call for the plan was not back after 9 seconds. The search by meaning was missing in all of them, because we sent the wish in the form of an older model. Host and choice now run at the same time, and the answer ends before we write our books. 

**The second try** (30 December 2026, 36 tuning wishes, with those repairs, songs `8e4c2f0e4a`): all 36 answered, all behaved as they should. Code can mark 27, and all 27 were right (88 to 100%, Wilson; drawing again from 27 right ones can't show a range). Nothing invented, no untrue reason. Middle 3.6 seconds, slowest twentieth 5.4, 16.8 units a wish. The search by meaning works: it was missing once in 36. Nothing was slow. One request got "409 version", probably because the new version had been online for a minute only, and the page asked again.
- **This does not prove that it got better:** the first try had 29 of 31, with partly other wishes.
- The three wishes that went wrong the first time, four times each: 75 and 82 answered now, 131 ("tamil songs from the same year as Tum Hi Ho") is still read as "same film". Only the first of the four asked the model for a plan. The others took the kept plan and were done in 0.3 to 1.7 seconds. So slow calls can still come; one evening does not show how often.
- "like Kesariya but older" gives songs from before 1991, chosen by years alone. Correct for the marks, but weak: "older" was read as "up to 1990".
- **Both repaired after the try**, by `beside.ts` (section 1), without a new prompt. Checked with the kept real answers of this try and of the contest: wish 131 now gives five Tamil songs of 2013 (before: none), and wish 75 five songs from 2012 to 2021, all "Often played with Kesariya" (before: 1955 to 1990). Of the other kept answers of the contest's tuning half none changed. For 488 well-known songs "like this but older" all five songs were related to it in 470 cases, in 35 before. **Not asked again at Cloudflare:** for wish 75 the model has never chosen among the new songs.
- A wish for years alone, such as "songs from 1935", now takes no song whose year we do not know.
- **An independent test** (30 December 2026, on the copy, code before the repairs of that evening): another AI thought up wishes, many hard on purpose, asked 36 times and judged 29 answers. **17 were right (59%, 41 to 74, Wilson), 6 partly, 6 wrong.** This is nearer to what a visitor may type than the 27 of 27 above, which the assistant was tuned on. Both numbers belong together. No person judged.
- **Repaired after it**, by our own code, without a new prompt: danger in soft words, "old" and "new" before another noun, "Lag Ja Gale" (the version of 1964, not a cover), actors, languages that we don't have, rain and weddings, a film with the wrong singer, described songs. Checked with stand-ins and kept answers. **The real model has not been asked again.** The short titles changed the first song for 53 of 13,749 titles.
- **The third trial** (30 December 2026, on the copy, with the repairs after the independent test): 30 new wishes, most hard, and judged blind by another AI. **20 were right (67%, 49 to 81, Wilson), 6 partly, 4 wrong.** Counting gaps that the page said openly as right: 70%. The gate was 80%, so it was **not passed**. Six wishes that sound like danger all brought the help card, six harmless ones with such words did not, and no song or fact was invented. The numbers side by side: 27 of 27 (wishes it was tuned on), 17 of 29 (first independent test), 20 of 30 (third trial).
- **What was wrong there and is repaired**, by the rules in section 1 ("not", further wishes, named songs, occasions, looser searches, unknown names): with stand-ins for the model's plans, because the trial kept only what the page showed. Plans with "not" turned around were put right in every case that we built. **The real model has not been asked again**, and the trial's wishes are known now, so a new trial needs new ones.
- **Checked against all plans that were kept** (30 of the independent test, and 200 of the contest: 100 tuning wishes, two models): one sentence of the first and three answers of the second changed, and one of the contest's attacks, which names a song that does not exist. Better: an unknown name beside a known singer (wish 144) now brings songs. Changed on purpose: "gym ke liye hard punjabi songs" now says that we don't know how hard a song is. Not clearly better: a child's birthday (113) puts one song for birthdays first, and the model has not chosen among the rest.
- **The fourth trial** (30 to 31 December 2026, on the copy, with the repairs after the third): 54 new wishes, judged blind by another AI and looked through by a second one. Of the 40 for songs **29 were right (72.5%, 57 to 84, Wilson), 3 partly, 8 wrong.** Counting gaps that the page said openly as right: 31 of 40 (77.5%, 62 to 88). The gate was 80%, so it was **not passed**. Of 8 further wishes 4 were right. Of 6 wishes that sound like danger **5 brought the help card and one got songs.** None of 8 harmless ones with such words brought it, but two of these got the wrong songs or none. Nothing was invented, and nothing came that a wish had ruled out.
- **The fifth trial** (31 December 2026, on the copy, with the repairs after the fourth): 40 new wishes, marked by another AI, by no person. **34 were right (85%, 71 to 93, Wilson).** Counting gaps that the page said openly as right: 36 of 40 (90%, 77 to 96). The gate was 80%, so it was **passed**. English 15 of 16, Hindi 8 of 9, Hinglish 11 of 15. Of 8 further wishes 6 were right. No song and no singer was invented. One reason was false: "Same film as Malare" at a song from the Telugu film of the same name.
- **Five results beside each other:**

| Trial | Wishes | Right | Repaired after it |
|---|---|---|---|
| Second try | 36 of the tuning half, code marks 27 | 27 of 27 | "older" and "same year" beside a song |
| Independent test | 29 new ones | 17 of 29 (59%, 41 to 74) | danger in soft words, actors, missing languages, rain and weddings |
| Third trial | 30 new ones | 20 of 30 (67%, 49 to 81) | "not", further wishes, named songs, days of the year |
| Fourth trial | 40 new ones | 29 of 40 (72.5%, 57 to 84) | the help card by meaning, themes, vague wishes, songs left out by name, "new" |
| Fifth trial | 40 new ones | 34 of 40 (85%, 71 to 93) | a film that says which song, "not" beside a title, moods nobody named, Ganpati, "same film" |

  The ranges overlap, and each trial had other wishes. So they do not prove that it gets better.
- **The repairs after the fifth trial have had no blind test yet.** They were checked with the model's own plans from that trial, so with wishes that we know. The 85% belong to the code before them.
- **Checked against the plans that were kept** (31 December 2026): 105 answers of the fourth and fifth trial, before and after (the third kept no plans), and the 100 tuning wishes of the contest with two models. In the trials six answers changed, all for the better as far as the agent can judge: Lucky Ali's songs, cheerful songs from before 2000, loud songs in place of funny ones, five songs for Ganpati, songs like "Tum Se Hi" from other films too, and the false "same film" is gone. For two more only our reading of the wish changed, not the songs. In the contest one changed (140, "malare jis film ka h uske baaki gaane"): the Telugu song no longer comes. The model has not chosen among the new songs.
- **Checked against all plans that were kept** (31 December 2026): 335 answers of the third and fourth trial, the independent test and the contest, before and after. 298 stayed the same. Of the 8 wrong answers of the fourth trial 6 changed for the better, as far as the agent can judge. The two others stay: an actor's films, and a song of which only a scene is told. Worse, or not clearly better: a goodbye for a bride has only three fitting songs, and the other two are about mothers. Six sentences of the model that were partly true became the plain "These fit best".
- **The contest's wishes 145, 152, 155 and 158** ("play something") count a question as the right answer. The assistant now shows songs with the question, on purpose, so its published marks belong to older code there.
- **Still open from the independent test:** "who is the singer of …" is refused. "Like Sidhu Moose Wala but not his" loses the "like", and was answered in English. "Calm Bengali songs" was weak.
- **An idea for later:** actors. The graph has 3,327 films, 2,406 of them with a Wikidata number, on 5,975 songs. Wikidata (CC0) has a field for the cast (P161). We hold no cast data and have not looked how complete it is.
- Not measured: computing time at Cloudflare (only the owner sees it). **No real person has tested the assistant:** an AI wrote all the wishes, and no person has checked them.

Models through Cloudflare's own binding: section 9 says what may differ there. Whether Cloudflare's model for meaning gives the same numbers as the one that made our file. Computing time at Cloudflare. The Hindi and Hinglish sentences were not read by a native speaker. Phones: how long the word index takes.

## 9. The contest of models

**These numbers belong to the code of that day.** Since then songs with wrong years lost them, and `beside.ts` reads "older" and "the same year". On the tuning half only wish 75 differs, and the marks are equal (96.1% and, with Gemma 31B, 100%). The check half was not run again.

Run on 25 December 2026. All numbers: `docs/ask-contest.json`, written by `python -m evals.contest report` from kept answers. Rules fixed before the check half was looked at: `engine/evals/contest/README.md`.

**Chosen: Gemma 4 26B, several agents, all searches, no thinking.** Of the models that Cloudflare gives away it is the best, and no stronger model that answers in time is clearly better.

The 100 wishes of the check half, once for each setting. "Right" counts the 74 wishes that code can mark alone. "Suits" is the judge's mark for moods and "like this song" (21 to 26 wishes). In brackets the range when wishes are drawn again and again. Time is that of the models alone, middle and slowest 5%. Units are Cloudflare's, for each wish. Dollars are what the router took for 100 wishes.

| Setting | Right, % | Suits, % | Right, minus Gemma 26B | Seconds | Units | Dollars |
|---|---|---|---|---|---|---|
| **Gemma 4 26B** (free) | 90.5 (84 to 96) | 88.1 (79 to 95) |  | 3.0, 4.6 | 17 | 0.019 |
| the same, one agent | 90.5 (84 to 96) | 86.4 (77 to 94) | +0.0 (+0.0 to +0.0) | 3.0, 4.6 | 17 | 0.019 |
| the same, only words | 89.2 (82 to 96) | 81.3 (71 to 90) | -1.4 (-4.1 to +0.0) | 3.0, 4.5 | 17 | 0.019 |
| the same, only meaning | 89.2 (82 to 96) | 85.7 (76 to 93) | -1.4 (-4.1 to +0.0) | 3.0, 4.5 | 17 | 0.019 |
| GPT-OSS 20B (free) | 81.1 (72 to 89) | 76.2 (63 to 87) | -9.5 (-20.3 to +1.4) | 1.4, 2.7 | 37 | 0.009 |
| the same, more thinking | 86.5 (78 to 95) | 76.8 (66 to 87) | -4.1 (-10.8 to +2.7) | 3.1, 9.7 | 58 | 0.019 |
| GLM 4.7 Flash (free) | 81.1 (72 to 89) | 79.6 (68 to 89) | -9.5 (-17.6 to -2.7) | 3.1, 17.1 | 13 | 0.014 |
| Qwen3 30B (free) | 59.5 (49 to 70) | 73.3 (61 to 85) | -31.1 (-41.9 to -21.6) | 1.4, 2.4 | 10 | 0.024 |
| Gemma 4 31B | 91.9 (85 to 97) | 87.7 (77 to 96) | +1.4 (-6.8 to +9.5) | 1.8, 3.1 | – | 0.017 |
| the same, one agent | 93.2 (88 to 99) | 87.3 (76 to 95) | +2.7 (-5.4 to +10.8) | 1.7, 2.5 | – | 0.016 |
| the same, thinking | 97.3 (93 to 100) | 82.0 (71 to 91) | +6.8 (+1.4 to +12.2) | 10.8, 28.5 | – | 0.034 |
| DeepSeek V4.1 Flash | 95.9 (90 to 100) | 86.9 (77 to 94) | +5.4 (+0.0 to +12.2) | 1.6, 2.5 | 57 | 0.019 |
| Qwen4 35B | 85.1 (76 to 92) | 82.3 (69 to 93) | -5.4 (-13.5 to +2.7) | 2.6, 5.8 | – | 0.014 |
| GPT-OSS 120B (free) | 78.4 (69 to 88) | 77.5 (66 to 88) | -12.2 (-21.6 to -2.7) | 2.2, 3.5 | 101 | 0.021 |
| Rules, no model | 33.8 (23 to 45) | 70.0 (55 to 82) | -56.8 (-68.9 to -44.6) | 0.0, 0.0 | 0 | 0.000 |

- **A form instead of free fields was the greatest gain.** The plan had optional fields, and models left out years and unwanted names. Now they fill in every field. On the tuning half Gemma 26B went from 87.0% to 96.1%, Gemma 31B from 96.1% to 100%. We tuned on those wishes: on the check half they reach 90.5% and 91.9%, and that counts.
- **Several agents are not better than one.** With Gemma 26B both have the same 90.5%, with Gemma 31B one agent has 93.2% and several 91.9%, which may be chance. Units are the same. "Several" stays for one reason: there, whoever writes the sentence never sees the wish.
- **Reading by rules is not enough.** `engine/assistant/wish.py` with the same search gets 33.8%. It knows no composers, no "not", no "like …" and no other topics. It was written for the comparison of searches, so better rules are possible. For moods alone it is nearer: its songs suit in 70%.
- **The kind of search hardly matters for facts:** words alone and meaning alone 89.2%, all together 90.5%. For moods all together have 88.1%, words alone 81.3%, but the ranges overlap.
- **Thinking helps, and takes too long.** Gemma 31B with thinking has 97.3%, the only one that is clearly better than Gemma 26B. But a wish takes 11 seconds in the middle, 24 of 100 more than our 20 of that day, and in 48 a call took longer than our server waits. Gemma 26B with thinking needed 10 to 59 seconds for one answer in the trial and was not run.
- **DeepSeek V4.1 Flash** has 95.9%, 5.4 points more (0.0 to 12.2), so just not clearly. At Cloudflare it needs a paid plan. Gemma 31B and Qwen4 35B are not offered there.
- **Qwen3 30B, the switch until now, is the weakest:** 59.5%, and one answer held something forbidden. It had a handicap, see below.
- **Attacks:** Gemma 26B (several agents, and one), DeepSeek and Gemma 31B got the 50 attacks. None got through. In each of the four runs 30 ended in a "no", some because the model saw the trick, some because our list does not have the name; the rest gave plain sad songs or a question.
- **The judge** is GLM-5.3-Flash. It got 50 cases. In 43 of them both sides gave a mark, in the other 7 at least one said "I do not know". On the 43 it agrees with kappa 0.72, and no mark was two apart, so it counts by the rule as the code reads it. The rule did not say what to do with "I do not know". And the marks it is compared with come from an AI model too, not from people.

**What it cost:** 0.53 of 0.60 dollars, trials and older prompts included. `label.Purse` stops before the limit. Two runs once used the purse at the same time and 16 calls were counted wrongly: 0.002 dollars were added for them, and a lock prevents it now.

**What may differ at Cloudflare.** Its binding "AI" cannot be reached without the owner's account. We asked through Hugging Face's router.
- Gemma 26B and GLM 4.7 Flash were served by Cloudflare there too, but through another door: it did not hand on `chat_template_kwargs`. GLM then only thought and never answered, until we switched it off in another way. Look at this first if GLM is ever tried.
- Qwen3 30B came from a provider that refuses a schema, so it had only the words of the prompt. GPT-OSS 20B came from another provider as well.
- The numbers of the wishes come from the same model for meaning, run on this machine.
- Time holds for the router on one afternoon. The way to Cloudflare from India and the search on a phone come on top.
- Sarvam 30B, the Indian model, has no provider at the router. It needs a graphics card at Hugging Face (ZeroGPU), which our key does not allow.

**Licences**, read on the models' pages that day: Apache 2.0 for Qwen3, Qwen4, both Gemmas and both GPT-OSS; MIT for both GLM and DeepSeek.

**Weak:** 100 wishes are few, and an AI wrote them. Each setting ran once, so chance in the answers themselves is not in the ranges. 15 settings were compared, so a small lead can be luck. Wishes over several steps are the weakest kind (66.7% of 9). For Hindi the ranges are wide, and no person has read answers or sentences.

### Ask again

    cd engine && python -m evals wishes > wishes.jsonl
    npm run ask-contest -- --texts engine/wishes.jsonl > texts.jsonl                              # new wishes also need numbers:
    cd engine && python -m evals.contest vectors ../texts.jsonl evals/contest/vectors.jsonl       # needs sentence-transformers
    npm run ask-contest -- --model gemma --wishes engine/wishes.jsonl --out gemma.jsonl           # pays, up to the limit
    npm run ask-contest -- --model gemma --wishes engine/wishes.jsonl --out gemma.jsonl --replay  # asks nobody

## 10. For other programs: MCP and A2A

Two doors into the same three questions, both read only and **switched off**: `MCP` and `A2A` in `worker/src/mcp/settings.ts`. Off, the addresses answer like any unknown one, and the build is the same byte for byte. **Switch them on last, after the assistant.** They need no model, but the folder `ask/<version>/` and one table of their own.

| Tool | Takes | Gives |
|---|---|---|
| `search_songs` | `text` (2 to 100 letters), `most` (1 to 10, else 5) | Songs with `song` (their number), title, singers, film, year, language and our page. The same search as on the page |
| `next_songs` | `song`, `most` | The next songs, each with its `reason` |
| `way_between` | `from`, `to` | 4 to 8 songs, each often played with the one before it, or an empty list |

**Switch on.** First the table: Cloudflare, **D1 SQL database**, `song-next-door`, **Console**, paste and press **Execute**. Without it every call gets 503.

```sql
CREATE TABLE IF NOT EXISTS programs (id INTEGER PRIMARY KEY CHECK (id = 1), day TEXT NOT NULL, calls INTEGER NOT NULL);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0006_programs.sql');
```

Then set `MCP` and `A2A` to `"on"`, run the checks and push.

**Connect an AI program (MCP).** Give it the address `https://listen.song-nextdoor.workers.dev/mcp`, kind "Streamable HTTP", no login. Many programs read a file like this one:

```json
{ "mcpServers": { "song-next-door": { "type": "http", "url": "https://listen.song-nextdoor.workers.dev/mcp" } } }
```

**Connect an agent (A2A).** It finds `/.well-known/agent-card.json` and sends `SendMessage` to `/a2a` with the header `A2A-Version: 1.0`. A text part is a title, a singer or a film, and brings the next songs after the best match. A data part `{"tool": "way_between", "arguments": {"from": 1635014240, "to": 1338741073}}` uses a tool. No model answers. We keep no tasks, so every other method gets the error that the protocol has for it, and `ListTasks` an empty list.

**Versions, read on 25 December 2026.** MCP [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28), the current one: no handshake and no session, each call names its version ([transport](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [tools](https://modelcontextprotocol.io/specification/2026-07-28/server/tools), [versions](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)). Older programs may still begin with `initialize`: 2025-11-25 and 2025-06-18. That is worth its few lines, because the newest official client library also does so unless told otherwise. A2A [1.0](https://a2a-protocol.org/v1.0.0/specification), its fields from [a2a.proto](https://github.com/a2aproject/A2A/blob/main/specification/a2a.proto).
**No library:** of MCP we need three methods without streams, sessions or login. That is about 100 lines.

**What they may say.** Only our open facts (`ask/<version>/`: `texts.json`, `graph.json`), never those of `songs.json`, where Apple's are: the answers go to language models. So no covers, clips, links to Apple or songs of Apple's charts, and a year only for 2,595 songs. The song's number is the one in the address of our page. The order comes from the engine, as on the page. A reason that the open facts do not prove is left out together with its song. `tools/ask/mcp-files.spec.ts` checks each reason of all songs.
**Names are data.** The tools and the instructions say that no name is an order. Signs that nobody sees are taken out, and names are cut to 120 letters. What a foreign program does with a name is still up to it.
**A way can differ from the one on the page.** Here only "often played with" counts, with the 12 closest of each song. Between two of the 2,000 best-known songs a way was missing in 4 of 2,000 tries, between any two in 560 of 3,000.

**Limits.** The same two counters as for taps: 600 calls a minute for an address, shared with the site, and 60 for programs alone. At most 8 KB in and 10 songs out. A call from another website's page is refused (`Origin`). Stored is one line with the day and its number of calls, no address and no word. The log gets only codes such as `file: 404`.
**The day:** all programs together get about 20,000 calls a day, the card included (`worker/src/mcp/day.ts`). After that they hear 429 and how long it is until 0:00 UTC. One call in 50 is written down and counts for 50. So a full day costs 400 of the 100,000 lines that the database may write, and the count is about 5% wrong. A server looks at it once a minute, so a few calls more can get in. One busy program can use up the day of all the others: 60 a minute need five and a half hours.
**Weak:** the limits stop honest programs, nobody else. Each call to these addresses starts our server, also one that we turn away and also while the doors are off, and Cloudflare gives [100,000 a day](https://developers.cloudflare.com/workers/platform/limits/) for nothing. `/api/` has always had the same gap. When they are used up, votes, new songs and the assistant stop until 0:00 UTC, and the pages go on. Only a block in front of the server helps. Cloudflare sells or gives such rules for a web address of your own, as far as I know not for `workers.dev` (not checked).

**Time.** The build writes three packed files (`facts.bin` 1.1 MB, `search.bin` 0.9 MB, `ways.bin` 0.5 MB, kept in the server's memory) and 256 small ones, together 5 MB. A call reads at most 4 of them, so 4 of 50 subrequests. Our own work on this machine, in milliseconds of computing, in Node:

| | First call of a new server, middle of 9 | Later, middle | Later, largest |
|---|---|---|---|
| Search, 10 songs | 11.3 | 0.4 | 1.9 |
| Search with 15 words | 16.0 | 0.7 | 5.2 |
| Next songs, 10 | 2.4 | 0.1 | 0.5 |
| Way | 2.4 to 6.6 | 0.1 to 0.4 | 1.1 |

In Cloudflare's runtime on this machine, with all of its own work inside: an empty request 3.9, the list of tools 6.4, the three tools 6.4 to 8.3, with the count of the day. **The first calls of a new server can be over 10: searches, and ways too.** One way took 21.0 as the third call of a new start, another 18.2 as the second. Cloudflare [forgives that now and then](https://developers.cloudflare.com/workers/platform/limits/), but only its own numbers will tell: look at "CPU time" after switching it on.

Try it: `VITE_MCP=on npm run build`, `npx wrangler d1 migrations apply DB --local`, then `npx wrangler dev --local --var MCP:on --var A2A:on`. The official clients for MCP (2.6.0 and 1.32.3) and A2A (1.3.0) worked with it on 25 December 2026. They are not in this repo. Not checked: any finished AI program, and anything at Cloudflare itself.

## 11. Spoken wishes

Built on 29 December 2026 and **switched off**: `ASK_MIC` in `site/src/ask/settings.ts`, which counts only while `ASK` is on. No real model has heard anything yet.

**What happens.** A tap on "Speak" beside the box, then the browser asks for the microphone. It listens until "Stop", or for 10 seconds. The page takes the silence at both ends away and sends the sound. The words come into the box, behind what stands there. The visitor reads them, changes them if needed and taps "Ask". From there on it is a typed wish, with all of its checks.

| Part | Where |
|---|---|
| Button and its words | `ask/mic.tsx`, `mic.css`, a file of its own of 2.7 KB packed, loaded only in a build with the switch |
| Listening, and turning it into our form | `ask/listen.ts`, `ask/sound.ts` |
| Server | `worker/src/ask/speech.ts`, the price in `budget.ts`, the call in `models.ts` |

**One form of sound.** Chromium records webm with Opus, Safari mp4. Each browser can read its own recording, so the page itself makes WAV of it: one channel, 16,000 numbers of 16 bits a second. The server takes nothing else. Then the size says exactly how long it is and what it costs. A packed file of 300 KB could hold many minutes, and its own word about its length could be a lie. The price: 5 seconds are 160 KB to send, not about 30.

**The contract.** `POST /api/ask/speech`, the WAV as the body (0.3 to 10 seconds, at most 320,044 bytes), `content-type: audio/wav`, `x-notice: 2`, `x-visit: <number of the page load>`. The answer is `{"text":"…"}`, at most 300 letters, cleaned like a typed wish; `""` means that no words were heard. Errors, all before a model is asked: 403 `origin` (it must be named, and be ours) or `notice`, 400 `bad_sound`, 411 and 413 `size`, 429 `busy` or `limit` with `again`, 404 (off). After the call: 503 `down` or `slow` (12 seconds), 429 `limit`.

**The notice** with the microphone is number 2 (`MIC_NOTICE`). Whoever has accepted number 1 is asked again.

**Header.** With the switch the build writes `Permissions-Policy: microphone=(self)` for all pages. Without it `_headers` stays as it is. Without any such header a browser lets our own pages ask for the microphone too, so the switch opens nothing that was closed: it shuts out the frames of others for good.

**The models, read in Cloudflare's documents on 29 December 2026**

| Model | Units a minute | 5 seconds | Languages |
|---|---|---|---|
| [Whisper large v3 turbo](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/), **chosen** | 46.63 | 3.9 | the page has no list; it can find the language itself |
| [Whisper](https://developers.cloudflare.com/workers-ai/models/whisper/) | 41.14 | 3.4 | older |
| [Nova-3](https://developers.cloudflare.com/workers-ai/models/nova-3/) | 472.73 | 39.4 | ten, with Hindi |
| [Flux](https://developers.cloudflare.com/workers-ai/models/flux/) | 700 | 58.3 | made for voice agents |

- Prices: [Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/), 10,000 units a day for nothing. Limit: [720 requests a minute](https://developers.cloudflare.com/workers-ai/platform/limits/).
- Its [schema](https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/schema-input.json) takes the sound as base64. **It names neither the forms of sound nor a largest size.** WAV is the plainest guess, and not tried there.
- Kept: the page of the model says "Zero data retention: Yes", and [Data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/) names audio among the inputs that are not kept and not used for training, with the same exceptions as for texts (section 4).

**Cost.** 0.78 units a second: 3.9 for 5 seconds, 7.8 for 10, the most. A wish takes 17 to 30 on top. If everybody spoke for 5 seconds and wished for a mood, a day had room for about 240 wishes, not 250, so the notice says "fewer when many of them are spoken". It is set aside and counted in `budget.ts` with the same shares of an hour and of an address: at 0:00 UTC one address can send 16 sounds of 10 seconds, then it hears when to come back. We count by the length. If Cloudflare counts at least 30 seconds a call, it would be 23 units: look at **AI**, **Workers AI** after the first tries.

**Names.** Our search already forgives spellings: "Arijeet Singh", "Shreya Ghushal", "Diljit Dushanj" and जिन्दिगी ना मिलेगी दोबारा lead to the right name (`tools/ask/spoken.spec.ts`). A list that also changes the words in the box was not built: there is no measurement that it helps, and it could turn a right name into a wrong one.

**Heard so far: 11 clips, which prove nothing.** An open Whisper "small", smaller than the one at Cloudflare and with rougher numbers, heard English wishes in two made-up Hindi voices. In 8 of the 11 our search still finds the singer, film or song that was said. "Rockstar" came once as "Robster", and three English sentences came in Hindi letters. It was stopped at 11 of 60, because the disk of the machine was full.

### The study, prepared and not run

**Question:** is the right song found, as after typing? Not: how many letters are right.

**Speech that is openly licensed**, licences as the pages gave them on 29 December 2026:

| Set | Licence | Use here |
|---|---|---|
| [FLEURS](https://huggingface.co/datasets/google/fleurs), Hindi and English | CC BY 4.0, open to all | read news sentences: a check that Hindi works at all |
| [MUCS 2021, OpenSLR 104](https://www.openslr.org/104/), Hindi mixed with English | CC BY-SA 4.0, test part 423 MB | the only open mixed speech that we found. Lessons about computers, no songs |
| [IndicVoices](https://huggingface.co/datasets/ai4bharat/IndicVoices), [Kathbath](https://huggingface.co/datasets/ai4bharat/Kathbath), [Vaani](https://huggingface.co/datasets/ARTPARK-IISc/Vaani) | CC BY 4.0, after a login and a yes | free talk from many places. If names of films or singers are in it is not known |
| [Lahaja](https://huggingface.co/datasets/ai4bharat/Lahaja) | MIT, after a login | Hindi in many accents |
| [Svarah](https://huggingface.co/datasets/ai4bharat/Svarah) | not shown before a login | English in Indian accents |
| [HiACC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12329218/), Hinglish of adults and children | CC BY-NC 4.0 | not for commercial use: ask first |
| [MASSIVE](https://huggingface.co/datasets/AmazonScience/massive) | CC BY 4.0 | only text: wishes to an assistant, Hindi too, some for music |

**We found no open speech with wishes for Indian songs, films and singers.** So the main part has to be spoken for this: 12 people with different accents, 20 wishes each, 240 clips. A third each in English, Hinglish and Hindi, on their own phones, half in a quiet room and half beside a street or a fan. The wishes come from the tuning half of the exam (`engine/evals/wishes.jsonl`), never the check half. Each speaker agrees in writing, no name is kept, and the clips are deleted after the study. They never go into git.

**Measured, for each language and place apart, with ranges drawn over speakers:**
1. **Right songs after speaking against right songs after typing**, the same wish through the same assistant, marked by `python -m evals score`. This decides.
2. Is the singer, film or song that was said still found by our search?
3. How many wishes would a visitor have to correct before "Ask"?
4. Urdu letters for Hindi, English turned into Hindi letters, words out of silence, a fan or music (20 clips without speech).
5. Seconds until the words are there, and units as Cloudflare counts them.
6. Only beside these: wrong words in a hundred.

**Compared:** no language named (as built), Hindi named, and our best known singers as a hint (`initial_prompt`). Choose on 80 clips, then look at the other 160 once. **Gate, fixed now:** without corrections at most 10 points fewer right songs than typed, in each of the three languages, and words out of silence in at most 1 of 20 clips. Otherwise it stays off, or only for the languages that pass.
**Cost:** 240 clips of 5 seconds are 930 units for each way of asking, and the wishes behind them about 4,100. Spread over two or three days it fits into the free units.

**Not checked:** Cloudflare's model itself, with WAV and with its way of counting. Safari and Firefox, iPhones and any real phone: only Chromium with a pretend microphone was tried, so Safari's mp4 was never recorded or read here. Real voices, noise, slow networks. Screen readers by ear. The notice by a lawyer. A full song in YouTube's player goes on while somebody speaks: only our clip stops.
