# What only you can do

The agent does everything else. Never give it a password: every login below happens in your own browser.

**Where things stand on 24 December 2026.** The website is built, with full songs, likes, lists, mixes and radio. The phone app is built, without songs by artists. Nothing is online, and nobody has tried either on a real phone.

**What to do next, in this order**
1. Judge the picks (section 1) and try the site on your computer (section 2).
2. Decide the questions in section 10. The first one should be settled before the site goes online.
3. Get the Google key and make the list of videos (section 9), if you want full songs from the first day. Without it the site works, and "Full song" opens the other music apps.
4. Put the site online (sections 3 and 4) and try it on real phones (section 5).
5. Try the app on a cheap Android phone (section 8). The file for it is made. This needs nothing from the steps before.

## 1. Judge the picks: 30 minutes
Judge the picks after 20 Hindi songs: on the page "Song taste test" that came with this folder, which counts for you, or on paper with `docs/TASTE-TEST.md`. Both hold the same songs. Ask a friend each for Punjabi and for Tamil or Telugu. If the Hindi part fails, do not go online: nice pages will not save weak picks.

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
It is made for https://jashd12.github.io/song-next-door/ and works there on your phone and your computer, once this is done:
1. The agent pushes the built files to the branch `gh-pages`.
2. You open [the Pages settings](https://github.com/JASHD12/song-next-door/settings/pages), choose the branch `gh-pages` and `/ (root)`, and select **Save**. A few minutes later the address should work. It costs nothing.

Anybody who knows the address can open it. Search engines are asked to stay out. It has no new songs from Apple's charts, no full songs and no counting, because GitHub Pages cannot run our server. The real site belongs on Cloudflare (section 4). Later changes come to the test copy only when an agent builds and pushes it again (`npm run build-pages`). To take it down, switch Pages off there or delete the branch.

## 3. Before you go online
- **The public contact is set:** the [Issues page](https://github.com/JASHD12/song-next-door/issues) of the public repo. Look there now and then. People need a free GitHub account to write, and everybody can read it. If you prefer a mailbox, make one only for this and put it into `CONTACT` in `site/src/settings.ts`.
- **Keep the zip.** It holds the only copy of `data/`, the cleaned listening data, which is not on GitHub. The website runs without it, but new picks need it.
- **Sign up with [MetaBrainz](https://metabrainz.org/supporters/account-type)**, who publish the listening data. Choose "Commercial", then the tier "Non-profit Organizations". It costs nothing and is meant for "authors of open-source software using our data". This code is public under the MIT licence, so it fits.
- **The name.** Search "song next door" in the [trademark register](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/): choose "Wordmark" and "Contains", then classes 9, 41 and 42. I found no clash on the web, but I did not search the register. A spare name is "Song After This". The name is stored in `site/src/settings.ts`, in the six `.html` files of `site/`, and in `site/public/manifest.webmanifest`.

## 4. Going online: 15 minutes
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
INSERT INTO d1_migrations (name) VALUES ('0001_start.sql'), ('0002_wrong_videos.sql'), ('0003_language_charts.sql');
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

The day after, look for a card that says "Lately on Apple's India chart" or "Lately on Apple's chart of … songs". If none ever comes, Apple refuses calls from Cloudflare. The site works without it.

## 6. First visitors
Share it with friends and in your own groups. The comparison needs 900 ratings: about 240 visitors who rate four or five cards each. Then, on your computer and after `npx wrangler login`:

```bash
npm run report
```

Look at 900 ratings. If it says "No clear difference", look once more at 1,800, and then stop. Until then, say nothing in public about how much people like the picks.

## 7. Later
- **Full songs on the page** are switched off until there is a list of videos. Section 9 says how to make it. Until then "Full song" opens the other music apps.
- **Your listeners can take their songs along:** a shared list by link, "Save a copy" for a new phone, and every list as text or as a table for other apps. "Bring your songs" takes lists from other apps. We never see any of it, so nobody can bring back what a listener has deleted.
- **Apple objects?** From your own computer: `npm run deploy-without-clips`. If Cloudflare builds from GitHub, open the Worker, **Settings**, **Build**, **Build variables and secrets**. Add `VITE_CLIPS` with the value `off`, and retry the last build. All clips and covers are gone when it is done. To bring them back, delete that variable. Then answer Apple.
- **YouTube objects?** From your own computer: `npm run deploy-without-full-songs`. Its player is gone, and every word about it. Picks, clips and lists stay. Then answer YouTube.
- **Google.** The song pages ask search engines to stay out until the site has its own address. With a `.com` (about $11 a year at Cloudflare) the agent can open the first 1,500. See section 10 of `HANDOVER.md`.
- **Fresh data** every few months: the agent runs the steps listed in `engine/nextsong/__main__.py`. About two hours, 12 GB of downloads, 16 GB of memory.
- **The public repo:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.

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
| Put the website online (section 4) and tell the agent its address. It goes into two files, `site/src/settings.ts` and `app/src/settings.ts`, and the app must be built again | ₹0 | Chart songs, newer lists, Share, and the address of the privacy page: your address with `/app-privacy` |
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
6. Tap "Open the full song" with the music apps that you have. Does the right song come up?
7. Tell the agent the name of the phone, how long the first start took, and everything that looks wrong. A picture of the screen helps.

### The letter to Apple
Send it through the [contact form](https://itunesaffiliate.phgsupport.com/hc/en-us/requests/new) of Apple's partner program, which looks after these clips. If it does not open, use "Contact Us" on the page with [Apple's rules](https://performance-partners.apple.com/search-api). Put your website's address into it if it is online by then.

> Hello,
> I run a free website for people in India who like Indian songs, and I plan a free app for Android and iPhone. There are no adverts and no income. Both use your Search API (lookup, country=IN).
> A 30-second preview is streamed only after a tap, one at a time. Nothing is saved. Every cover and preview stands beside the unchanged "Listen on Apple Music" badge, which links to that song, with the words "provided courtesy of iTunes".
> 1. May the Android app show previews and covers in this way too?
> 2. On the same page is a button "Open the full song". It names no service. It opens the music app that the listener has chosen before, which can be Apple Music or another one. Is that allowed?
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
3. **False votes.** Somebody with a script could send many. Lower the limit, which can hit phones that share one internet address, or let the report warn when many page loads have only one vote? We propose the warning.
4. **A song that waits in another tab.** If a song ended while its tab was hidden, the next one begins when you look at that tab, and stops what plays elsewhere. Is that what you want?
5. **A web address of your own:** when? Search engines stay out until then.
6. **Who can judge** Bhojpuri, Gujarati, the 634 songs added for thin languages, and the choice of singers on "Start with singers you like"?

**Phone app**

7. **Skips** are deleted after 30 days. If a phone's clock is wrong once, all go at once. We propose to keep them for a year and leave them out of use after 30 days.
8. **The sleep timer.** For two minutes after it ran out, the end of a call does not start the music again. Is that the right time? Say so after trying it.
9. **The age** in Google's form: we propose "18 and over". Ask the lawyer too.
10. **Clips, if Apple never answers:** leave them out, or not?
11. **One tap to the music app** beside Apple's cover: the letter to Apple asks for it. If Apple says no, an agent sets `ONE_TAP` to `false`.

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional: a `.com` costs about $11 a year.

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
