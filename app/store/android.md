# Google Play: what goes into every field

For the owner. Written on 24 December 2026 for version 1.0.0, without an account. Copy the texts in the grey boxes as they are. Every answer has its reason in one sentence and the place that proves it. `release.md` says when to click where.

Google's own rules are at the end, each with its address and the day we read it. Sign `[1]` points there. **If a form asks something that is not here, do not guess:** answer by the facts in part 4, or ask an agent.

---

## 1. Read this first: what is unclear, or could stop the app

| | What | What to do |
|---|---|---|
| 1 | **Clips and covers.** Google names "Cover art for music albums" and apps "that play audio clips from copyrighted content" as examples of what is not allowed without permission [1]. | **Version 1 goes out without them.** They need two papers first: Apple's written yes, and Google's form for proof, sent before the upload [2]. |
| 2 | **The switch on our website** (`/app.json`). Google forbids features "that are designed to be activated remotely" if they are not documented [3]. | Switching clips **off** is fine at any time. Clips come **on** only in a new version, whose texts and answers name them (part 7). Clips are a part of the build (`clips` in `app/app.config.ts`), so version 1 cannot show them, whatever the website says. |
| 3 | **The test group.** Without 12 people who stay in the test for 14 days in a row, there is no launch [4]. | Ask 15 to 20 people. See `release.md`. |
| 4 | **The age.** India's privacy law calls everybody under 18 a child. No rule of Google's says which age fits an app like ours. | We take the careful answer, "18 and over". The owner decides, best with the lawyer. |
| 5 | **Rough words.** 1,150 of our 14,634 songs carry Apple's mark "Explicit", and some titles speak of drink. The app shows only names, no words of songs. | Say so in the rating form (part 5). Never pick such a song for a picture. |
| 6 | **The name.** Nobody has searched for "Song Next Door" in the store or in the trademark register. | Owner: search both before the first upload (`docs/OWNER.md`, section 3). A spare name is "Song After This". |
| 7 | **Names of singers.** Google writes: "Don't use a celebrity's name … without permission" [5]. In the texts below there is none. In real pictures of the app, names of singers can be seen. | We think that this is fine, because the app is about their songs. It is our reading. `pictures.md` has pictures with few names, in case Google objects. |
| 8 | **The questions of the rating form** can only be seen with an account. | Part 5 has the facts for every subject. The owner chooses the answer that fits the wording. |

---

## 2. When you make the app

Play Console, **Create app** [6].

| Field | Enter | Why | Proof |
|---|---|---|---|
| App name | `Song Next Door` (14 of 30 characters) | It is the name in the app and on the website. | `NAME` in `app/src/settings.ts` |
| Package name | `com.songnextdoor.app` | It must be the one in the app. **It can never be changed or used again**, so decide before the first upload. | `package` in `app/app.config.ts` |
| Default language | English (en-IN) | The app speaks English, and it is for India [7]. | `app/src/texts.ts` |
| App or game | App | | |
| Free or paid | Free | Nothing is sold in it. | `HANDOVER-APP.md`, section 3 |
| Email address | The mailbox that was made only for this project | It is shown to everybody in the store. | |
| Declarations | Accept all three: programme policies, US export laws, Play App Signing | The app only uses the encryption that is built into the phone (part 6). | `app/app.config.ts` |

---

## 3. Store listing

Grow users > Store presence > **Store listings**.

### Name

<!-- at most 30 characters -->
```
Song Next Door
```

### Short description

<!-- at most 80 characters -->
```
Pick a song you love, Indian or not. Get five more, each with its reason.
```

### Full description

Limit: 4,000 characters. Use it exactly like this for version 1, which has no clips.

<!-- at most 4000 characters: the description for Android -->
```
Pick a song you love. Get the next one.

Song Next Door is for people who like Indian songs, and international ones too. Choose a song, and the app shows five to play next. Each comes with its reason: often played with your song, from the same film, by the same singer, or popular in the same language.

What you can do
• Find a song by its title, film or singer. Type it your way, in English or Hindi letters. Small spelling mistakes do not matter.
• See five next songs for every song, and five more whenever you like.
• Tap Like or Skip. The next songs follow what you tap.
• Browse the best known songs of a film, a singer or a language.
• Go back in time: the best known songs of a language, decade by decade. At the end of a list, find singers or films next door.
• See songs that were lately on an India chart.
• Keep the songs you like, make your own playlists, and find the songs you opened before.
• Get ideas for songs that fit your playlist, each with its reason.
• Like five songs, and find mixes made from them on Home, with new ones each day.
• See your songs in numbers, from ten songs on: singers, films, languages and decades. All of this is worked out on your phone.
• Save your library as a file, and bring it back on another phone.
• Share a song or a whole playlist as a link.
• Use the app without a connection. Search and your library work as always, and the next songs then go by film, singer and language.

How it picks
The app learned from real listening: 6.6 million plays of Indian songs and 15.9 million of international ones, by 2,382 people who share their listening in public. When many of them play two songs close together, the app puts these songs next door to each other. For songs with few plays, it goes by film, singers and language. One of the five is a well-known song in the same language, drawn by chance.

Where the full song plays
Not in this app. "Open in app" takes you to the music app that you choose, or to its website. That app decides which songs play there, and it may ask for an account or a plan of its own.

Languages
Hindi, Tamil, Punjabi, Telugu, Malayalam, Urdu, Bengali, Kannada, Haryanvi, Marathi and English. And international songs. Hindi, Punjabi and Tamil are strong. The others have fewer listeners behind them, so their picks are weaker.

Private
• No account, no adverts, no tracking.
• The songs you like, your playlists and your history stay on your phone.
• The app asks if it may tell us which picks you like. Without your yes, it does not. With your yes, we cannot tell who you are, and we delete it after 180 days.

Song Next Door is an independent project. It is not connected with any music service, label, film or artist.
```

**Every promise, and what proves it**

| In the text | Proof |
|---|---|
| Five songs, each with its reason | `HANDOVER-APP.md`, section 7.1. The words come from `reasonText` in `site/src/words.ts`, test 14 |
| English or Hindi letters, small mistakes | `site/src/fold.ts`, `site/src/search.ts`. 652 examples in `check/search.json`, tests 1 and 7 |
| Next songs follow Like and Skip | `HANDOVER-APP.md`, sections 6.6 and 7.2, test 13 |
| Lists of films, singers, languages | Section 7.1, test 12. The eleven languages are `LANGUAGES` in `app/src/data.ts` |
| Best known songs, decade by decade | `app/src/find/decades.tsx`, `app/src/find/decades.test.tsx`. A decade needs 20 songs, so a small language has few of them |
| Singers or films next door | `app/src/find/related.tsx`, `app/src/find/related.test.tsx` |
| Ideas for a playlist, each with its reason | `app/src/find/suggest.tsx`, `app/src/find/suggest.test.tsx` |
| Mixes from five liked songs on, other ones each day | `app/src/mixes/shelf.tsx`, `app/src/mixes/mixes.test.tsx` |
| Your songs in numbers, from ten songs on | `app/src/pages/numbers.tsx`, `app/src/pages/numbers.test.tsx` |
| Songs of an India chart | Section 6.5, test 17. **Only once the website is online** and its address stands in `app/src/settings.ts` |
| Likes, playlists, history, save and restore | Sections 5 and 7.1, tests 19 to 23 |
| Share a song or a playlist as a link | `app/src/share.ts`, `app/src/share-list.tsx`. The list travels in the link itself, not over our server. **Only once the website is online** |
| Works without a connection | Section 6.4, tests 11 and 16 |
| 6.6 and 15.9 million plays, 2,382 people | `docs/results.json`: `plays` 6,617,510 and `listeners` 2,382 in `data`, `plays` 15,856,671 in `international` |
| How it picks, strong and weaker languages | The website's About page, `site/about.html` |
| Opens another app or its website | Section 7.6, test 34 |
| No account, no adverts, no tracking | Section 2, rule 6. `app/src/rules.test.ts` fails if a new package or permission comes in |
| Asks first, 180 days | Section 7.5, test 32. `worker/src/chart.ts` deletes older rows every day (`KEEP_TAPS`) |

**Not in the text, on purpose:** how good the picks are, because we have no numbers from real users of the app. The words "free", "best", "new" or "top" in the name and the short description, because Google does not want them there [5]. The names of music services. "All songs". The number of our songs, because `HANDOVER-APP.md` allows only numbers from `docs/results.json`.

### Pictures

Icon, wide picture and screenshots are ready: `app/store/icon-512.png`, `app/store/wide.png` and `app/store/shots/android/`. Their alt texts stand in `pictures.md`, parts 2 and 3.

### Category, tags, contact

Grow users > Store presence > **Store settings** [8].

| Field | Enter | Why |
|---|---|---|
| Category | Music and Audio | Google describes it as "Music services, radios, music players". Finding songs belongs there. |
| Tags | Up to five, only those that a stranger would call obvious. Look for words like "music discovery" or "Indian music". Never "music player", "streaming" or "download" | The app plays no full songs, and Google wants tags that are "most obviously relevant". We could not see the list without an account. |
| Email address | The project's mailbox | Required, and shown to everybody. |
| Website | The address of our website | Recommended by Google. |
| Phone number | Leave it empty | It would be public. |
| External marketing | Your choice. We would leave the tick | It lets Google show the app elsewhere. It costs nothing. |

---

## 4. App content: the forms

Monitor and improve > Policy and programs > **App content** [9]. All of them must be done before the closed test can start.

| Form | Answer | Why, in one sentence | Proof |
|---|---|---|---|
| **Privacy policy** | `https://<our address>/app-privacy` | Every app needs one, on a public page and in the app itself. | `app/src/privacy-text.ts` holds the text. The page must be online first |
| **Ads** | No, my app does not contain ads | There are no adverts, also none for ourselves. | `HANDOVER-APP.md`, sections 2 and 3. No package for adverts in `app/package.json` |
| **Sign-in details** | Everything can be used without special access | There is no account and nothing is locked. | `HANDOVER-APP.md`, section 3 |
| **Target audience and content** | **18 and over**, and no other box. Then "Restrict Minor Access": **leave it empty** | See below. | `HANDOVER-APP.md`, section 11 |
| Appeals to children? (Google asks this in the same form) | No | The doors and tiles are plain patterns and areas of colour, with no figures, toys or games. | `app/assets/icon.png`, `app/src/parts/` |
| **Content rating** | Part 5 | | |
| **Data safety** | Part 6 | | |
| **Advertising ID** | No, my app does not use it | No package asks for it, and the permission `AD_ID` is not in the app [10]. | `app/src/rules.test.ts` |
| **Health apps** | My app does not provide any health features | Required of every app [11]. | |
| **Financial features** | My app does not provide any financial features | Required of every app [12]. | |
| Government app, news app, if the page asks | No | It is neither. | |

**Target age.** With "18 and over", Google's extra rules for apps for children do not apply, and the app never aims at people whom India's law calls children. It does not mean that the app has content for adults. The extra box "Restrict Minor Access" would hide the app from everybody whom Google takes for a minor, also by mistake [13]. Nothing in the app needs that. If the lawyer says otherwise, tick it.

---

## 5. Content rating

App content > **Content rating** > Start [14]. It asks for an email address: use the project's mailbox. Then for a category: it is not a game and not a social or messaging app, so take the one for all other apps. An office that works for many countries (IARC) gives the rating at once. For India it is its general rating.

**The facts for every subject.** Counted on 24 December 2026, the same songs as now in `site/public/data/9cd1361648/songs.json`, 14,634 songs. The app shows names of songs, films and singers. It shows no words of songs, no videos and no photos.

| Subject | Fact | Answer that fits |
|---|---|---|
| Bad language | The word "Explicit" stands beside 1,150 songs (7.9%). About 50 titles have a rough word in them. | Yes, but rare and mild: only in titles |
| Alcohol, tobacco, drugs | About 95 titles (0.6%) name a drink, smoking or a drug, such as "3 Peg". | Yes, named only. Nothing is shown, sold or praised |
| Sex | About 55 titles (0.4%) are suggestive. No pictures. | Suggestive words only, rare |
| Violence, weapons | About 50 titles (0.3%) name a weapon, a fight or a killing, such as "Kill Bill". One is called "Bin Laden". | Named only, rare |
| Fear | None. | No |
| Gambling, also with play money | None. | No |
| Do users meet, chat or share content with each other? | No. Sharing opens the phone's own share window. | No |
| Does it show the user's place to others? | No, it never asks for the place. | No |
| Can users buy digital goods? | No. | No |
| Is it a web browser or a search engine for the web? | No. Search looks only into our own list. | No |
| Is there content that is not in the package, but loaded later? | Yes: newer song lists and chart songs, again names only. With clips on, also clips and covers. | Yes |
| Is it news or education? | No. | No |

We could not see the exact questions. The counts come from a search for words in the first 12,000 titles, from reading the 634 titles that came later, and from a search in the 2,000 international titles. They have a few wrong hits, so say "about". Be honest rather than hopeful: a wrong answer can remove the app, a higher rating cannot. **Do the form again** if clips are switched on or artist songs come.

---

## 6. Data safety, encryption, permissions

### Data safety

App content > **Data safety** > Start [15].

| Question | Answer | Why, in one sentence | Proof |
|---|---|---|---|
| Does the app collect or share any of the listed data? | **Yes** | After a yes from the listener, taps on picks are sent to us and kept for 180 days. | `HANDOVER-APP.md`, section 7.5. `worker/src/event.ts` |
| Is all of it encrypted on the way? | **Yes** | Everything goes over https, and plain http is off in every build for the store. | `usesCleartextTraffic` in `app/app.config.ts`, test 49 |
| Which ways to make an account? | **None** | There is no account. | `HANDOVER-APP.md`, section 3 |
| Can users ask that their data is deleted? | **No** | What we store has no name on it, so nobody can find the rows of one person. | `worker/migrations/0001_start.sql` |

Google shows a sign for deletion also to apps that delete by themselves within 90 days. We keep the taps for 180 days, so we may not claim it.

**Which data?** Tick these two, both under **App activity**, and nothing else.

| Type | What it is here | Collected or shared | Kept only for a moment? | Required or optional | Purpose |
|---|---|---|---|---|---|
| **App interactions** | "Played the clip of a pick", "opened a pick" | Collected, not shared | No, 180 days | Users can choose | **Analytics** |
| **Other actions** | "Liked a pick", "skipped a pick". Google's own example for this type is "likes" | Collected, not shared | No, 180 days | Users can choose | **Analytics** |

*Why Analytics:* we only count if the picks are good. What the listener sees next is worked out on the phone and does not come from us, so "Personalization" would be wrong. *Why not shared:* the data lies in our own database at Cloudflare, which works for us. Google calls that a "service provider" and does not count it as sharing.

**What we leave out, and why**

| Type | Why it is not ticked | Proof |
|---|---|---|
| In-app search history | What is typed never leaves the phone. | `HANDOVER-APP.md`, section 7.2 |
| Device or other IDs | The random number `sid` belongs to one visit, is new at every start and is never stored on the phone. Google does not count a number that belongs to one event in the app and not to a device. | Section 7.5, test 32 |
| Approximate location | Our server sees the internet address, as every website does, but never works out a place from it and never stores it. | `worker/src/tap.ts` |
| Files and docs | "Save my library" makes a file, and the listener alone decides where it goes. | Section 5 |
| Crash logs, Diagnostics | No package for that is in the app. What Google's own system reports to us is not our collection. | `app/package.json` |

**Keep in step:** whatever changes in what the app sends must change here on the same day, in `app/src/privacy-text.ts` too.

### Encryption

Google asks only for the declaration on US export laws when the app is made. The app has no encryption of its own. It uses https from the phone's system. Proof: `usesNonExemptEncryption: false` in `app/app.config.ts` says the same for the iPhone.

### Permissions

The phone never asks the listener for any permission. These are in the app all the same:

| Permission | What for | Where it comes from |
|---|---|---|
| `INTERNET` | Loads next songs, newer song lists and chart songs, sends taps after a yes | The app |
| `MODIFY_AUDIO_SETTINGS` | Lets a clip pause other music. Nothing plays while there are no clips | The package `expo-audio` |
| `ACCESS_NETWORK_STATE` | Tells the app if there is a connection | A library of Android's |
| `com.songnextdoor.app.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Keeps other apps away from messages inside this app | A library of Android's |

Taken out on purpose: microphone, storage, vibration, windows over other apps. Never there: place, contacts, camera, phone, notifications, adverts. Proof: `blockedPermissions` in `app/app.config.ts`, `app/src/rules.test.ts`, and the check of the finished build (test 49). None of the four needs a form at Google.

---

## 7. Later: with clips

**Do this only when both papers are there:** Apple's written yes for this app, and Google's answer to the form for proof [2]. Then, in this order:

1. An agent sets `const clips = true` in `app/app.config.ts`, with a higher build number, and makes the new version.
2. Send Google the proof through the form, with the text for Google in `review-notes.md`.
3. Change the store listing. Add this line under "What you can do":

   ```
   • Hear a clip of up to 30 seconds before you open a song. Clips need a connection. The app names their source beside each one.
   ```

   And begin "Where the full song plays" like this:

   ```
   Not in this app. It plays clips of up to 30 seconds only.
   ```

4. Change Data safety. While a song page is open, the phone now asks Apple for the clips and covers of up to six songs. So Apple learns which songs these are. It is not clear if Google calls that "sharing". The careful answer: **App interactions** is now also **shared**, purpose **App functionality**. Everything else stays.
5. Do the content rating again: the app now plays sound that comes from outside, some of it marked "Explicit".
6. Take new pictures? **No.** Covers, clips and Apple's badge never appear in store pictures (`HANDOVER-APP.md`, section 2).
7. Send the version for review **with the switch already on** (`APP_CLIPS` in `site/src/settings.ts`), so that Google sees what listeners will see.

If Apple objects one day: switch off first. For the app alone: empty `APP_CLIPS` and publish the website. For the website too: `VITE_CLIPS=off`, `docs/OWNER.md`, section 7. An hour later at most, no phone shows them any more. Then answer Apple, and take the two lines out of the listing.

## 8. Later: with full songs by artists

Not before step 6 of `HANDOVER-APP.md`. Then these change: the description, the two new permissions for sound with the screen off, a form with a short video for them [16], the content rating, Data safety (counting plays is a second question with its own yes), and the notes for the reviewers. "Not in this app" would then be wrong.

---

## 9. The rules, with address and day

All read on 24 December 2026. `…` stands for `https://support.google.com/googleplay/android-developer/answer`.

| | Rule | Address |
|---|---|---|
| 1 | Intellectual property, with the examples "Cover art for music albums" and clips | `…/9888072` |
| 2 | Proof before the upload: "advance notice" form | `…/6320428` |
| 3 | Behaviour that is not transparent: hidden, sleeping or undocumented features | `…/17006354` |
| 4 | Test group: 12 people, 14 days, for personal accounts made after 13 November 2023 | `…/14151465` |
| 5 | Texts: name 30 characters, no words such as "best" or "free" in it, no lists of keywords, no names or logos of others without permission | `…/9898842` |
| 6 | Making an app: name 30, short description 80, full description 4,000 characters | `…/9859152` |
| 7 | Languages of the listing, English for India is `en-IN` | `…/9844778` |
| 8 | Category and tags, at most five tags | `…/9859673` |
| 9 | App content and its forms | `…/9859455` |
| 10 | Advertising ID | `…/6048248` |
| 11 | Health declaration, for every app | `…/14738291` |
| 12 | Financial features, for every app | `…/13849271` |
| 13 | Target age and "Restrict Minor Access" | `…/9867159` |
| 14 | Content rating | `…/9859655` |
| 15 | Data safety: what counts as collected, shared, optional | `…/10787469` |
| 16 | Sound with the screen off: form and video | `…/13392821` |
| 17 | Privacy policy: names the app, a way to ask, what is collected, how it is protected, how long it is kept; public, no PDF, also in the app | `…/10144311` |
| 18 | The app must target Android 16 (API 36) or newer. Ours does, through Expo 58 | `…/11926878` |
| 19 | Not only a website in a frame, not only links | `…/9898783`, `…/9899034` |
