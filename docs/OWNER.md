# What only you can do

The agent does everything else. Never give it a password: every login below happens in your own browser.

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

Then open http://localhost:8787. Covers and clips come from the real Apple.

If you want changes, give an agent the whole folder and this message:

> Read HANDOVER.md and AGENTS.md. The site is built. I want you to change this: …

## 3. Before you go online
- **The public contact is set:** the [Issues page](https://github.com/JASHD12/song-next-door/issues) of the public repo. Look there now and then. People need a free GitHub account to write, and everybody can read it. If you prefer a mailbox, make one only for this and put it into `CONTACT` in `site/src/settings.ts`.
- **Keep the zip.** It holds the only copy of `data/`, the cleaned listening data, which is not on GitHub. The website runs without it, but new picks need it.
- **Sign up with [MetaBrainz](https://metabrainz.org/supporters/account-type)**, who publish the listening data. Choose "Commercial", then the tier "Non-profit Organizations". It costs nothing and is meant for "authors of open-source software using our data". This code is public under the MIT licence, so it fits.
- **The name.** Search "song next door" in the [trademark register](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/): choose "Wordmark" and "Contains", then classes 9, 41 and 42. I found no clash on the web, but I did not search the register. A spare name is "Song After This". The name is stored in `site/src/settings.ts`, in the five `.html` files of `site/`, and in `site/public/manifest.webmanifest`.

## 4. Going online: 15 minutes
Cloudflare fetches the code from GitHub by itself. You need no key, password or card for this, and nothing on your computer.

1. Make a free account at [Cloudflare](https://dash.cloudflare.com/sign-up) and confirm your email.
2. Open **Workers & Pages**. Next to **Your subdomain**, select **Change** and choose a name. Everybody can see it, and the suggested one may contain part of your email address.
3. Open **D1 SQL database**, then **Create Database**: name `song-next-door`, location Asia-Pacific. Open its **Console**, paste this and select **Execute**:

```sql
CREATE TABLE events (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('like', 'skip', 'clip', 'open')), from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, card INTEGER NOT NULL CHECK (card BETWEEN 1 AND 5), src TEXT NOT NULL CHECK (src IN ('engine', 'new', 'popular')), version TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, to_id, kind));
CREATE INDEX events_at ON events (at);
CREATE TABLE new_songs (id INTEGER PRIMARY KEY, title TEXT NOT NULL, credit TEXT NOT NULL, album TEXT NOT NULL, year INTEGER NOT NULL, genre TEXT NOT NULL, explicit INTEGER NOT NULL, place INTEGER NOT NULL, first_seen INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE INDEX new_songs_last ON new_songs (last_seen);
CREATE TABLE d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL);
CREATE TABLE wrong_videos (id INTEGER PRIMARY KEY, sid TEXT NOT NULL, song_id INTEGER NOT NULL, video TEXT NOT NULL, at INTEGER NOT NULL, UNIQUE (sid, song_id, video));
CREATE INDEX wrong_videos_at ON wrong_videos (at);
INSERT INTO d1_migrations (name) VALUES ('0001_start.sql'), ('0002_wrong_videos.sql');
```

4. Give the agent the **database ID** and the name from step 2. Neither is secret. The agent puts the ID into `wrangler.jsonc` and `https://song-next-door.<name>.workers.dev` into `ADDRESS` in `site/src/settings.ts`, runs all tests and pushes to GitHub.
5. Open **Workers & Pages**, **Create application**, **GitHub**, and choose only this repo. Fill in:

| Field | Value |
|---|---|
| Worker name | `song-next-door` |
| Build command | `npm run launch-check && npm run build` |
| Deploy command | `npx wrangler deploy` |

Then select **Save and Deploy**. The site is at the address from step 4.

**From then on, every push to `main` goes live by itself.** So `npm run check` must pass before each push.

**If Cloudflare refuses to build** (it does that with some new accounts), do it from your computer, in the project folder, after step 4:

```bash
npx wrangler login
```

```bash
npm run deploy
```

## 5. Try it on real phones: 15 minutes
On a cheap Android phone and on an iPhone:
- Search in Hindi script.
- Play a clip, then another one.
- Open a song in two music apps.
- Skip twice and like once.
- Share the link on WhatsApp: it should show the title of the song and the next ones. Open it there.
- Put the site on the home screen.

The day after, look for a card that says "Lately on Apple's India chart". If none ever comes, Apple refuses calls from Cloudflare. The site works without it.

## 6. First visitors
Share it with friends and in your own groups. The comparison needs 900 ratings: about 240 visitors who rate four or five cards each. Then, on your computer and after `npx wrangler login`:

```bash
npm run report
```

Look at 900 ratings. If it says "No clear difference", look once more at 1,800, and then stop. Until then, say nothing in public about how much people like the picks.

## 7. Later
- **Full songs on the page** are switched off until there is a list of videos. Section 9 says how to make it. Until then "Full song" opens the other music apps.
- **Apple objects?** In Cloudflare, open the Worker, **Settings**, **Build**, **Build variables and secrets**. Add `VITE_CLIPS` with the value `off`, and retry the last build. All clips and covers are gone when it is done. To bring them back, delete that variable. From your own computer, `npm run deploy-without-clips` does the same. Then answer Apple.
- **YouTube objects?** The same way, with `VITE_FULL` in place of `VITE_CLIPS`. Its player is gone, and every word about it. Picks, clips and lists stay. From your own computer, `npm run deploy-without-full-songs` does the same. Then answer YouTube.
- **Google.** The song pages ask search engines to stay out until the site has its own address. With a `.com` (about $11 a year at Cloudflare) the agent can open the first 1,500. See section 10 of `HANDOVER.md`.
- **Fresh data** every few months: the agent runs the steps listed in `engine/nextsong/__main__.py`. About two hours, 12 GB of downloads, 16 GB of memory.
- **The public repo:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.

## 8. The phone app
The plan is in `HANDOVER-APP.md`. Nothing of the app is built yet. You can start any time: steps 1 to 5 need no money and no contract. Give an agent the whole folder and this message:

> Read HANDOVER.md, AGENTS.md and HANDOVER-APP.md. Do step 1 of section 12 in HANDOVER-APP.md, and only that step. You may push to a branch of this repo on GitHub. Spend no money, publish nothing else and write to nobody. At the end, tell me what works and what you did not check.

When a step is done, send the same message with the next number.

**Your tasks, in this order**

| Task | Cost | Needed for |
|---|---|---|
| Try the test app on a cheap Android phone (below). Best right after step 1: it shows if the app is fast enough | ₹0 | Step 7 |
| Talk to a lawyer (below). The answer decides if full songs are possible at all | ask for a price first | Step 6, better before step 5 |
| Write to Apple (below). Do it early, an answer may take long | ₹0 | Step 7 |
| Put the website online (section 4) | ₹0 | Step 7 |
| Find at least 12 people with Android phones who will keep the test app for 14 days | ₹0 | Step 7 |
| Make a mailbox only for this project | ₹0 | Step 6 or 7, whichever comes first |
| Look for "Song Next Door" in the Play Store and the App Store, and in the trademark register (section 3) | ₹0 | Step 7 |
| Open a Google Play account | US$25 once, about ₹2,300 | Step 7 |
| Open a free account at [Expo](https://expo.dev/signup). It builds the app for the stores, and keeps the signing keys | ₹0 | Step 7 |
| Buy a web address of your own | about ₹1,000 a year | Step 6 |
| Open an Apple developer account, in the Apple Developer app on an iPhone, iPad or Mac | US$99 a year, about ₹9,100 | Step 8 |

**Steps 5 and 6 can wait.** Without them, the app goes out with links to other apps, with clips if Apple agrees, and without the player. Then tell the agent to go from step 4 to step 7.

**Buy the web address before the app goes out, if you can.** The app has the website's address built in, and shared links lead there. A change later leaves old links behind.

**What becomes public:** Google shows your legal name, your country and the project's email address. If the app earns money, Google shows your full address too. Apple shows your legal name as the seller. A registered company would show its own name instead.

**Protecting the name** is optional. As a person you pay ₹4,500 per class online. Classes 9 (apps) and 41 (entertainment) fit.

### Trying the test app
1. The agent must have pushed step 1 to GitHub. On the phone, open the repo on GitHub and sign in. Go to "Actions", tap the newest run, and download the Android app under "Artifacts".
2. It comes as a zip file. Unpack it in the phone's Files app and open the app file. Android asks if apps from this source are allowed: allow it once.
3. Tap "Self-check" on the first page of the app. Wait until the last line says how many answers were wrong.
4. Send the agent a photo of that page and the name of the phone.
5. Remove the app again if you like. It is only a test.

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
7. The privacy law starts with its main duties in May 2027 and counts everybody under 18 as a child. The app has no accounts and sends taps only after a yes. Is that enough? Which age should I choose in Google's form?
8. Should I do this in my own name or start a company?

### What the app costs
| | Cost |
|---|---|
| Listed songs, clips, search, library | ₹0 a month. Our server answers 100,000 calls a day for free. On a day with more, chart songs and likes are missing, and the rest goes on |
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

**Then put it online** from your computer:

```bash
npm run deploy
```

**Switch off Cloudflare's automatic build first,** in the Worker under **Settings**, **Build**: disconnect the repo. The list is not on GitHub, because YouTube allows nobody to keep it longer than 30 days. So an automatic build would take full songs off again.

After 30 days without a new list, full songs switch themselves off. `npm run report` shows which videos your visitors called wrong.

**Before you promote the site widely,** ask YouTube for its [compliance audit](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits), its official check of whether a site is allowed.

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional: a `.com` costs about $11 a year.

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
