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
- **The public repo:** `data/` and `raw/` stay out (`.gitignore` does that). Put the name you want people to see into `LICENSE`.

## 8. The phone app
The plan is in `HANDOVER-APP.md`. Nothing of the app is built yet. You can start any time: steps 1 to 5 need no money and no contract. Give an agent the whole folder and this message:

> Read HANDOVER.md, AGENTS.md and HANDOVER-APP.md. Do step 1 of section 12 in HANDOVER-APP.md, and only that step. You may push to a branch of this repo on GitHub. Spend no money, publish nothing else and write to nobody. At the end, tell me what works and what you did not check.

When a step is done, send the same message with the next number.

**Your tasks, in this order**

| Task | Cost | Needed for |
|---|---|---|
| Try the test app on a cheap Android phone (below) | ₹0 | Step 2 |
| Talk to a lawyer (below). The answer decides if full songs are possible at all | ask for a price first | Step 6, better before step 5 |
| Write to Apple (below). Do it early, an answer may take long | ₹0 | Step 7 |
| Put the website online (section 4) | ₹0 | Step 7 |
| Find at least 12 people with Android phones who will keep the test app for 14 days | ₹0 | Step 7 |
| Make a mailbox only for this project | ₹0 | Step 7 |
| Look for "Song Next Door" in the Play Store and the App Store, and in the trademark register (section 3) | ₹0 | Step 7 |
| Open a Google Play account | US$25 once, about ₹2,300 | Step 7 |
| Open a free account at [Expo](https://expo.dev/signup). It builds the app for the stores, and keeps the signing keys | ₹0 | Step 7 |
| Buy a web address of your own | about ₹1,000 a year | Step 6 |
| Open an Apple developer account, in the Apple Developer app on an iPhone, iPad or Mac | US$99 a year, about ₹9,100 | Step 8 |

**Steps 5 and 6 can wait.** Without them, the app goes out with clips and links to other apps, and the player stays out. Then tell the agent to go from step 4 to step 7.

**Buy the web address before the app goes out, if you can.** The app has the website's address built in, and shared links lead there. A change later leaves old links behind.

**What becomes public:** Google shows your legal name, your country and the project's email address. If the app earns money, Google shows your full address too. Apple shows your legal name as the seller. A registered company would show its own name instead.

**Protecting the name** is optional. As a person you pay ₹4,500 per class online. Classes 9 (apps) and 41 (entertainment) fit.

### Trying the test app
1. The agent must have pushed step 1 to GitHub. On the phone, open the repo on GitHub and sign in. Go to "Actions", tap the newest run, and download the Android app under "Artifacts".
2. It comes as a zip file. Unpack it in the phone's Files app and open the app file. Android asks if apps from this source are allowed: allow it once.
3. Open the self-check page in the app. Wait until it is ready.
4. Send the agent a photo of the numbers and the name of the phone.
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

## Money
Running it costs ₹0 a month on Cloudflare's free plan. A web address of your own is optional and costs about ₹1,000 a year (my estimate).

If you ever want to earn with it, two things change. MetaBrainz asks companies with public products for $100 a month or more, and Apple's clips may not stand beside adverts for other things.
