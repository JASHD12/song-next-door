# What only you can do

The agent does everything else. Never give it a password: every login below happens in your own browser.

**Where things stand on 25 December 2026.** The website is online at https://listen.song-nextdoor.workers.dev, without full songs, with the new design and five more ways to find a song. The watchman waits for its tables (section 4). The phone app is built, without songs by artists. Nobody has gone through either on a real phone.

**What to do next, in this order**
1. Paste the three lines for the watchman, if you have not yet (section 4).
2. Judge the picks (section 1), and try the site on real phones (section 5).
3. Decide the questions in section 10.
4. Get the Google key and make the list of videos (section 9), if you want full songs. Without it "Full song" opens the other music apps.
5. Try the app on a cheap Android phone (section 8). The file for it is made. This needs nothing from the steps before.

## 1. Judge the picks: 30 minutes
Judge the picks after 20 Hindi songs: on the page "Song taste test" that came with this folder, which counts for you, or on paper with `docs/TASTE-TEST.md`. Both hold the same songs. Ask a friend each for Punjabi and for Tamil or Telugu. If the Hindi part fails, do not invite anybody yet: nice pages will not save weak picks.

## 2. Try it on your computer: 5 minutes
You need [Node](https://nodejs.org) 22.19 or newer. In this folder:

```bash
npm ci
```

```bash
npm run dev
```

On Windows, if PowerShell answers that running scripts is disabled, type this once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

Then open http://localhost:8787. Covers and clips come from the real Apple. Like a song, make a list, and press the key ? to see all keys.

If you want changes, give an agent the whole folder and this message:

> Read HANDOVER.md and AGENTS.md. The site is built. I want you to change this: …

### Or look at the test copy, without installing anything
It is at https://jashd12.github.io/song-next-door/ and works on your phone and your computer. New things come there first.

Anybody who knows the address can open it. Search engines are asked to stay out. It has no new songs from Apple's charts, no full songs and no counting, because GitHub Pages cannot run our server. Changes come to it only when an agent builds it (`npm run build-pages`) and pushes the files to the branch `gh-pages`. To take it down, delete that branch or switch Pages off in [its settings](https://github.com/JASHD12/song-next-door/settings/pages).

## 3. For a site that is online
- **The public contact is set:** the [Issues page](https://github.com/JASHD12/song-next-door/issues) of the public repo. Look there now and then. People need a free GitHub account to write, and everybody can read it. If you prefer a mailbox, make one only for this and put it into `CONTACT` in `site/src/settings.ts`.
- **Keep the zip.** It holds the only copy of `data/`, the cleaned listening data, which is not on GitHub. The website runs without it, but new picks need it.
- **Sign up with [MetaBrainz](https://metabrainz.org/supporters/account-type)**, who publish the listening data. Choose "Commercial", then the tier "Non-profit Organizations". It costs nothing and is meant for "authors of open-source software using our data". This code is public under the MIT licence, so it fits.
- **The name.** Search "song next door" in the [trademark register](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/): choose "Wordmark" and "Contains", then classes 9, 41 and 42. I found no clash on the web, but I did not search the register. A spare name is "Song After This". The name is stored in `site/src/settings.ts`, in the six `.html` files of `site/`, and in `site/public/manifest.webmanifest`.

## 4. Going online: 15 minutes
**Done on 25 December 2026, without full songs.** The steps stay here for the second way, and for somebody who puts up a copy. If your database is older than the watchman, only [its lines](#the-watchmans-tables-2-minutes) are missing.

There are two ways, and steps 1 to 4 are the same for both.
- **Without full songs:** Cloudflare fetches the code from GitHub by itself (step 5). You need no key or card for this, and nothing on your computer.
- **With full songs: from your own computer, not from GitHub** (step 6). The list of videos may not lie on GitHub, so a build from there would have no full songs. Make the list first (section 9).

You can begin with the first way and change to the second later.

1. Make a free account at [Cloudflare](https://dash.cloudflare.com/sign-up) and confirm your email.
2. Open **Workers & Pages**. Next to **Your subdomain**, select **Change** and choose a name. Everybody can see it, and the suggested one may contain part of your email address.
3. Open **D1 SQL database**, then **Create Database**: name `song-next-door`, location Asia-Pacific. Open its **Console**, paste this and select **Execute**:

```sql
CREATE TABLE events (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('like', 'skip', 'clip', 'open')), from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, card INTEGER NOT NULL CHECK (card BETWEEN 1 AND 5), src TEXT NOT NULL CHECK (src IN ('engine', 'new', 'popular')), version TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, to_id, kind));
CREATE INDEX events_at ON events (at);
CREATE TABLE new_songs (id INTEGER PRIMARY KEY, title TEXT NOT NULL, credit TEXT NOT NULL, album TEXT NOT NULL, year INTEGER NOT NULL, genre TEXT NOT NULL, explicit INTEGER NOT NULL, place INTEGER NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE INDEX new_songs_last ON new_songs (last_seen);
CREATE TABLE chart_songs (chart TEXT NOT NULL, id INTEGER NOT NULL, title TEXT NOT NULL, credit TEXT NOT NULL, album TEXT NOT NULL, year INTEGER NOT NULL, genre TEXT NOT NULL, explicit INTEGER NOT NULL, place INTEGER NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY (chart, id));
CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);
CREATE TABLE wrong_videos (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, song_id INTEGER NOT NULL, video TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, song_id, video));
CREATE INDEX wrong_videos_at ON wrong_videos (at);
CREATE TABLE IF NOT EXISTS jobs (name TEXT PRIMARY KEY, first INTEGER NOT NULL, tried INTEGER NOT NULL, good INTEGER NOT NULL, error TEXT NOT NULL, wrote INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS hours (hour INTEGER PRIMARY KEY, votes INTEGER NOT NULL, reports INTEGER NOT NULL);
INSERT INTO d1_migrations (name) VALUES ('0001_start.sql'), ('0002_wrong_videos.sql'), ('0003_language_charts.sql'), ('0004_watchman.sql');
```

4. Give the agent the **database ID** and the name from step 2. Neither is secret. The agent puts the ID into `wrangler.jsonc` and `https://listen.<name>.workers.dev` into `ADDRESS` in `site/src/settings.ts`, runs all tests and pushes to GitHub.
5. **Without full songs.** Open **Workers & Pages**, **Create application**, **GitHub**, and choose only this repo. Fill in:

| Field | Value |
|---|---|
| Worker name | `listen`, the same as `name` in `wrangler.jsonc` |
| Build command | `npm run launch-check && npm run build` |
| Deploy command | `npx wrangler deploy` |

Then select **Save and Deploy**. The site is at the address from step 4.

**From then on, every push to `main` goes live by itself.** So all checks must pass before each push.

6. **With full songs,** or if Cloudflare refuses to build (it does that with some new accounts): on your computer, in the project folder, with the newest code. If you did step 5 before, first open the Worker, **Settings**, **Build**, and disconnect the repo. Then, once:

```bash
npm ci
```

```bash
npx playwright install chromium
```

The second line fetches the browser for the tests. Type it again when a test says that Chromium is missing: a new version of the test tools may need a newer one.

```bash
npx wrangler login
```

And this now, and each time you want to put something new online. It runs all tests first, so it takes a while. If one fails, nothing goes online:

```bash
npm run deploy
```

### The watchman's tables: 2 minutes
The watchman looks at the site every three hours and writes one report among the [issues](https://github.com/JASHD12/song-next-door/issues) when something is wrong. It needs two small tables. Paste them before or after the new code goes online, the order does not matter: Cloudflare, **D1 SQL database**, `song-next-door`, **Console**, then **Execute**:

```sql
CREATE TABLE IF NOT EXISTS jobs (name TEXT PRIMARY KEY, first INTEGER NOT NULL, tried INTEGER NOT NULL, good INTEGER NOT NULL, error TEXT NOT NULL, wrote INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS hours (hour INTEGER PRIMARY KEY, votes INTEGER NOT NULL, reports INTEGER NOT NULL);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0004_watchman.sql');
```

### Try "Ask for a song" on a copy: 10 minutes
The assistant was asked at Cloudflare twice, on 29 and 30 December 2026 (`docs/AI.md`, section 8). This is for another try. If the copy and its database are still there, begin with step 8. This makes a copy of the site at an address of its own, with the assistant on. The live site stays as it is. It costs nothing: on the free plan Cloudflare stops when the free units of the day are used up. Never give anybody a password, a key or a token for this. Nobody needs one.

**Part 1: you prepare, about 6 minutes**

1. Open [Cloudflare](https://dash.cloudflare.com), then **D1 SQL database**, then **Create Database**. Name: `song-next-door-try`. Select **Create**. *It worked when you see the page of the new database with this name at the top.*
2. On that page open **Console**. Look at the name once more: it must end in `-try`. Paste all of this and select **Execute**. *It worked when no red message comes.*

```sql
CREATE TABLE events (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('like', 'skip', 'clip', 'open')), from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, card INTEGER NOT NULL CHECK (card BETWEEN 1 AND 5), src TEXT NOT NULL CHECK (src IN ('engine', 'new', 'popular')), version TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, to_id, kind));
CREATE INDEX events_at ON events (at);
CREATE TABLE new_songs (id INTEGER PRIMARY KEY, title TEXT NOT NULL, credit TEXT NOT NULL, album TEXT NOT NULL, year INTEGER NOT NULL, genre TEXT NOT NULL, explicit INTEGER NOT NULL, place INTEGER NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE INDEX new_songs_last ON new_songs (last_seen);
CREATE TABLE wrong_videos (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, song_id INTEGER NOT NULL, video TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, song_id, video));
CREATE INDEX wrong_videos_at ON wrong_videos (at);
CREATE TABLE chart_songs (chart TEXT NOT NULL, id INTEGER NOT NULL, title TEXT NOT NULL, credit TEXT NOT NULL, album TEXT NOT NULL, year INTEGER NOT NULL, genre TEXT NOT NULL, explicit INTEGER NOT NULL, place INTEGER NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL, PRIMARY KEY (chart, id));
CREATE TABLE IF NOT EXISTS jobs (name TEXT PRIMARY KEY, first INTEGER NOT NULL, tried INTEGER NOT NULL, good INTEGER NOT NULL, error TEXT NOT NULL, wrote INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS hours (hour INTEGER PRIMARY KEY, votes INTEGER NOT NULL, reports INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ask_days (day TEXT PRIMARY KEY, units INTEGER NOT NULL DEFAULT 0, asks INTEGER NOT NULL DEFAULT 0, kept INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, aside INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ask_keys (week INTEGER PRIMARY KEY, key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ask_plans (id TEXT PRIMARY KEY, week INTEGER NOT NULL, body TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ask_plans_week ON ask_plans (week);
CREATE TABLE IF NOT EXISTS programs (id INTEGER PRIMARY KEY CHECK (id = 1), day TEXT NOT NULL, calls INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS tries (id INTEGER PRIMARY KEY, hour INTEGER NOT NULL, part INTEGER NOT NULL CHECK (part BETWEEN 0 AND 63), from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, card INTEGER NOT NULL CHECK (card BETWEEN 2 AND 5), arm TEXT NOT NULL CHECK (arm IN ('draw', 'today', 'new')), chance INTEGER NOT NULL CHECK (chance BETWEEN 1 AND 1000), step INTEGER NOT NULL, version TEXT NOT NULL, liked INTEGER NOT NULL CHECK (liked IN (0, 1)));
CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);
INSERT INTO d1_migrations (name) VALUES ('0001_start.sql'), ('0002_wrong_videos.sql'), ('0003_language_charts.sql'), ('0004_watchman.sql'), ('0005_ask.sql'), ('0006_programs.sql'), ('0007_learning.sql');
```

3. Go back to the list under **D1 SQL database**. Copy the **ID** of `song-next-door-try`, 36 letters and digits with dashes. It is not a secret.
4. Open **Workers & Pages**, then `listen`, then the tab **Domains**. Under **Worker URL** turn on **Preview**. Do not touch the other switch, that is the live site. *It worked when the switch beside Preview is on.*
5. In `listen` open **Settings**, then **Build**. If you see a box **Set up Worker Previews**, select **Set up** and then **Switch to Worker Previews**. It cannot be undone, and it does not change the live site. No box is fine too.
6. In the same place look at **Preview command**. It must say `npx wrangler preview`. If it says anything else, stop here and tell the agent.
7. Under **Branch control** tick **Enable Preview Builds** and save. The production branch stays `main`. *It worked when the tick is still there after you load the page again.*
8. Send the agent this, with your ID: *"The database for the try is made, its ID is … . Preview builds are on. Put the branch ask-try online."*

The agent puts the ID into the code, tests it and pushes the branch. The copy is there about 5 minutes later.

**Part 2: you look, about 4 minutes**

9. In `listen` open **Previews**, then `ask-try`, and open its address. It should be https://ask-try-listen.song-nextdoor.workers.dev . *It worked when "Test copy." stands at the very top.* If it does not stand there, you are on the live site.
10. Tap the search, then **Ask for a song**. Read the notice and say yes. Ask for something, such as "sad songs from old Hindi films". *It worked when songs come with a sentence above or below them.*
11. Go back to **Settings**, **Build**, **Branch control** and take the tick from **Enable Preview Builds** again. The copy stays online. Without this, every push of any other branch starts a build that ends in red.
12. Tell the agent: *"The copy works, run the try."* It asks 36 wishes, which uses at most 800 of the 10,000 free units of the day. That needs an hour after 15:10 in India, because the server gives out its units bit by bit.
13. When the agent is done, open **Previews**, `ask-try`, **Metrics**, and tell it the numbers beside **CPU time**. The free plan allows 10 milliseconds for each request.

Anybody who knows the address can open the copy. Search engines are told to stay out. A stranger could use up the free units of the day, but cannot cost you money and cannot reach the live site. Cloudflare can also put a login before it (**Access**), but its setup asks for payment details even on the free plan, and then the agent could not run the try. So we leave it open, for a few days only.

**Take it all away again: 2 minutes. Do it within 6 days.** The live site deletes kept wishes after a week by a timed job. Such jobs do not run on a copy, so there you delete them yourself:

1. `listen`, **Settings**, **Build**, **Branch control**: **Enable Preview Builds** has no tick.
2. `listen`, **Domains**, **Worker URL**: turn **Preview** off. *It worked when the address of the copy shows no site any more.* The live site stays on.
3. **D1 SQL database**, `song-next-door-try`, **Settings**, **Delete**. Look at the name twice: it must end in `-try`. Type it to confirm. *It worked when only `song-next-door` is left in the list.*
4. Tell the agent: *"The copy is gone, delete the branch ask-try."*

The name `ask-try` may stay in the list under **Previews**. Without address and database it does nothing. If the page offers to delete it, do that.

### Put "Ask for a song" online: 10 minutes
The version for the live site is ready in the branch `ask-fix`: that of `ask-live`, repaired after two tests. Nothing goes online until you say so. No real person has tested the assistant yet, only our own tests with wishes that an AI wrote. So try it yourself first.

**Before you say yes**

1. **Read the notice and the page Privacy.** The agent has pictures of both. They say that people talk to an AI, which model it is, where the words go, and that there is room for about 250 wishes a day for everybody (300 until 31 December 2026: each wish now also asks the AI whether somebody may need help, and that costs units). Look at the help card too (question 11b in section 10).
2. **Read the computing time.** Cloudflare, **Workers & Pages**, `listen`, **Previews**, `ask-try`, **Metrics**. Look for **CPU time** and tell the agent the numbers. *Under 10 milliseconds is good.* If it is more, wait and ask the agent. Do this before step 4, because the numbers belong to the copy.
3. **Make the tables.** Cloudflare, **D1 SQL database**, `song-next-door` (the one **without** `-try`), **Console**. Paste this and select **Execute**. *It worked when no red message comes.* It changes nothing that is there already, and you may paste it twice.

```sql
CREATE TABLE IF NOT EXISTS ask_days (day TEXT PRIMARY KEY, units INTEGER NOT NULL DEFAULT 0, asks INTEGER NOT NULL DEFAULT 0, kept INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0, aside INTEGER NOT NULL DEFAULT 0, last INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ask_keys (week INTEGER PRIMARY KEY, key TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ask_plans (id TEXT PRIMARY KEY, week INTEGER NOT NULL, body TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ask_plans_week ON ask_plans (week);
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0005_ask.sql');
```

4. **Take the test copy away, and its database too,** before the assistant goes online, and by 4 January 2027 at the latest. The steps are just above, under "Take it all away again". Do not skip this: copy and live site share the same 10,000 free units of a day and do not see each other. So whoever uses the copy can close the live assistant until 5:30 in the morning in India.
5. **Tell the agent:** *"The tables are made, the copy is gone. Put Ask for a song online."*

**After it is online**

6. Open the site on your phone and tap **Ask for a song** below the search. Read the notice, say yes, and ask for something. *It worked when songs come with a sentence.* If it says "The AI is not available right now", step 3 did not work, or Cloudflare has a fault.
7. On the next two days look at `listen`, **Metrics**: **CPU time** and **Exceeded CPU**. And at **AI**, **Workers AI**: the units of the day. It costs nothing: at 10,000 units Cloudflare stops, and we stop at 9,000.

**The way back.** Tell the agent: *"Switch Ask for a song off."* That is one line, `ASK = "off"` in `site/src/ask/settings.ts`. The site is without it a few minutes after the push. The tables may stay. If it must be quicker: `listen`, **Deployments**, and go back to the version before.

### Why are there no chart songs? 2 minutes
Cloudflare, **Workers & Pages**, `listen`, **Logs** (or **Observability**), the last 24 hours. Search for `chart`:
- `chart ta: kept yesterday's list: itunes.apple.com answered 403` (or 429): Apple refuses Cloudflare's machines. There is nothing to repair, and the site works without these songs.
- `no such table`: the lines above, or those of step 3, are missing.
- `Exceeded CPU`: tell the agent, the job must become smaller.
- No line with `chart` at all: the job does not run. Under **Settings**, **Trigger Events**, `23 * * * *` must stand there. If not, start the last build again.

Do not trust a green "Success" beside the job: it is green also when Apple refuses.

### Chart songs
Apple refuses our server its charts by language, so the visitor's browser reads them now. Nothing to do for you. The Top 100 still comes over our server, at 21:23 UTC (2:53 at night in India): `/api/status` shows under `top` if that works. It did on 29 December 2026.

## 5. Try it on real phones: 15 minutes
On a cheap Android phone and on an iPhone. Write down what looks wrong, with the name of the phone:
- Search in Hindi script. Search for a singer and a film.
- Play a clip, then another one. While it plays, open ⋯: the clip must stop.
- Open a song in two music apps.
- Skip twice and like once. The page asks "Keep this on your phone?" Say yes, close the browser, and look if the like is still there under "Your songs".
- Make a list, and share it and a song on WhatsApp. A song should show its title and the next ones. Open both there.
- "Save a copy" under "Your songs", then "Bring back a copy". On an iPhone look if the file really arrives.
- "Your songs in numbers" needs ten songs. Share the picture.
- Put the site on the home screen.
- Make the phone's letters very large, and go through the site once.

**With full songs also:**
- Play one. On an iPhone the first song may need a tap on the video itself.
- "Play all" on a list, and let three songs pass. Start a radio. Set the sleep timer.
- Open "Up next" and press the phone's own Back: only the panel should close.
- Open the site in a second tab and play there: the first tab must fall silent.
- Switch the screen off and on again. No new song may begin while it is off.

If you know somebody who uses a screen reader, ask them to find a song, like it and play it.

The new design has these to try:
- Open a card's song and go Back: the same five songs must be there. Tap a reason: it is explained.
- "Copy my songs to another device" under "Your songs": scan the code with the other phone.
- Make a mix, a way from one song to another, and look at "Ten for today".

## 6. First visitors
Share it with friends and in your own groups. The comparison needs 900 ratings: about 240 visitors who rate four or five cards each. Then, on your computer and after `npx wrangler login`:

```bash
npm run report
```

Look at 900 ratings. If it says "No clear difference", look once more at 1,800, and then stop. Until then, say nothing in public about how much people like the picks.

## 7. Later
- **Full songs on the page** are switched off until there is a list of videos. Section 9 says how to make it. Until then "Full song" opens the other music apps.
- **Your listeners can take their songs along:** a shared list by link, "Copy my songs to another device" by code or link, "Save a copy" as a file, and every list as text or as a table for other apps. "Bring your songs" takes lists from other apps. We never see any of it, so nobody can bring back what a listener has deleted.
- **Apple objects?** From your own computer: `npm run deploy-without-clips`. If Cloudflare builds from GitHub, open the Worker, **Settings**, **Build**, **Build variables and secrets**. Add `VITE_CLIPS` with the value `off`, and retry the last build. All clips and covers are gone when it is done. To bring them back, delete that variable. Then answer Apple.
- **YouTube objects?** From your own computer: `npm run deploy-without-full-songs`. Its player is gone, and every word about it. Picks, clips and lists stay. Then answer YouTube.
- **Google.** The song pages ask search engines to stay out until the site has its own address. With a `.com` (about $11 a year at Cloudflare) the agent can open the first 1,500. See section 10 of `HANDOVER.md`.
- **Fresh data** every few months: the agent runs the steps listed in `engine/nextsong/__main__.py`. About two hours, 12 GB of downloads, 16 GB of memory.
- **The public repo:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.
- **Other AI programs may ask our songs (MCP and A2A):** built and switched off. The switches are `MCP` and `A2A` in `worker/src/mcp/settings.ts`. Tell an agent to set them to `"on"`, last, when the assistant has run well for a while. A table comes first. That and how to connect a program: `docs/AI.md`, section 10.

## 8. The phone app
The app is built, without full songs by artists. It ran in two pretend phones, Android 7 and Android 16. Nobody has seen it on a real phone yet. Two files say how it goes on: `app/README.md` how to build and run it, `app/store/release.md` the way into Google Play, step by step.

**The best next step is the app on a cheap Android phone.** The file for it is `song-next-door.apk`, 24 MB, for Android 7 or newer (below). If you want an agent beside you who also reads the phone's own messages, give it the whole folder on a computer with Android Studio, and this message:

> Read HANDOVER.md, AGENTS.md, HANDOVER-APP.md and app/README.md. Make a test build of the app and put it on the phone that is connected to this computer. Then do the tests by hand that are open in section 12 of HANDOVER-APP.md, together with me. Spend no money, publish nothing and write to nobody. At the end, tell me what works and what you did not check.

**Your tasks, in this order**

| Task | Cost | Needed for |
|---|---|---|
| Try the test app on a cheap Android phone (below) | ₹0 | Everything after it |
| Make a mailbox only for this project | ₹0 | The accounts, the support page |
| Look for "Song Next Door" in the Play Store and the App Store, and in the trademark register (section 3). **Before the first upload:** the app's inner name `com.songnextdoor.app` can never change after it | ₹0 | The first upload |
| Write to Apple (below). Do it early, an answer may take long | ₹0 | Clips in the app. Version 1 goes out without them |
| Buy a web address of your own (below) | about ₹1,000 a year | Better before the app goes out |
| Open a Google Play account. You need an Android phone and papers that prove who you are and where you live | US$25 once, about ₹2,300 | The Play Store |
| Open a free account at [Expo](https://expo.dev/signup). It builds the app for the stores, and keeps the signing keys | ₹0 | The Play Store |
| Ask 15 to 20 people with Android phones. 12 of them must keep the test app for 14 days in a row | ₹0 | The Play Store |
| Talk to a lawyer (below) | ask for a price first | The privacy text and the age: the launch. Form, words and tune: full songs by artists |
| Open an Apple developer account, in the Apple Developer app on an iPhone, iPad or Mac | US$99 a year, about ₹9,100 | The App Store |

**Full songs by artists can wait.** The first version goes out with links to other apps, and without clips and player.

**Buy the web address before the app goes out, if you can.** The app has the website's address built in, and shared links lead there. A change later leaves old links behind.

**When the app is in a store,** give the agent the fingerprints of its key from Google Play (all of them) and later Apple's Team ID. They go into `APP_FINGERPRINTS` and `APP_TEAM` in `site/src/settings.ts`. Then links to songs and shared lists open the app.

**Clips in the app** need three things, in this order: Apple's written yes, a new version of the app that is built with clips and that the stores have seen, and `APP_CLIPS` in `site/src/settings.ts` with `android`, `ios` or `android,ios`. If Apple objects later, empty `APP_CLIPS` and deploy: the clips go without a new app.

**`APP_OLDEST`** asks people with an old app to update. Raise it only when the newer app is in the store already.

**What becomes public:** Google shows your legal name, your country and the project's email address. If the app earns money, Google shows your full address too. Apple shows your legal name as the seller. A registered company would show its own name instead.

**Protecting the name** is optional. As a person you pay ₹4,500 per class online. Classes 9 (apps) and 41 (entertainment) fit.

### Trying the test app
The file is on no public page. Ask the agent for `song-next-door.apk`, or let it make a new one (`app/README.md`).

**Putting it on the phone:** send yourself the file, for example by Google Drive, and tap it on the phone. Android asks whether this source may install apps: allow it, and take it back afterwards. Google may warn about an app that it does not know, because this one is from no store.

**Good to know:** the app asks for no permission. Your likes stay on this phone. The version from the store will not install over this one: tap "Save my library" in Settings first, then remove the app. There are no clips, no covers and no songs from the charts in it, because they need Apple's yes and the website.

Then try this:
1. Search for a song in your own spelling. Open it, tap Like and Skip.
2. Like five songs: "Mixes for you" comes on Home. After ten songs, Library shows "Your songs in numbers".
3. Make a playlist and look below it for ideas.
4. Save the library, and restore it.
5. Switch on airplane mode. Search, next songs and the library should still work.
6. Tap "Open in app" with the music apps that you have. Does the right song come up?
7. Tell the agent the name of the phone, how long the first start took, and everything that looks wrong. A picture of the screen helps.

### The letter to Apple
Send it through the [contact form](https://itunesaffiliate.phgsupport.com/hc/en-us/requests/new) of Apple's partner program, which looks after these clips. If it does not open, use "Contact Us" on the page with [Apple's rules](https://performance-partners.apple.com/search-api). Put your website's address into it.

> Hello,
> I run a free website for people in India who like Indian songs, and I plan a free app for Android and iPhone. There are no adverts and no income. Both use your Search API (lookup, country=IN).
> A 30-second preview is streamed only after a tap, one at a time. Nothing is saved. Every cover and preview stands beside the unchanged "Listen on Apple Music" badge, which links to that song, with the words "provided courtesy of iTunes".
> 1. May the Android app show previews and covers in this way too?
> 2. On the same page is a button "Open in app". It names no service. It opens the music app that the listener has chosen before, which can be Apple Music or another one. Is that allowed?
> 3. Later the app may also play full songs by artists who gave me written permission, on separate pages without your content. Is that a problem for you?
> Thank you.

Until Apple says yes, clips stay switched off in the app. If Apple does not answer at all, you decide before the launch. The app is built to be useful without clips.

### Questions for the lawyer
Ask for somebody who works with music rights in India. Bring `HANDOVER-APP.md`, sections 9 and 10.
1. **The most important one.** In Vodafone Idea against IPRS (Calcutta High Court, May 2026, 2026:CHC-OS:170-DB), paragraph 83 calls a licence from a songwriter void unless it goes to the heirs or to a copyright society. Sections 30 and 33 of the Copyright Act seem to say otherwise. Can an artist who wrote a song allow me to stream it, or do I need a licence from IPRS? Does it matter if the artist is a member? Has anybody appealed?
2. If I need IPRS: what is the yearly minimum for a small, free service without income? Please get it in writing. Their price list does not name it.
3. Can I begin with new recordings of traditional songs, and of songs whose writers died more than 60 years ago, without IPRS?
4. Please write a permission form for artists, in English and Hindi, with everything in section 10.
5. An artist recorded a song with a small label or with friends. Whose signatures do I need?
6. We choose every song ourselves, and nobody can upload. Which duties do I have under the IT Rules, and what must the app say about complaints?
7. The privacy law starts with its main duties in May 2027 and counts everybody under 18 as a child. The app has no accounts and sends taps only after a yes. Is that enough? Which age should I choose in Google's form? We propose "18 and over".
8. Should I do this in my own name or start a company?

### What the app costs
| | Cost |
|---|---|
| Listed songs, clips, search, library | ₹0 a month. Our server answers 100,000 calls a day for free. A visit takes about two of them, and each tap on a card one more. On a day with more, chart songs, likes and full songs are missing, and the rest goes on. Its database takes about 33,000 taps a day (worked out from Cloudflare's published limit, not tried) |
| Storing artist songs | Free up to 10 GB, about 1,700 songs. Cloudflare asks for a payment card even then |
| Playing them | My estimate: ₹0 a month for 1,000 listeners, up to ₹500 for 10,000, about ₹1,700 for 100,000 |
| **IPRS, only if the lawyer says it is needed** | At least 1.5 paisa a play, plus a yearly minimum that I do not know. For a similar kind of service it is ₹15 lakh |

The app earns nothing, because it has no adverts and no payment. So keep its costs near ₹0, and do not count on it for a salary.

## 9. Full songs: the list of videos
Without this list the site works, but plays no full songs.

**The Google key: once, about 10 minutes**
1. Make a **new Google account** only for this site. If YouTube ever finds its rules broken, it may close the account behind the key.
2. In the [Google Cloud console](https://console.cloud.google.com/cloud-resource-manager), select **Create project**, give it a name and select **Create**.
3. Open **APIs & Services**, then **Library**. Search for **YouTube Data API v3**, open it and select **Enable**.
4. Open **Credentials**, then **Create credentials**, then **API key**. Under the API restrictions choose only **YouTube Data API v3**. Select **Create** and copy the key.

If Google asks for a card or a billing account, stop there and tell the agent. I did not find it in Google's pages for this service. The key is a secret: never put it into a chat, a file or a message.

**The list: once a month, on your computer, in the project folder**

On a Mac or Linux. Paste the key when the line waits, then press Enter. It is not shown:

```bash
read -rs YOUTUBE_KEY && export YOUTUBE_KEY && npm run videos
```

On Windows, in PowerShell:

```powershell
$env:YOUTUBE_KEY = Read-Host "Key"; npm run videos
```

If it says "Not done yet", run it again the next day. It goes on where it stopped, and finds more songs each day.

**Before the first time online:** open `raw/youtube/check.tsv`. It holds 200 matches drawn at random, each with a link. Listen to the first 30. An agent can compare the titles of all 200, and at least 196 must be right. Wrong ones go into `tools/wrong-videos.tsv`.

**Then put it online** from your computer, never from GitHub: section 4, step 6. Do both every month: a new list, then `npm run deploy`.

After 30 days without a new list, full songs switch themselves off, and our server gives the old list to nobody. The file itself lies at Cloudflare until you put the site online again. So if you stop making lists, run `npm run deploy-without-full-songs` once.

**If you waited longer than 30 days,** the tool has to look for many songs again, 100 a day, and says how many are still open. So a run every three or four weeks saves you days. It also deletes old files in `raw/youtube` by itself.

`npm run report` shows which videos were called wrong in the past 30 days, so look at it once a month too. "2 visitors" there means that the page was opened twice: it can be one person who loaded it again, because we cannot tell people apart. Always listen before you believe it.

**Before you promote the site widely,** ask YouTube for its [compliance audit](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits), its official check of whether a site is allowed.

## 10. Questions that only you can answer
Tell an agent your answers. Until then everything stays as it is.

**Website**
1. **Likes that reach us.** You approved that likes stay on the listener's phone. The list of likes does. But each tap on Like or Skip on a card is also sent to us without a name, and so are a clip that is started and a song that is opened there. The Privacy page says so, and the report in section 6 needs it. Keep it and make the rule say so, or stop sending and give up the report?
2. **The player.** You approved "no own player" in one plan and YouTube's player on the page in another. We read it as: YouTube's player is allowed, and we stream no songs ourselves. Is that right?
3. **False votes.** Somebody with a script could send many. Lower the limit, which can hit phones that share one internet address, or let the report warn when many page loads have only one vote? We propose the warning. The watchman tells of a sudden wave, never of slow cheating.
4. **A song that waits in another tab.** If a song ended while its tab was hidden, the next one begins when you look at that tab, and stops what plays elsewhere. Is that what you want?
5. **A web address of your own:** when? Search engines stay out until then.
6. **Who can judge** Bhojpuri, Gujarati, the 634 songs added for thin languages, and the choice of singers on "Start with singers you like"?
7. **The start page.** Its songs, singers and films are chosen by how well known they are, and the six examples by an agent. Are they the right ones? Name those that should go or come.
8. **"Mix songs" and "From song to song"** were only counted, never heard by a person. Can you, or a friend who knows the music, try ten of each with songs that you know?
9. **Hindi words for moods.** Whoever types "dard bhare gaane" reads that the search knows no moods, and is led to the song finder. The words are a list made by hand in `site/src/kind.ts`, with a few Tamil and Telugu ones. Who can read it and say what is missing or wrong?
10. **One yes instead of two.** On a new device "Copy my songs" now asks in the same step: "Yes, add and keep them" or "Add them only for now". Before, the songs were added first and a second question came, which was easy to overlook, and then all was lost. The new yes is the full one: what is liked, listed and opened on that device later is kept there too. The page says so. Is that right?

**AI. On the live site all of it is off until you say yes**

11. **"Ask for a song":** may it go online, in exactly the version of the branch `ask-fix`? The second try on the copy went well: 36 wishes, code could mark 27, all 27 right. These were wishes on which it was tuned. An independent test by another AI, with many hard wishes, found only 17 of 29 right. A third trial after repairs, 30 new wishes judged blind by an AI, found 20 of 30 right (67%), below the 80% that we had set (`docs/AI.md`, section 8). Its faults were repaired. A fourth trial, 40 new wishes, found 29 right (72.5%), still below the 80%. One of six wishes that sound like danger got songs there instead of the help card. All of this is repaired too. **A fifth trial, again 40 new wishes, found 34 right (85%, 71 to 93), and 36 (90%, 77 to 96) if gaps count that the page said openly. So the 80% are passed.** 6 of 8 further wishes were right, and no song or singer was invented; one card gave a false reason ("Same film as Malare"). An AI judged, no person. Seven faults were repaired after it, and these repairs are tested only on wishes that we know. No real person has tested it. Your steps are in section 4, "Put 'Ask for a song' online".
    **11b. The help card.** If a wish sounds as if somebody were in danger, this stands there instead of songs. Are the numbers right, and the English text? You change it in one place, `site/src/ask/care.ts`.
    Since 31 December 2026 two look: a fixed rule, and for what it lets through a small question to the AI. On 120 sentences that another AI wrote and nobody had used before (60 that need help, 60 harmless):

    | | Rule alone | Rule and AI |
    |---|---|---|
    | needs help, got the card | 40 of 60 (67%, 54 to 77) | **59 of 60 (98%, 91 to 100)** |
    | harmless, got the card | 1 of 60 | 3 of 60 (5%, 2 to 14) |

    The wording of the question was chosen before, on 36 other sentences. The one that was missed got its answer too late. That is repaired, and was tried with the real AI again on 60 new sentences (31 December 2026): **all 30 that need help got the card (89 to 100), and 1 of 30 harmless ones did.** **What this does not prove:** an AI wrote the sentences, no expert and no native speaker has read them, and nobody in need has tried it. If the AI gives no answer, or somebody taps "Stop" before it, the page shows one quiet line that opens the card. **These words are new, please read them:** *"If you are not doing well: there is help here"*, *"अगर मन बहुत भारी है: मदद यहाँ है"*, *"Agar mann bahut bhaari hai: madad yahan hai"*.
    *"It sounds as if you are going through something very hard. You don't have to go through it alone. Please talk to somebody now: a person you trust, or a helpline. India: Tele-MANAS 14416, free, day and night. In danger right now: 112 in India, or the emergency number where you are. Other countries: list of helplines."*
    You chose the Hindi text on 30 December 2026. Hindi letters get:
    *"लगता है यह वक़्त आपके लिए बहुत मुश्किल है। आप अकेले नहीं हैं। अभी किसी से बात कीजिए: किसी अपने से या हेल्पलाइन पर। भारत: Tele-MANAS 14416, मुफ़्त, दिन-रात। तुरंत ख़तरा हो तो: भारत में 112, या जहाँ आप हैं वहाँ का इमरजेंसी नंबर। दूसरे देश: हेल्पलाइन की सूची।"*
    Hinglish gets the same in Latin letters:
    *"Lagta hai yeh waqt aapke liye bahut mushkil hai. Aap akele nahi hain. Abhi kisi se baat kijiye: kisi apne se ya helpline par. India: Tele-MANAS 14416, free, din-raat. Turant khatra ho to: India mein 112, ya jahan aap hain wahan ka emergency number. Doosre desh: helpline ki list."*
    With your yes to J4 the usual search box shows it too, above the results.
12. **"Search deeper"** could use a stronger model at another company. It was right more often (97.3% against 90.5%), but takes 11 seconds, and the visitors' words would leave Cloudflare. We propose no.
13. **Which answer is better?** Please open `engine/evals/taps/better-answer.html` and tap 60 times, about 15 minutes. "I don't know" is a good answer. It is the first judgement by a person.
14. **Spoken wishes** need a test with about 12 people who speak 20 wishes each and agree in writing. Do you want that?
15. **The demo of the small model** at Hugging Face: online or not? The six questions about it are in `engine/pupil/space/README.md`.
16. **Wrong years.** 75 years corrected in data version `8e4c2f0e4a`, live since 29 December 2026 with the owner's yes. These old recordings show the year of a newer film or album on the live site. 68 get their own year from an open source, and 7 show none, because no source knows it. May this go online? And should a mix of an old song count as a song of the mix's year, as now, or of the old one?

    **New, 31 December 2026: may the corrected facts of 160 songs go online?** They are ready as data version `9cd1361648` in the branch `fix-facts`; nothing of it is online. No song is lost, no pick changes, and all old links work. We propose yes.
    - 100 songs no longer name singers of another recording. "Yeh Raaten Yeh Mausam" plays the old recording by Kishore Kumar and Asha Bhosle, so the band Sanam no longer stands beside them. "Rehnuma" no longer names A. R. Rahman.
    - 39 songs get their own year: "Likhe Jo Khat Tujhe" 1968 instead of 1965, both songs of Jatra 2006, "Laage Ura Dhura" 2024.
    - 18 songs play the recording that most people know, for example "Icon" by Diljit Dosanjh. A program compared length, title, singer and album. **Please listen to a few:** Icon, Aahista Aahista, Rabba Sacheya, Y.M.C.A., Chaudhvin Ka Chand Ho, Tere Bina Zindagi Se.
    - 12 songs get the right language: Malayalam (7) and Bengali (5) instead of Hindi or Tamil.
    - A price: whoever looks for "Auli'i Cravalho" or 12 other names that stood only on such cards finds nothing now, because we have no recording of theirs.

    **Doubts, only for somebody who knows the songs.** Nothing was changed there:
    - Years, 10 of the earlier 15: Soniye, Manase Manase, Aawara Hawa Ka Jhonka Hoon, Mayabini, Ek Taraf Uska Ghar, Ranjish Hi Sahi, Nilanjana, Haan Ho Gayi Galti, Badmashi, Tip Tip.
    - Years, new: Aalo (2008 or 2005), Zamana Ho Gaya (2026 or 2023), Damlelya Babachi Kahani (1999 or 2010), Parda Hata Do - Trap Mix (2017 or 2022), Iktara - Lofi Flip (the year of the film, not of the mix), Lag Ja Gale (Remix) by Sanam (the same), Ho Pardesiya (a cover with the year 1979), Tum Naraz Ho (1995 or 2014).
    - Singers: Thayya thayya (the Hindi or the Tamil recording?), Rukkumani Rukkumani (names the Tamil and the Hindi singers), Two Tone, Sabse Peeche Hum Khade. "Calm Down", "Cheap Thrills", "IDOL", "Maan Meri Jaan" and "Quarantine" name a guest who is only on another version of the same song.
    - Recordings: for 31 songs a program found another number that fits better, but not surely, among them Stayin' Alive, Lag Ja Gale (The Legend), Put Your Head on My Shoulder, Enjoy the Silence and Dukkho Bilash. For 63 songs nobody can say yet whether the right recording plays. Both lists: `docs/NOTES.md`, 31 December.
17. **The 200 test wishes** are open in the project, with the half that is kept for the last check. A model that reads the internet could learn them. We propose to leave them, and to write new ones if a later test needs them.
18. **The monthly report on old lists** needs one click: GitHub, **Actions**, **Drift**, **Run workflow**, tick **base**, then send the agent the text. Best within two weeks after new lists are online.

**Phone app**

19. **Skips** are deleted after 30 days. If a phone's clock is wrong once, all go at once. We propose to keep them for a year and leave them out of use after 30 days.
20. **The sleep timer.** For two minutes after it ran out, the end of a call does not start the music again. Is that the right time? Say so after trying it.
21. **The age** in Google's form: we propose "18 and over". Ask the lawyer too.
22. **Clips, if Apple never answers:** leave them out, or not?
23. **One tap to the music app** beside Apple's cover: the letter to Apple asks for it. If Apple says no, an agent sets `ONE_TAP` to `false`.

**Picks that learn**

24. **Four questions at the top of section 11:** a second note of some votes, one card drawn by chance, where the sums are worked out, and the risk of a patient cheater. Nothing is switched on before you have answered.

## 11. Picks that learn from likes and skips: switched off
Everything is built and switched off. With pretend visitors it works; no real visitor has voted yet. What it does and what it cannot do: section 9 of `docs/ML-PLAN.md`.

**Decide first**
1. **May the site keep a second note** of a like or skip on two of the five cards? The hour, both songs, the place, who chose the song, how likely that was, and one of 64 groups. No address, no number of the page load. The Privacy page says it as soon as the switch is on.
2. **May one of the five cards be drawn by chance** from the six songs that our engine puts behind its best one? Without that nobody can learn or judge anything. Visitors get a slightly weaker song there now and then.
3. **Where the sums are worked out:** on your own computer (no key, nothing leaves Cloudflare but to you), or by a job at GitHub. We propose your own computer. The job needs a key that can read the database, and Privacy needs one more sentence: "The sums are worked out on a computer of GitHub."
4. **Is this risk acceptable?** A patient cheater can lift a song by up to two places in each step: with a script that likes it and skips its five rivals equally often, for months. In our trial the song then stood on one of the two cards in 25 to 38 of 100 cases instead of 11. Simple floods of likes do nothing. The song must already be one of the six that our engine suggests there. The only guard against the patient cheater is you, or somebody else, reading the list of songs that rise most before a step goes online.

**Switching it on**
1. Cloudflare, **D1 SQL database**, `song-next-door`, **Console**, paste this and select **Execute**. Do it first. If you forget it, no like is lost, but nothing is learned:

```sql
CREATE TABLE IF NOT EXISTS tries (id INTEGER PRIMARY KEY, hour INTEGER NOT NULL, part INTEGER NOT NULL CHECK (part BETWEEN 0 AND 63), from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, card INTEGER NOT NULL CHECK (card BETWEEN 2 AND 5), arm TEXT NOT NULL CHECK (arm IN ('draw', 'today', 'new')), chance INTEGER NOT NULL CHECK (chance BETWEEN 1 AND 1000), step INTEGER NOT NULL, version TEXT NOT NULL, liked INTEGER NOT NULL CHECK (liked IN (0, 1)));
INSERT OR IGNORE INTO d1_migrations (name) VALUES ('0007_learning.sql');
```

2. Tell an agent: "Switch learning on." It sets `LEARN` to `"on"` in `site/src/learn/settings.ts`, runs all checks and puts the site online with your yes.

**Now and then, after 20,000 ratings** (a change will usually need 50,000 to 500,000), on your computer, with Python 3.12 or newer and `npx wrangler login` done once:

```bash
npm run votes
```

```bash
cd engine && make .venv/ready && .venv/bin/python -m learn step
```

It says "Not enough yet", or "Nothing changes", or that a step is ready. Then read the ten songs that rise most. Is there one that somebody might want to push? If not, let an agent commit the new files and put them online. `.venv/bin/python -m learn compare` says later if visitors like the new order better on the same page.

**Going back**
- One step: `.venv/bin/python -m learn back`, then commit and put it online.
- All of it: set `LEARN` to `"off"`. The site is then the same as before, byte for byte. The notes are deleted 180 days after they were made. At once: `DELETE FROM tries;` in the console.

**With the job at GitHub instead:** make a key at Cloudflare (**My Profile**, **API Tokens**, only "D1: Read"), save it at GitHub under **Settings**, **Secrets and variables**, **Actions** as `CLOUDFLARE_D1_READ`, and start "Learn" under **Actions** by hand. Never give the key to an agent or into a chat. The job changes nothing; it offers the new files for download.

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional: a `.com` costs about $11 a year.

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
