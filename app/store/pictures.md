# Pictures for both stores

For the owner, and for the agent who takes them. Written on 24 December 2026. **No picture of the app has been taken yet:** they come from the finished app on a real phone or an emulator, never from a drawing or a browser.

## 1. What never gets into a picture

- **No cover, no clip button, no badge of Apple's** (`HANDOVER-APP.md`, section 2). Take all pictures while clips are off, as they are in version 1. Then none can be there. This stays so when clips come.
- **No name or logo of another music service.** So no picture of the second question at the start, and none of the panel "Open the full song".
- **No song with "Explicit" beside it,** and none whose title speaks of drink, drugs, weapons or sex. Apple wants pictures that a child of four may see, whatever the rating of the app [1].
- **No line "Self-check".** Only test builds have it. Take the pictures from a normal build.
- No hand, no frame of a phone, no "download now", no price, no praise, no numbers [1] [2].

**Names of singers and films** stand on the walls, because the app is about their songs. Google does not want names of famous people used to advertise [3]. We think that small names inside the app are fine. If Google objects, take the spare pictures of part 5.

---

## 2. The five, in this order

Most people see only the first two or three.

| | What is on the screen | The line above it | Alt text for Google (at most 140 characters) |
|---|---|---|---|
| 1 | The page of "Kesariya", scrolled to the top: its painted title, "Open the full song", and the top of the first pick | `Pick a song you love` | The page of a song. Its title is painted large on a coloured wall, with the film, the singers and a Like button. |
| 2 | The same page, scrolled down until two or three picks fill the screen and their reasons can be read | `Five to play next, each with its reason` | Next songs as coloured walls, each with its title, its reason, and buttons for Like and Skip. |
| 3 | Search, with `तुम ही हो` typed and the keyboard put away | `Search in English or Hindi letters` | A search in Hindi letters finds the song, with other songs of the same film below it. |
| 4 | A playlist of your own with about eight songs, called "Songs for the road" | `Make your own playlists` | A playlist called Songs for the road, with a coloured tile, title, film and singer for each song. |
| 5 | Home in the dark look, scrolled so that two languages can be seen | `Eleven languages, light or dark` | The first page in dark colours, with rows of painted houses for songs in Hindi and Tamil. |

**If the store gets only two** (Google's least number), take 1 and 2.

**Songs to use.** The picks are dealt anew each time, so look at every title before you take the picture, and tap "Five more" if one does not fit part 1.

- Pictures 1 and 2: "Kesariya", or "Tum Hi Ho", or "Lag Ja Gale Se Phir" for an older look. Their lists were read through on 24 December 2026: no title in the first dozen is rough.
- Not "Softly" and not "Vaathi Coming": among their next songs are "Cheques", "Master the Blaster" and others that are harmless, but look odd to a reviewer.
- Picture 4: songs from three or four languages, so that the tiles have different colours.

---

## 3. Sizes

| Store | What | Size in pixels | Kind | Where it comes from |
|---|---|---|---|---|
| Google | Icon | 512 × 512 | PNG with alpha, at most 1 MB | **Ready:** `app/store/icon-512.png` |
| Google | Wide picture ("feature graphic"), required | 1024 × 500 | PNG without alpha | **Ready:** `app/store/wide.png`. Alt text: "The name Song Next Door above a street of six painted houses with dark doors." |
| Google | Pictures 1 to 5 | 1080 × 1920 | PNG without alpha, at most 8 MB each | Part 4 |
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
4. Take each picture into one folder, named by its number: `adb exec-out screencap -p > shots/1.png`, on the simulator `xcrun simctl io booted screenshot shots/1.png`.
5. Put the lines above them, in the right sizes and without alpha:

   ```bash
   node app/store/pictures.cjs shots android
   node app/store/pictures.cjs shots iphone
   ```

   The lines come from the table in part 2. They take 14% of the picture, and Google allows 20% [2]. The finished ones are in `shots/android` and `shots/iphone`.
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

All read on 24 December 2026.

| | Rule | Address |
|---|---|---|
| 1 | Apple: advice for pictures, fit for all ages, no prices, no other platforms | `https://developer.apple.com/app-store/asset-best-practices/` |
| 2 | Google: sizes, lines at most a fifth of the picture, tidy bar, alt texts of 140 characters | `https://support.google.com/googleplay/android-developer/answer/9866151` |
| 3 | Google: no names of famous people, no logos of others without permission | `https://support.google.com/googleplay/android-developer/answer/9898842` |
| 4 | Apple: sizes, iPhone Duo from April 2027 | `https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications`, `https://developer.apple.com/news/?id=kkphp5qo` |
| 5 | Apple 2.3.3 and 2.3.10: pictures show the app in use, and no other phones | `https://developer.apple.com/app-store/review/guidelines/` |
