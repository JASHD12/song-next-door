# App Store: what goes into every field

For the owner. Written on 24 December 2026 for version 1.0.0, without an account. Copy the texts in the grey boxes as they are. Every answer has its reason in one sentence and the place that proves it. `release.md` says when to click where. **Google Play comes first** (`android.md`). Begin here only when step 8 of `HANDOVER-APP.md` begins: when Android listeners stay.

Apple's own rules are at the end, each with its address and the day we read it. Sign `[1]` points there. By then months will have passed, so **read [2], [3] and [4] again first**. If a form asks something that is not here, do not guess: answer by the facts in parts 3 to 5, or ask an agent.

---

## 1. Read this first: what is unclear, or could stop the app

| | What | What to do |
|---|---|---|
| 1 | **Clips and covers.** Apple's guidelines say that previews "may not be used for their entertainment value" (5.2.5), and that Apple may ask for the permission of whoever owns the sound (5.2.2, 5.2.3) [1]. The terms of the Search API speak of websites only, not of apps [5]. | **Version 1 goes out without them.** They need Apple's written yes first: the letter is in `docs/OWNER.md`, section 8. |
| 2 | **The switch on our website** (`/app.json`). Since 16 October 2026, Apple may remove an app **and close the account** for features "that weren't included in the version of the app that was submitted to App Review" (2.5.19) [2]. | Switching clips **off** is fine at any time. Clips come **on** only in a new version, which the reviewers see with clips on (part 7). Clips are a part of the build (`clips` in `app/app.config.ts`), so version 1 cannot show them, whatever the website says. |
| 3 | **Too thin, or "a collection of links"** (4.2.2) [1]. Full songs open in another app, so a reviewer could say this. | The notes show what the app does by itself: search, picks, playlists, all without a connection. If Apple refuses all the same, answer in App Store Connect and ask for a talk. |
| 4 | **You need an Apple device of your own.** People in India can join only through the Apple Developer app, on an iPhone, iPad or newer Mac, and with the same device from beginning to end [6]. | A borrowed one has to stay with you until Apple has confirmed the account. |
| 5 | **An address where people can write to you.** The support page must lead "to actual contact information" [7]. Our contact is a public page on GitHub. | Owner: make the mailbox, and an agent puts it on the website. Without it this field is not honest. |
| 6 | **The name.** Every name exists only once in the App Store. Nobody has looked. | Owner: search the store for "Song Next Door" (`docs/OWNER.md`, section 3). |
| 7 | **From April 2027** new versions need Xcode 27, and pictures for the folding iPhone Duo [3] [4]. | Expo's machines already have Xcode 27. The pictures are in `pictures.md`. |
| 8 | **No word about other phones.** Apple wants no names of "other mobile platforms" in the app or its texts (2.3.10) [1]. | No text below names one, and the app names none either. Keep it so in new texts. |

---

## 2. The texts

### When you make the app

App Store Connect, **Apps**, the plus sign, **New App** [8].

| Field | Enter | Why | Proof |
|---|---|---|---|
| Platform | iOS | | |
| Name | `Song Next Door` (14 of 30 characters) | It is the name in the app and on the website. | `NAME` in `app/src/settings.ts` |
| Primary language | English (U.K.) | The store in India shows this one first [9]. | `app/src/texts.ts` is in English |
| Bundle ID | `com.songnextdoor.app` | It must be the one in the app. **It can never be changed after the first upload.** | `bundleIdentifier` in `app/app.config.ts` |
| SKU | `song-next-door-1` | A number for yourself. Nobody else sees it. | |
| User access | Full access | You are alone in the account. | |

### Subtitle

<!-- at most 30 characters -->
```
Find the next song you love
```

### Promotional text

Stands above the description, and can be changed without a review.

<!-- at most 170 characters -->
```
Pick a song you love and see five to play next, each with its reason. Keep the good ones in your own playlists. No account, no adverts, no tracking.
```

### Description

Use it exactly like this for version 1, which has no clips.

<!-- at most 4000 characters: the description for iPhones -->
```
Pick a song you love. Get the next one.

Song Next Door is for people who like Indian songs, and international ones too. Choose a song, and the app shows five to play next. Each comes with its reason: often played with your song, from the same film, by the same singer, or popular in the same language.

WHAT YOU CAN DO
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

HOW IT PICKS
The app learned from real listening: 6.6 million plays of Indian songs and 15.9 million of international ones, by 2,382 people who share their listening in public. When many of them play two songs close together, the app puts these songs next door to each other. For songs with few plays, it goes by film, singers and language. One of the five is a well-known song in the same language, drawn by chance.

WHERE THE FULL SONG PLAYS
Not in this app. "Open the full song" takes you to the music app that you choose, or to its website. That app decides which songs play there, and it may ask for an account or a plan of its own.

LANGUAGES
Hindi, Tamil, Punjabi, Telugu, Malayalam, Urdu, Bengali, Kannada, Haryanvi, Marathi and English. And international songs. Hindi, Punjabi and Tamil are strong. The others have fewer listeners behind them, so their picks are weaker.

PRIVATE
• No account, no adverts, no tracking.
• The songs you like, your playlists and your history stay on your phone.
• The app asks if it may tell us which picks you like. Without your yes, it does not. With your yes, we cannot tell who you are, and we delete it after 180 days.

Song Next Door is an independent project. It is not connected with any music service, label, film or artist.
```

It is the text of `android.md` with headings in capitals, because Apple shows plain text only. The table under that text says what proves each promise. **Whoever changes one changes both.**

### Keywords

Only the search reads them. Commas without spaces. No word that is in the name or subtitle already, no names of apps, companies or singers [10].

<!-- at most 100 bytes -->
```
hindi,tamil,telugu,punjabi,malayalam,kannada,bengali,bollywood,film,playlist,similar,discover
```

### The other fields of the version

| Field | Enter | Why |
|---|---|---|
| Support URL | A page of our website with the mailbox on it, best `/about` | Required, and must lead to a real way to reach you [7]. **The page has no mailbox yet.** |
| Marketing URL | The address of our website | Optional. |
| Version | `1.0.0` | It must be the one in `app/app.config.ts`. |
| Copyright | `2027 <your legal name>` | The year of the first release, and who owns the app. |
| What's New | Not shown for the first version. Later: the text of the release notes | |
| Release | **Manually release this version** | So that you choose the day. |
| Sign-in required | Take the tick out | There is no account. |
| Contact, notes | Your name, phone with +91, the mailbox, and the text from `review-notes.md` | Only the reviewers see them. |

### Category, rights, countries, price

| Field | Enter | Why | Proof |
|---|---|---|---|
| Primary category | Music | Apple's own words for it: "music discovery" [11]. | |
| Secondary category | Leave it empty | "Entertainment" would also count into families' time limits for entertainment. | |
| Content rights: does it show or use content of others? | **Yes, and we have the rights** | Names of songs, films and singers come from open data without conditions (CC0) and from Apple's Search API and chart feed. There is no sound, cover, photo or text of a song. Apple allows its feeds in apps (4.5.1) [1]. | `docs/SOURCES.md`, first table |
| Licence agreement | Apple's own, which stands there already | Nothing in the app needs another. | |
| Price | Free: 0 for India | Nothing is sold. | `HANDOVER-APP.md`, section 3 |
| Countries | **India only**, and no tick for countries that come later | The song list is made for India. | `HANDOVER-APP.md`, section 11 |
| On Macs with Apple's chips, on Vision Pro | Take both ticks out | Apple offers iPhone apps there by itself [12], and nobody has tried ours there. | |
| Trader (a law of the European Union) | "This is not a trader account" | You offer the app outside the EU only, without income. Apple asks everybody [13]. If you ever start a business, this changes. | |

---

## 3. Age rating

**App Information**, **Set Up Age Ratings** [14]. The facts and counts are in part 5 of `android.md`: the app shows names of songs, films and singers, and some of these names are rough. There are no words of songs, no videos, no photos.

| Question | Answer | Why |
|---|---|---|
| Parental controls, age assurance | No | There are none. |
| Unrestricted web access | No | Links open outside, in the browser or another app. |
| User-generated content, social media, messages and chat | No | Listeners cannot reach each other in the app. Sharing opens the phone's own window. |
| Shared location, advertising, dating | No | None of it exists. |
| Profanity or crude humour | **Infrequent** | "Explicit" stands beside 1,150 of 14,634 songs, and about 50 titles have a rough word. |
| Alcohol, tobacco, drugs | **Infrequent** | About 95 titles name them (0.6%). |
| Mature or suggestive themes | **Infrequent** | About 55 titles (0.4%). |
| Guns or other weapons | **Infrequent** | About 50 titles name one, a fight or a killing (0.3%). |
| Fear, sex, nudity, cartoon or real violence | None | No pictures, no stories. |
| Medical or wellness | None | |
| Gambling, simulated gambling, contests, loot boxes | None | |
| Made for Kids | No | |
| Higher rating | Your choice, see below | |

**This gives 13+,** because of the names of drinks. In Google's form we take "18 and over". That is about India's privacy law, not about rough words. If the lawyer wants the same here, choose **Override to Higher Age Rating** and 18+. We would leave 13+. **With clips on, do it again:** the 754 songs would then be heard.

---

## 4. App Privacy

**App Privacy**, **Get Started** [15].

| Question | Answer | Why, in one sentence | Proof |
|---|---|---|---|
| Privacy policy URL | `https://<our address>/app-privacy` | Required, and the app shows the same text in Settings. | `app/src/privacy-text.ts` |
| Do you collect data from this app? | **Yes** | After a yes from the listener, taps on picks come to us and stay for 180 days. | `app/src/apple/votes.ts`, `worker/src/event.ts` |
| Which? | **Usage Data: Product Interaction.** Nothing else | Apple names "taps, clicks" and "music listening data" as examples. | `worker/migrations/0001_start.sql` |
| What for? | **Analytics** | We only count if the picks are good. The next songs are worked out on the phone. | `HANDOVER-APP.md`, section 7.5 |
| Linked to the person? | **No** | The random number is new at every start and with every new visit, and is never kept on the phone. | `app/src/visit.ts`, test 32 |
| Used to track? | **No** | Nothing goes to another company, and there is no identifier of the phone in it. | `app/src/rules.test.ts` guards the packages |

**What we leave out, and why**

| Type | Why |
|---|---|
| Search history | What is typed never leaves the phone. |
| Device or user ID | The random number belongs to one visit, not to a phone or person. |
| Location | Our server sees the internet address, as every website does, but keeps it for no longer than the call. The counter against abuse forgets it after a minute. |
| Crash data | No package for it is in the app. What Apple itself shows you is Apple's. |
| Optional data | Apple has a rule for leaving out small, optional things. We do not use it, because saying more than needed does no harm. |

---

## 5. Encryption and permissions

- **Encryption:** the app uses only the https of the phone's own system. That needs no papers [16]. The app says so itself (`usesNonExemptEncryption: false` in `app/app.config.ts`), so Apple does not ask at every upload. If it asks all the same, choose the answer that says: only the encryption of Apple's own system.
- **Permissions:** the app never asks for any: no microphone, camera, photos, contacts, place, notifications or tracking. `app/src/rules.test.ts` fails if a text for such a question comes in.
- **Sound in the background:** not in this version. `UIBackgroundModes` is empty, and the same test proves it.

---

## 6. Things to know at the review

- It mostly takes one to two days. Apple says 90% are done in 48 hours [17].
- The website must be online with `/app-privacy` and the support page, or the version comes back.
- The iPhone app must also be usable on an iPad, in the small window that Apple shows it in. Try it once.
- If the version comes back: read the number of the rule, answer in App Store Connect, and never send the same build again without a change or an answer.

---

## 7. Later: with clips

**Only when Apple's written yes is there.** Then in this order:

1. An agent sets `const clips = true` in `app/app.config.ts`, with a higher build number, and makes the new version.
2. Add this line to the description under "What you can do", in both stores:

   ```
   • Hear a clip of up to 30 seconds before you open a song. Clips need a connection. The app names their source beside each one.
   ```

   And begin "Where the full song plays" with: "Not in this app. It plays clips of up to 30 seconds only."
3. Do the age rating again.
4. App Privacy stays as it is. While the page of a song is open, the phone asks Apple for its clip. That is Apple's own service, and nothing of it comes to us.
5. Change the notes: `review-notes.md` has the text with clips. Attach Apple's answer.
6. Put `ios` into `APP_CLIPS` in `site/src/settings.ts` and publish the website **before** you send the version, so that the reviewers see what listeners will see. Older builds do not change by that: they have no clips in them.

## 8. Later: with full songs by artists

Not before step 6 of `HANDOVER-APP.md`. Then the description, sound in the background, the content rights, the age rating, App Privacy (counting plays is a second question with its own yes) and the notes all change. Apple can ask for every permission, so keep them at hand.

---

## 9. The rules, with address and day

All read on 24 December 2026. `…` stands for `https://developer.apple.com/help/app-store-connect`.

| | Rule | Address |
|---|---|---|
| 1 | App Review Guidelines, last changed on 16 October 2026 | `https://developer.apple.com/app-store/review/guidelines/` |
| 2 | The sharper rule 2.5.19 on hidden features, 16 October 2026 | `https://developer.apple.com/news/?id=vvzx6cul` |
| 3 | What comes next. From April 2027: the iOS 27 SDK, and iOS 15 or later | `https://developer.apple.com/support/upcoming-requirements/` |
| 4 | Sizes of pictures, and iPhone Duo from April 2027 | `…/reference/app-information/screenshot-specifications`, `https://developer.apple.com/news/?id=kkphp5qo` |
| 5 | Terms of the Search API | `https://performance-partners.apple.com/search-api` |
| 6 | Joining: US$99 a year, in India only in the app, balance from gift cards is accepted there | `https://developer.apple.com/help/account/membership/enrolling-in-the-app/` |
| 7 | Fields of a version: promotional text 170 characters, description 4,000, keywords 100 bytes, notes 4,000 bytes | `…/reference/app-information/platform-version-information` |
| 8 | A new app | `…/create-an-app-record/add-a-new-app` |
| 9 | Languages of each store | `…/reference/app-information/app-store-localizations` |
| 10 | Product page, keywords | `https://developer.apple.com/app-store/product-page/` |
| 11 | Categories | `https://developer.apple.com/app-store/categories/` |
| 12 | On Macs and on Vision Pro | `…/manage-your-apps-availability/manage-availability-of-iphone-and-ipad-apps-on-macs-with-apple-silicon`, `…-on-apple-vision-pro` |
| 13 | Trader or not | `…/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements` |
| 14 | Age rating, and what each level means | `…/manage-app-information/set-an-app-age-rating`, `…/reference/app-information/age-ratings-values-and-definitions` |
| 15 | App Privacy: what counts as collected, linked, tracking | `https://developer.apple.com/app-store/app-privacy-details/` |
| 16 | Encryption | `…/manage-app-information/overview-of-export-compliance` |
| 17 | How long a review takes, and why apps come back | `https://developer.apple.com/distribute/app-review/` |
