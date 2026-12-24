# art

## Task

You are `art`: pictures, fonts and licences of the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/art, branch app-art, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 2, 4.2, 4.4, 4.5 ("Fonts"), 12 ("Step 1 in detail", items 4 and 5) and 16 (tools/fonts.py) in your worktree, and tools/pictures.cjs and site/public/icon.svg of the website.

Build and hand over, quickest first because others need the files:
1. app/assets/fonts/: run tools/fonts.py (`pip install fonttools brotli` in a virtual environment in the scratchpad), three files, and OFL.txt beside them. Check with a script that letter widths equal what site/src/sign.ts assumes.
2. app/assets/apple-music-badge.svg, byte for byte the website's file.
3. app/assets/icon.png (1024 by 1024, yellow up to the edges, no transparency) and icon-front.png (the door alone, transparent, inside the middle 60%), a one-colour icon for Android's themed icons, and a quiet start picture in the app's colours for light and dark if app.config.ts can take one without a new package. Draw them from site/public/icon.svg with a script app/tools/pictures.cjs that uses the Playwright of the website, so that they can be made again. Look at every picture you made (Read the PNG).
4. app/tools/licences.mjs: writes app/src/licences.ts with name, version, licence and text of every package that ends up in the app, plus the title font, the song data (ListenBrainz, MusicBrainz, Wikidata, as credited on the website's About page) and our own licence. Without needless repetition: one text for many packages with the same words. Keep the file small, below 150 KB if you can. A test compares it with package-lock.json, so that nobody forgets to renew it.

You own: app/assets/**, app/tools/{fonts.py,pictures.cjs,licences.mjs}, app/src/licences.ts and its test.

## Messages it got later

none

## Its last notes

- The hairline is gone. In a round cut the door sits a little too high, though. I'll compare a calmer centre before I hand it over.
- The fourth row (scale 9, centre 32.7/35.6) looks balanced in every cut and stays inside Android's safe circle. I'll take it, redraw and hand over the icons.
- Icons are good in every cut. Hand over now, then the start picture and the licences.
- The list covers all 39 packages found in the real bundle. The same MIT words still repeat 30 times, so I'll share those too, then add the test and hand over.
- The settings page for licences is being written right now, and `base` already uses my one-colour icon. Let me see which shape the page expects.
- The settings page uses exactly the shape I handed over. Now the start picture: first I look at what Expo makes of the present settings, in a copy outside the repo.
