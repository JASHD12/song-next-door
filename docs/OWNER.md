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
INSERT INTO d1_migrations (name) VALUES ('0001_start.sql');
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
- **Full songs on the page** are switched off until there is a list of videos (step 11 in section 9 of `HANDOVER.md`). For that list you will need a free Google key, made in a Google account of its own. Every click will stand here then. Until then "Full song" opens the other music apps.
- **Apple objects?** In Cloudflare, open the Worker, **Settings**, **Build**, **Build variables and secrets**. Add `VITE_CLIPS` with the value `off`, and retry the last build. All clips and covers are gone when it is done. To bring them back, delete that variable. From your own computer, `npm run deploy-without-clips` does the same. Then answer Apple.
- **YouTube objects?** The same way, with `VITE_FULL` in place of `VITE_CLIPS`. Its player is gone, and every word about it. Picks, clips and lists stay. From your own computer, `npm run deploy-without-full-songs` does the same. Then answer YouTube.
- **Google.** The song pages ask search engines to stay out until the site has its own address. With a `.com` (about $11 a year at Cloudflare) the agent can open the first 1,500. See section 10 of `HANDOVER.md`.
- **Fresh data** every few months: the agent runs the steps listed in `engine/nextsong/__main__.py`. About two hours, 12 GB of downloads, 16 GB of memory.
- **The public repo:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional: a `.com` costs about $11 a year.

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
