# Notes for the reviewers of both stores

For the owner. Written on 24 December 2026 for version 1.0.0. The people who check the app see these notes, listeners never do. Put the address of our website in place of `<our address>`, and your phone number and mailbox where the text says so.

**Why so open?** Both stores forbid hidden features [1] [2], and Apple sends generic notes back [3]. So the notes name everything that is in the app but switched off. **Nothing here may be untrue on the day you send it.** Before every upload an agent compares it with the app.

Where they go:

- **Apple:** the version page, **App Review Information**, field **Notes**, at most 4,000 bytes [4]. The app needs no sign-in, so take that tick out.
- **Google** has no box for notes. The nearest place is **App content**, **Sign-in details**, **Add new instructions**, field **Any other instructions** [5]. We could not see how much fits, so there is a short text for it.

---

## 1. For Apple, version 1 without clips

<!-- at most 4000 bytes -->
```
Song Next Door helps people in India find the next song to listen to, Indian or international. There is no account, nothing to buy and no advert. Everything can be reached without signing in.

HOW TO TRY IT
1. The first start asks three questions: your languages, the music app you use, and if the app may tell us which picks you like. You can skip each one.
2. Open Search and type "tumhi ho", spelt wrongly on purpose. Open "Tum Hi Ho".
3. Below the song are five next songs, each with its reason. Like one, skip one, then tap "Five more": the next five follow your taps.
4. Add a song to a playlist and open Library.
5. Switch on airplane mode and close and open the app. Search, picks and library still work.
6. "Open the full song" opens the music app chosen in step 1, or its website, with a search for this song.

WHAT THE APP DOES ITSELF
The app is native and shows no web pages. Its search over 14,634 songs runs on the phone, forgives spelling and reads Hindi letters. The next songs come from our own work on 6.6 million plays of Indian songs and 15.9 million of international ones that 2,382 people share in public through ListenBrainz (open data, CC0). Without a connection, the phone works out the next songs by itself. The library has liked songs, playlists and history, and can be saved as a file and restored. No other app is needed for any of this.

WHAT PLAYS IN IT
Nothing in this version. The app contains no songs, covers, photos or lyrics. Names of songs, films and singers come from open data (ListenBrainz, MusicBrainz, Wikidata, all CC0), from Apple's Search API and from Apple's India chart feed.

WHAT IS IN THE CODE BUT OFF
1. Previews and covers of Apple's Search API. They are off. The app reads a small file on our website, https://<our address>/app.json, which says if they may be shown. It says no. We will change it to yes only for a version that you have reviewed with previews on, and with Apple's permission. Once on, the same file can take them away again within an hour if you ask us to. It can do one more thing: show "Please update the app" to people with an old version. This file can do nothing else.
2. A player for full songs by artists who have given us their permission in writing. No such song exists yet. It is off in this build and cannot be switched on from outside.

WHAT IT LOADS FROM OUR WEBSITE
Data about songs, never code, and without a new version of the app: a newer song list (names, films, singers, years), which replaces the one in the app, the lists of next songs, and new songs of Apple's India chart. So songs can be added, corrected or taken out. What the app can do stays the same.

DATA
The app has no tracking and no code of others for adverts, statistics or crash reports. If the user says yes to a clear question, it sends us a like or skip of a pick, or that a pick was opened: the two songs, the place in the list, why the song was there, the version of our song list, the time, and a random number that is new at every start. We cannot tell who it is, and we delete it after 180 days. The answer can be changed in Settings at any time.

CONTACT
<your name>, <your mailbox>, <your phone number with +91>
```

## 2. For Google, version 1 without clips

<!-- at most 500 characters -->
```
No sign-in. Try: Search, type "tumhi ho", open the song, see five next songs with reasons. Search, picks and library work offline. No songs, covers or lyrics in the app; full songs open in the music app the user chose. In the code but off: 30-second previews (our file https://<our address>/app.json says no; only on in a reviewed version) and a player for artists' own songs (cannot be switched on from outside). Newer song lists come from our site. That file can also ask for an update.
```

---

## 3. Later, with clips

Only with Apple's written yes in hand (`ios.md` and `android.md`, part 7).

### For Apple

Put this in place of "WHAT PLAYS IN IT" and point 1 of "WHAT IS IN THE CODE BUT OFF":

<!-- at most 1500 bytes -->
```
WHAT PLAYS IN IT
Previews of up to 30 seconds from Apple's Search API (lookup, country=IN). They are on in this version. A preview plays only after a tap, one at a time, and stops when the page is left. When it ends, nothing else starts. It is streamed and never saved. Beside every preview and cover is Apple's "Listen on Apple Music" badge, which opens that song, and the words "provided courtesy of iTunes". Apple's permission is attached.
Our file https://<our address>/app.json can take previews away within an hour if you ask us to. In the same way it can show "Please update the app". This file can do nothing else.
```

"WHAT IT LOADS FROM OUR WEBSITE" stays. In "DATA", put "a like or skip of a pick, or that its clip was played or it was opened" in place of "a like or skip of a pick, or that a pick was opened": with clips, a yes covers the clips too.

### For Google: the form for proof, before the upload

Google calls it "advance notice" [6]. Attach Apple's answer, whole, with date and sender.

<!-- at most 1500 characters -->
```
Our app Song Next Door (com.songnextdoor.app) shows 30-second previews and covers of songs. They come from Apple's Search API and stay on Apple's servers. We have Apple's permission to show them in this app: see the attached letter.
A preview plays only after a tap, one at a time. It is streamed and never saved, and nobody can download it. Beside each preview and cover is Apple's unchanged badge with a link to the song in Apple's store, and the words "provided courtesy of iTunes".
The app has no adverts, no payments and no income. Full songs do not play in it.
```

---

## 4. If a reviewer asks

Short, friendly, with one fact each. Never argue, never promise a date.

| They say | Answer | It is true because |
|---|---|---|
| The app is only a website, or only links | It shows no web page. Search, picks, playlists and history run on the phone, also in airplane mode: please try steps 2 to 5 of the notes. | `app/src/songs/songs.ts`, `app/src/store/store.ts`, tests 11 and 16 |
| Where do these songs come from? You need rights. | The app holds names only, from open data and Apple's feed. It has no sound, cover or lyrics. | `docs/SOURCES.md`, first table |
| You use a trademark or a singer's name | The names say what a song is called and who sings it. No name, logo or picture is in our icon, pictures or texts. We take out whatever you name. | `app/store/`, `pictures.md` |
| It sends data without asking | It sends nothing until the listener taps "Yes, send it". Both buttons look the same, and no answer means no. | `app/src/apple/votes.ts`, `app/src/apple/question.tsx`, test 32 |
| There is a hidden feature | It is named in our notes, with the address of the file that switches it. | Part 1 |
| Where can people delete their data? | Everything in the app goes with the app. What was sent has no name on it, so nobody can find it, and it is deleted after 180 days. | `app/src/privacy-text.ts` |
| Is this app connected with Apple, or with a music service? | No. The app and its texts say so. | `ABOUT.notConnected` in `app/src/texts.ts` |

---

## 5. The rules, with address and day

All read on 24 December 2026.

| | Rule | Address |
|---|---|---|
| 1 | Google: no hidden or sleeping features, nothing that is switched on from afar without being documented | `https://support.google.com/googleplay/android-developer/answer/17006354` |
| 2 | Apple 2.5.19: no hidden, dormant or undocumented features | `https://developer.apple.com/app-store/review/guidelines/`, `https://developer.apple.com/news/?id=vvzx6cul` |
| 3 | Apple 2.3.1: name features exactly in the notes, general words are sent back | the same page |
| 4 | Apple: the field Notes, 4,000 bytes | `https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information` |
| 5 | Google: sign-in details and other instructions | `https://support.google.com/googleplay/android-developer/answer/9859455` |
| 6 | Google: proof of permission before the upload | `https://support.google.com/googleplay/android-developer/answer/6320428` |
