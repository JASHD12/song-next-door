# From "no account" to "in the store"

For the owner, who has never published an app. Written on 24 December 2026. Work from top to bottom. **Google Play first, the App Store later.** What to type into each field stands in `android.md` and `ios.md`, the notes for the reviewers in `review-notes.md`, the pictures in `pictures.md`.

**You** do what needs your name, your money or your yes. **The agent** does the rest. Never give anybody your passwords, codes by SMS or keys, no agent either.

---

## 1. Read this first

**What could stop the app, or cost weeks**

1. **The test group.** Google opens the store for a new personal account only after a closed test with **at least 12 people who stay in it for 14 days in a row** [1]. Ask 15 to 20, because some will leave, and whoever leaves and comes back begins at day one again.
2. **A real Android phone.** Google wants to see that you have one, with Android 10 or newer [2]. It may be borrowed: it takes a minute.
3. **Papers with your address.** For India: passport, driving licence, voter card or PAN card, **and** a proof of your address not older than 90 days, both with exactly the name and address that you type in [3].
4. **The website must be online first,** with `/app-privacy`. Without it, Google's forms cannot be finished and the test cannot begin.
5. **Old tools.** From 15 February 2027, Google wants large apps to be shortened with its tool R8 [4]. The agent checks that before the first upload (step 3.4).
6. **Clips stay off** until Apple and Google have both seen a permission. Do not wait for it: the first version is good without them.

**What it costs**

| | Cost | When |
|---|---|---|
| Google Play account | US$25, about ₹2,300 | Once |
| Expo, which builds the app | ₹0. The free plan has 15 builds a month for each kind of phone [5] | |
| Website at Cloudflare | ₹0 | |
| A web address of your own | About ₹1,000 | Each year. Not required, but best **before** the app goes out, because the address is built into it |
| Apple's account, only for the iPhone | US$99, about ₹9,100 | Each year, and it renews itself |

US$1 is counted as ₹92.40, without the fees of your bank.

**How long it takes**

| | Days |
|---|---|
| Google checks you and your papers | A few. Nobody promises a number |
| First review of the closed test | Up to 7, sometimes longer [6] |
| The closed test | 14 at least |
| Google decides if you may publish | Mostly 7 or less [1] |
| Review of the first real version | Up to 7, sometimes longer |
| **Together** | **Plan five to six weeks** |

---

## 2. What you can do today, without paying

| | Done? |
|---|---|
| Put the website online: `docs/OWNER.md`, section 4 | |
| Make a mailbox only for this project. Everybody will see its address in the store | |
| Look for the name "Song Next Door" in both stores and in the trademark register: `docs/OWNER.md`, section 3 | |
| Ask 15 to 20 people with Android phones. Each needs a Google account. Write their addresses into a list. Best are people who listen in different languages, and some with cheap or old phones | |
| Send Apple the letter about clips: `docs/OWNER.md`, section 8 | |
| Try the test app on a cheap phone: `docs/OWNER.md`, section 8 | |
| Decide the name of the package, `com.songnextdoor.app`. It can never be changed | |
| Make a free account at Expo: `https://expo.dev/signup` | |

---

## 3. What the agent does before the first upload

Give it this message:

> Read AGENTS.md, HANDOVER.md and HANDOVER-APP.md, then `app/store/release.md`. Do part 3 of it, step by step. Publish nothing and spend no money. Tell me at the end what is done and what I have to do.

1. **The address.** Put the website's address into `ADDRESS` in `site/src/settings.ts` and `app/src/settings.ts`, both the same. Until then the app has no chart songs, no newer lists and no Share.
2. **Links to songs and shared lists open the app.** Nothing to do: `app/app.config.ts` makes them from `ADDRESS` of step 1, for both kinds of phone.
3. **Clips.** Nothing to do: they are a part of the build (`clips` in `app/app.config.ts`), and off in version 1. See row 2 of part 1 in `android.md`.
4. **Size of the code.** Measure the files `classes*.dex` in the release build. Above 10 MB together, switch on R8 with `expo-build-properties`, and try every page of the app afterwards [4].
5. **The website** shows `/app-privacy` with the same words as the app, and has the project's mailbox on a page.
6. **Checks:** `npm run check` in the main folder and in `app/`. Tests 6, 18, 33 and 34 of `HANDOVER-APP.md` are done on real phones.
7. **The texts.** Go through every line of the description with the finished app in hand. Whatever is not in it goes out of the text.
8. **Pictures 1 to 5** for Google are ready: `app/store/shots/android/`. Look at each one at its full size. New ones: `pictures.md`, part 4.

---

## 4. The account at Google

All of it is yours to do. Take a quiet hour, your papers and a card (Visa, Mastercard or American Express, not a prepaid one) [7].

1. Open `https://play.google.com/console/signup` and sign in with a Google account that you will keep. Best is the project's own.
2. Choose **Personal**. It is meant for hobby projects. A company would need a number from a business register first [8].
3. **Developer name:** what stands under the app. It may differ from your own name, for example "Song Next Door".
4. **Payments profile:** your legal name and address, letter for letter as in your papers.
5. **Contact:** your email and phone, which only Google sees, and the project's mailbox, which everybody sees. Each gets a code of 6 digits [9].
6. Answer the questions about your experience honestly. "None" is fine.
7. Pay the US$25. If your papers do not fit, you do not get it back.
8. Upload the papers: colour, sharp, no photocopy.
9. On the phone: install the app **Play Console**. On the computer: **Home**, "Verify that you have access to an Android mobile device", **View details**. Scan the code with the phone, sign in as yourself, **Verify** [2].
10. Wait for Google's email. Until it comes, no app can be sent in.

**What strangers will see:** your legal name, your country and the project's mailbox. Your full address only if the app ever earns money.

---

## 5. The first build

You sign in, the agent does the rest beside you. All commands run in the folder `app/`.

1. Once: `npm install --global eas-cli`, then `eas login` with your Expo account.
2. Once: `eas init`. It gives the project a number. The agent writes it into `app/app.config.ts` under `extra`, `eas`, `projectId`.
3. The agent looks which files would travel to Expo: `eas build:inspect --platform android --stage archive --output ./eas-archive`. The folder `site/` must be in it, `data/`, `raw/`, `permissions/` and `songs/` must not. Then it deletes `eas-archive`.
4. `eas build --platform android --profile production`. When it asks for a keystore, answer **Generate new keystore**. Expo makes the key and keeps it [10]. Nobody writes it into a chat or the repo.
5. After some minutes, on the free plan sometimes longer, there is a link to a file ending in `.aab`. Download it.
6. The agent makes an APK out of it with Google's `bundletool` (`--mode=universal`) and checks it: `node tools/release-check.mjs <file>.apk`. It must find nothing.
7. **Write the row into `app/RELEASES.md` on the day you upload it.** The next build gets a number that is one higher (`versionCode` in `app/app.config.ts`).

The numbers come from our own files and not from Expo, because `app/eas.json` says `"appVersionSource": "local"` [11]. Leave it so, or `RELEASES.md` and the check would be wrong.

---

## 6. The app in Play Console

1. **Home**, **Create app**. Fields: `android.md`, part 2 [12].
2. **Dashboard** shows a list, "Set up your app". Go through it with `android.md` beside you: App content (parts 4 to 6), then Store settings and Store listings (part 3), then the pictures. Nothing is sent while you fill it in.
3. **Try it yourself first (optional).** Test and release, Testing, **Internal testing**: tab **Testers**, **Create email list**, only you and one or two friends [13]. Then **Create new release**, upload the `.aab`, **Next**, and **Start rollout**. The link is on the tab Testers. It works after some minutes, without a review.
   - Whoever is in this test must leave it before the closed one counts for them [13]. So do not put your 15 to 20 people here.
4. **Links to songs.** After the first upload Google makes the real key of the app. Go to **Protected with Play**, **Play Store distribution**, **Go to Play app signing**, and copy every line called SHA-256. There can be three [14]. They are not secret. The agent puts them into `APP_FINGERPRINTS` in `site/src/settings.ts` and publishes the website. From then on, a link to a song opens the app.

---

## 7. The closed test

1. Test and release, Testing, **Closed testing**, **Manage track** [13].
2. Tab **Countries / regions**: add **India**.
3. Tab **Testers**: **Create email list**, paste the addresses, **Save changes**. Tick the list. As the way to answer, enter the project's mailbox.
4. Tab **Releases**: **Create new release**, the `.aab`, and these words, which testers see [15]:

   <!-- at most 500 characters -->
   ```
   The first version. Pick a song you love, Indian or international, and see five to play next, each with its reason. Like, skip, make playlists. Please try it with songs you know well, in every language you listen to, and also without a connection. Tell us what is wrong, slow or hard to find.
   ```

5. **Next**, **Save**. Then **Publishing overview**, **Send for review**. Without this last click nothing happens.
6. When it says **Published**, copy the link from the tab Testers and send it to your people, with the text below. The link can take some hours.
7. **From the day when the twelfth person has joined, count 14 days.** If more than twelve are in it, one may leave. Look every two days how many are left.

What to write to them:

```
Thank you for trying Song Next Door! Please keep it on your phone until I write again, at least two weeks. If you leave the test and come back, your two weeks start again.
1. Open this link on your Android phone and tap the button to join: <link>
2. Then install the app with the second link on that page.
3. Use it a few times each week, the way you would if I had not asked. Search for songs, like and skip some, make a playlist, try it without a connection.
4. Tell me what is wrong, slow or hard to find. A photo of the screen helps.
```

**Keep a list** in a file of your own: who said what, on which phone, on which day, and what was changed because of it. Google asks for it afterwards. At least one new version during the test shows that you listened.

---

## 8. Asking Google for the store

On the **Dashboard**: **Apply for production** [1]. Google asks three groups of questions. Answer in your own words and with what really happened. Prepare this:

| They ask | What to say |
|---|---|
| How easy was it to find testers? | The truth. |
| Did they use all of it, and as real listeners would? | From your list: how many searched, liked, made playlists, used it without a connection. |
| What did they say, and how did you collect it? | Three to five points from your list, and by which way they came. |
| Who is the app for? | People in India who like Indian film and pop songs, and international ones, and want to know what to play next. |
| What is it good for? | Five next songs for every song, each with its reason, without an account. It also works without a connection. |
| How many people will install it in the first year? | Your honest guess. A small number is fine. |
| What did you change because of the test? | From your list. |
| How do you know that it is ready? | The crash figures of the test (**Android vitals**), the report that Google makes by itself after each upload, and that the last week brought nothing serious. |

If Google says no, it writes why: mostly too few people or too little use. Go on with the test and ask again.

---

## 9. The first release

1. Test and release, **Production**. Tab **Countries / regions**: **India only** [16].
2. **Create new release**, **Add from library**: the build that was tested last. Release notes:

   <!-- at most 500 characters -->
   ```
   The first version. Pick a song you love, Indian or international, and see five to play next, each with its reason. Like songs, make playlists, and use it without a connection too.
   ```

3. **Next**, **Save**, then **Publishing overview**, **Send for review**.
4. **It reaches everybody in India at once.** A slow start is possible for updates only [17]. And the first time you cannot choose the hour: it goes out when Google has said yes [6].
5. New row in `app/RELEASES.md`.

**In the first week,** look every day at **Android vitals** (crashes) and at the reviews. Answer them kindly, and never ask for stars.

---

## 10. Every update after that

1. The agent makes it, raises `versionCode`, and runs all checks. Tests 51 and 52 of `HANDOVER-APP.md` are done: likes and playlists are still there after the update.
2. If the app sends, stores or shows something else than before: change `android.md`, `ios.md`, `review-notes.md`, `app/src/privacy-text.ts` and the forms **first**.
3. Build, check, upload as before. **Start with 5%**, then 20%, 50% and all, with at least a day between [17]. The number never grows by itself.
4. More crashes than before? **Halt rollout**, and then a repaired version with a higher number. There is no way back to an old one.
5. An old version must go? The agent raises `APP_OLDEST` in `site/src/settings.ts`. People with older ones then read "Please update the app" on Home. Everything still works for them.

---

## 11. The App Store, later

Only when Android listeners stay (`HANDOVER-APP.md`, section 12, step 8). **Read the rules in `ios.md` again first,** because they change every few months.

1. **Join.** You need an iPhone, iPad or newer Mac with Touch ID, Face ID or a passcode, signed in to iCloud, and your photo ID. Install the app **Apple Developer**: Account, **Enroll Now**, **Individual**, your legal name, a photo of the ID, **Subscribe** [18]. US$99, about ₹9,100, each year. It renews itself until you cancel. In India, money from Apple gift cards works too. Apple confirms by email within about a day. Your legal name stands in the store as the seller.
2. On `https://appstoreconnect.apple.com`: **Business**, and accept the agreement that waits there. The one for paid apps is not needed.
3. **Apps**, plus sign, **New App**: `ios.md`, part 2.
4. **Pricing and Availability**: India only, price 0, and take the two ticks out for Macs and Vision Pro.
5. **Build:** `eas build --platform ios --profile production`, in `app/`. It asks **you** to sign in with your Apple account, and makes the keys by itself. No Mac is needed [10].
6. **Upload:** `eas submit --platform ios`. After 10 to 15 minutes the build is in App Store Connect. Row in `app/RELEASES.md`.
7. **Links:** the agent puts your Team ID (ten letters and digits, on `https://developer.apple.com/account` under Membership details, not secret) into `APP_TEAM` in `site/src/settings.ts` and publishes the website. The app has its half already.
8. **TestFlight** [19]: first **Internal Testing** with yourself, then **External Testing** with friends, by email or a public link. Under **Test Information** stand a short description and the mailbox. The first build for friends is reviewed by Apple. No number of testers or days is required: two weeks with ten people are wise. A build works for 90 days.
9. **App Information**, **App Privacy**, age rating, pictures, texts: `ios.md`, `pictures.md`.
10. The version page: **Build**, plus sign, choose it. Notes: `review-notes.md`. Release: **Manually release this version**. Then **Add for Review**, **Submit for Review** [20].
11. When it says "Pending Developer Release": **Release This Version**. It can take a day to show up.
12. **Updates:** "Release update over a 7-day period using phased release". Apple then goes through 1, 2, 5, 10, 20, 50 and 100% by itself, and you can pause it [21].

---

## 12. The rules, with address and day

All read on 24 December 2026. `…` stands for `https://support.google.com/googleplay/android-developer/answer`, `~` for `https://developer.apple.com/help/app-store-connect`.

| | Rule | Address |
|---|---|---|
| 1 | Test group of 12 for 14 days, questions afterwards | `…/14151465` |
| 2 | Check of a real phone | `…/14316361` |
| 3 | Papers for India | `…/15633622?hl=en&co=GENIE.CountryCode%3DIN` |
| 4 | From 15 February 2027: apps with more than 10 MB of DEX code need R8 | `…/12921780`, `…/18852573` |
| 5 | Expo: prices | `https://expo.dev/pricing` |
| 6 | How long a review takes, when changes go out | `…/9859751`, `…/9859654` |
| 7 | Opening the account, cards | `…/6112435` |
| 8 | Personal or organisation | `…/13634885` |
| 9 | Codes for email and phone | `…/10841920` |
| 10 | Expo: building, and who keeps the keys | `https://docs.expo.dev/build/setup/`, `https://docs.expo.dev/app-signing/managed-credentials/` |
| 11 | Expo: where the build numbers come from | `https://docs.expo.dev/build-reference/app-versions/` |
| 12 | Making an app | `…/9859152` |
| 13 | Internal and closed test | `…/9845334` |
| 14 | Google's key for the app | `…/9842756` |
| 15 | Release, release notes of 500 characters | `…/9859348` |
| 16 | Countries | `…/7550024` |
| 17 | Slow rollout, only for updates | `…/6346149` |
| 18 | Joining Apple from India | `https://developer.apple.com/help/account/membership/enrolling-in-the-app/` |
| 19 | TestFlight | `~/test-a-beta-version/testflight-overview` |
| 20 | Sending a version | `~/manage-submissions-to-app-review/submit-an-app` |
| 21 | Slow rollout at Apple | `~/update-your-app/release-a-version-update-in-phases` |
| | Expo: upload to Apple | `https://docs.expo.dev/submit/ios/` |

**What we could not see without an account:** the exact words of some buttons, the questions of the content rating, the list of tags, and how long Google checks papers. **What nobody has tried yet:** a build at Expo with our files outside `app/`, and `eas init` with our `app.config.ts`.
