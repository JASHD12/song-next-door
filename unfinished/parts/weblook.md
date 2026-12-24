# weblook

## Task

You are `weblook`: you run the phone app of Song Next Door (Expo SDK 58, React Native) in a browser, so that people can see and use it before there is a phone, and you judge it by eye. About 50 other agents build side by side. Worktree /home/user/wt/weblook, branch app-weblook, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then HANDOVER-APP.md sections 2, 4.4 to 4.7, 5, 6, 7 and app/src/contracts.ts, app/src/start.ts.

The app itself never gets a web version (handover, section 4.4): `react-native-web` and what it needs go only into a scratch copy under /tmp/claude-0/s/631886491561/scratchpad/weblook/, never into app/package.json.

1. Now, while the pages are still being written: get today's app-build running in Chromium (Playwright is installed, /opt/pw-browsers/chromium) at 360 by 780 and 412 by 915 pixels: `expo export --platform web` or Metro, with stand-ins for what a browser lacks (database in memory, files, sound, sharing). The song list comes from the repo. A small local server plays the website (/data/, /app.json with clips on or off, /api/new, /api/event) and Apple (/lookup as in e2e/fake-apple.cjs, with pictures of our own). No call may leave the machine.
2. A script app/tools/look/look.mjs (committed, small, with a note how to use it) that makes the copy, builds, and walks through the app: Welcome, Home (new and with a visit), Search with results, song page with cards, with clips on and off, the panels, Library, a playlist, Settings, the player with test sounds, the new pages of WAVE2.md; light and dark, normal and double text size.
3. As pages arrive on app-build: take pictures, read every one, and write down what looks unfinished, broken, cut off, empty, ugly or unlike the website's look. Repair small things yourself in the owner's file (small commits, handed over at once). Large ones go into your report with the picture's path.
4. At the end: three contact sheets as PNG for the owner (the whole app in light, in dark, and one listener's way from Welcome to a playlist) in /tmp/claude-0/s/631886491561/scratchpad/weblook/pictures/, and a folder with the exported web preview that opens from a plain local server.

Work until the other app-* branches are merged or quiet for twenty minutes.

## Messages it got later

none

## Its last notes

- I'll start with the two binding rule files, then the handover sections.
