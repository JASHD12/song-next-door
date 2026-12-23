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
- **A public contact.** A mailbox made only for this, or the "Issues" page of the public repo. Not your own address: it will be on the internet. Put it into `CONTACT` in `site/src/settings.ts`. Without it, `npm run deploy` stops.
- **Sign up with [MetaBrainz](https://metabrainz.org/supporters/account-type)**, who publish the listening data. Choose "Commercial", then the tier "Non-profit Organizations". It costs nothing and is meant for "authors of open-source software using our data", so it fits only if you make the code public.
- **The name.** Search "song next door" in the [trademark register](https://tmrsearch.ipindia.gov.in/tmrpublicsearch/): choose "Wordmark" and "Contains", then classes 9, 41 and 42. I found no clash on the web, but I did not search the register. A spare name is "Song After This". The name is stored in `site/src/settings.ts` and `site/index.html`.

## 4. Going online: 15 minutes
You need a free [Cloudflare](https://dash.cloudflare.com/sign-up) account. Run these in the project folder.

```bash
npx wrangler login
```

```bash
npx wrangler d1 create song-next-door --location apac
```

The second command prints a `database_id`. Put it into `wrangler.jsonc` in place of the made-up one. It is not a secret.

```bash
npm run deploy
```

This runs all checks, prepares the database and puts the site online. The first time, Cloudflare asks for a name for your `workers.dev` address. Everybody can see it.

At the end it prints the site's address. Put it into `ADDRESS` in `site/src/settings.ts` and run `npm run deploy` once more. From then on, links shared on WhatsApp show a picture.

## 5. Try it on real phones: 15 minutes
On a cheap Android phone and on an iPhone:
- Search in Hindi script.
- Play a clip, then another one.
- Open a song in two music apps.
- Skip twice and like once.
- Share the link on WhatsApp and open it there.

The day after, look for a card that says "Lately on Apple's India chart". If none ever comes, Apple refuses calls from Cloudflare. The site works without it.

## 6. First visitors
Share it with friends and in your own groups. The comparison needs 900 ratings: about 240 visitors who rate four or five cards each. Then:

```bash
npm run report
```

Look at 900 ratings. If it says "No clear difference", look once more at 1,800, and then stop. Until then, say nothing in public about how much people like the picks.

## 7. Later
- **Apple objects?** `npm run deploy-without-clips` takes all clips and covers off the site at once. The next `npm run deploy` brings them back. Then answer Apple.
- **Fresh data** every few months: the agent runs the steps listed in `engine/nextsong/__main__.py`. About two hours, 12 GB of downloads, 16 GB of memory.
- **Making the code public:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional and costs about ₹1,000 a year (my estimate).

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
