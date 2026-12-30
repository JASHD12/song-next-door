# Pictures for both stores

For the owner, and for the agent who takes them. Written on 24 December 2026, new look on 30 December. **Everything for Google is ready to look at:** the icon, the wide picture and five pictures of the app. The five were taken on 29 December from the finished app, in an emulator with Android 16. Pictures of the app come from a real phone or an emulator, never from a drawing or a browser.

**All on one sheet,** with the icon as phones cut it, down to 24 pixels: `node app/store/sheet.cjs sheet.png`.

## 1. What never gets into a picture

- **No cover, no clip button, no badge of Apple's** (`HANDOVER-APP.md`, section 2). Take all pictures while clips are off, as they are in version 1. Then none can be there. This stays so when clips come.
- **No name or logo of another music service.** So no picture of the second question at the start, and none of the panel "Open in app".
- **No song with "Explicit" beside it,** and none whose title speaks of drink, drugs, weapons or sex. Apple wants pictures that a child of four may see, whatever the rating of the app [1].
- **No line "Self-check".** Only test builds have it. Take the pictures from a normal build.
- No hand, no frame of a phone, no "download now", no price, no praise, no numbers [1] [2].

**Names of singers and films** stand on the walls, because the app is about their songs. Google does not want names of famous people used to advertise [3]. We think that small names inside the app are fine. If Google objects, take the spare pictures of part 5.

---

## 2. The five, in this order

Most people see only the first two or three.

| | What is on the screen | The line above it | Alt text for Google (at most 140 characters) |
|---|---|---|---|
| 1 | The page of "Tum Hi Ho" in the dark look: its picture, film, singer, Like, and the first next song | `A song you love, and what to play next` | The page of a song in dark colours: its own drawn tile, its film and singer, a Like button, and the first next song below. |
| 2 | The same page in the light look, scrolled down until three next songs can be read | `Every next song comes with its reason` | Three next songs as coloured cards, each with its reason on the upper edge and buttons for Like, Skip and Open in app. |
| 3 | Search before typing: the languages, and the decades below them | `Choose a language, or go back in time` | The search page with buttons for languages, most in their own letters, and doors for the 2020s, 2010s, 2000s and 1990s. |
| 4 | A playlist of your own, dark, with "Songs that fit this playlist" | `Playlists, with ideas for songs that fit` | A playlist called Rain at night, and below it songs that fit, each with its reason and an Add button. |
| 5 | Home in the dark look, after some songs: "Next after Tum Hi Ho" | `Home goes on from your last song` | The first page in dark colours: a search box, and next songs as coloured cards, each with its reason. |

**If the store gets only two** (Google's least number), take 1 and 2.

**Songs to use.** The picks are dealt anew each time, so look at every title before you take the picture, and tap "Five more" if one does not fit part 1.

- Pictures 1 and 2: "Kesariya", or "Tum Hi Ho", or "Lag Ja Gale Se Phir" for an older look. Their lists were read through on 24 December 2026: no title in the first dozen is rough.
- Not "Softly" and not "Vaathi Coming": among their next songs are "Cheques", "Master the Blaster" and others that are harmless, but look odd to a reviewer.
- Picture 4: one song in the playlist is enough. What fits it stands below, and there each line has a reason.

---

## 3. Sizes

| Store | What | Size in pixels | Kind | Where it comes from |
|---|---|---|---|---|
| Google | Icon | 512 × 512 | PNG with alpha, at most 1 MB, square: Google rounds the corners by 30% itself [6] | **Ready:** `app/store/icon-512.png` |
| Google | Wide picture ("feature graphic"), required | 1024 × 500 | PNG without alpha | **Ready:** `app/store/wide.png`. Alt text: "The name Song Next Door over a street at night: six coloured houses with round tops, patterns and closed doors." |
| Google | Pictures 1 to 5 | 1080 × 1920 | PNG without alpha, at most 8 MB each | **Ready:** `app/store/shots/android/`. New ones: part 4 |
| Google | Tablets | Leave empty | | The app was not tried on tablets |
| Apple | Icon | Nothing to upload | | It is inside the app: `app/assets/icon.png` |
| Apple | Pictures 1 to 5, large screens | 1320 × 2868 | PNG without alpha | Part 4 |
| Apple | Pictures 1 to 5, medium screens | 1206 × 2622 | PNG without alpha | Part 4 |
| Apple | iPad | Leave empty | | `supportsTablet: false` in `app/app.config.ts` |
| Apple | **iPhone Duo, from April 2027** | 1398 × 2034 (closed) and 2007 × 2853 (open) | PNG without alpha | Not prepared: see below |
| Both | Video | None | | Not required |

- **Apple's page speaks with two tongues** [4]: at the top it calls the medium size the required one, further down it makes smaller ones out of the large ones. With both sizes nothing can go wrong.
- **iPhone Duo is a phone that folds.** From April 2027 Apple wants pictures of it from every app that is made with the new tools [4]. The app has never been seen on such a screen. An agent has to look at it in Apple's simulator first, then take the same five.
- Google shows an app in more places if it has at least four pictures of 1080 pixels or more [2]. We have five.
- **The five could be sharper.** The emulator's screen was 720 pixels wide, so each was made larger by a tenth. The letters are clear. Take them again on a screen of 1080 pixels if you make a new build anyway.
- **The wide picture** has no sign on purpose: Google does not want the icon once more, nor pure black or dark grey, nor words like "new" or "free", and what counts has to stand in the middle [2].
- **The icon in the app** has the same yellow sign as the website. Android cuts it into a circle or another shape, and only the middle 66 of 108 parts are safe [7]. Our door reaches 32.8 from the middle, where 33 are allowed, and is 43 wide and 51 high, where Google asks for 48 to 66. In one colour, for themed icons, only its dark lines are left. `node app/tools/pictures.cjs` draws all of them from `site/public/icon.svg`.

---

## 4. How to take them

For an agent, or for you with an agent beside you. No Mac is needed for Android.

1. Make a normal build, without `EXPO_PUBLIC_TEST`, and start it on an emulator or phone with a screen of 1080 × 1920 pixels or more, text size as delivered.
2. Fill it by hand: answer the first two questions with Hindi and Tamil and with "Ask me each time", like some songs, make the playlist.
3. Tidy the bar at the top: no messages, full battery, full signal [2].

   ```bash
   adb shell settings put global sysui_demo_allowed 1
   for c in "enter" "clock -e hhmm 0941" "battery -e level 100 -e plugged false" "network -e wifi show -e level 4 -e mobile show -e datatype none -e level 4" "notifications -e visible false"; do adb shell am broadcast -a com.android.systemui.demo -e command $c; done
   ```

   On an iPhone simulator: `xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3`
4. Take each picture into `app/store/shots`, named by its number, `.png` or `.jpg`, and delete the old one of that number: `adb exec-out screencap -p > app/store/shots/1.png`, on the simulator `xcrun simctl io booted screenshot app/store/shots/1.png`.
5. Put the lines above them, in the right sizes and without alpha:

   ```bash
   node app/store/pictures.cjs app/store/shots android 48
   node app/store/pictures.cjs app/store/shots iphone
   ```

   The number at the end is how many pixels are cut off above and below, where the phone has its own bars. 48 is right for a screen of 720 pixels. Without a number nothing is cut off, then step 3 counts.

   The lines come from the table in part 2. They take 15% of the picture, and Google allows 20% [2]. The finished ones are in `android` and `iphone` in the same folder.
6. **Look at every one at its full size** and go through part 1 once more. Then upload.

For the iPhone the pictures must come from an iPhone or its simulator. Android has another font and another bar at the top, and Apple refuses pictures of other phones [5].

---

## 5. Spare pictures without names of singers

| Instead of | Take | Line |
|---|---|---|
| 1 | The first question at the start: "Which languages do you listen to?" | Start with your languages |
| 2 | Search before typing, with the eleven languages | Eleven languages to choose from |
| 3 | The page About, "How we find the next one" | See how the picks are made |
| 4 | The question about likes in Settings | Your songs stay on your phone |

---

## 6. The rules, with address and day

All read on 24 December 2026. Numbers 2, 3, 6 and 7 read on 30 December.

| | Rule | Address |
|---|---|---|
| 1 | Apple: advice for pictures, fit for all ages, no prices, no other platforms | `https://developer.apple.com/app-store/asset-best-practices/` |
| 2 | Google: sizes, lines at most a fifth of the picture, tidy bar, alt texts of 140 characters | `https://support.google.com/googleplay/android-developer/answer/9866151` |
| 3 | Google: no names of famous people, no logos of others without permission | `https://support.google.com/googleplay/android-developer/answer/9898842` |
| 4 | Apple: sizes, iPhone Duo from April 2027 | `https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications`, `https://developer.apple.com/news/?id=kkphp5qo` |
| 5 | Apple 2.3.3 and 2.3.10: pictures show the app in use, and no other phones | `https://developer.apple.com/app-store/review/guidelines/` |
| 6 | Google: the icon for the store, square, without shadow, sRGB | `https://developer.android.com/distribute/google-play/resources/icon-design-specifications` |
| 7 | Android: layers of 108 parts, 66 of them safe, the sign 48 to 66, one layer in one colour | `https://developer.android.com/develop/ui/views/launch/icon_design_adaptive` |
