# For any agent working in `app/`

This is the phone app. `../HANDOVER-APP.md` decides everything about it: read its sections 1 to 4 first, then the section of your part. `../HANDOVER.md` has the rules that hold for both.

**After a fresh copy:** `npm ci`, then `npm run data`. It writes `src/data.ts` and the examples of the self-check page. Run it again after every new song list.

| Command | What it does |
|---|---|
| `npm run check` | Everything before a commit: data, types, tests, the code for both phones |
| `npx tsc --noEmit`, `npx jest src/links.test.tsx` | Types, and the tests that you touch |
| `npm run android`, `npm run ios` | Builds the app and starts it on a phone, emulator or simulator |
| `EXPO_PUBLIC_TEST=1 npm run android` | A test build: with the self-check page and the player. `EXPO_PUBLIC_SITE` names a computer that stands in for the site |
| `npm run expo -- prebuild --platform android` | Any other command of Expo. Do not call `npx expo` without `EXPO_NO_TELEMETRY=1`: it sends usage statistics |

**Where things are**
- `src/contracts.ts`: what the parts promise each other. `src/start.ts` makes the real parts, and pages get them from `useApp()`. Tests take `src/test/pretend.tsx`.
- `src/shared.ts`: the only way to the website's files. Search and ranking come from there, unchanged.
- `src/texts.ts`: every sentence on screen. `src/settings.ts`: addresses and built-in switches. `app.config.ts`: name, build number, permissions.

**Easy to get wrong**
- Never edit `src/data.ts`, `android/` or `ios/`. They are made anew.
- A new package or permission also goes into the lists of `src/rules.test.ts`, with the reason in the commit. No package that sends data.
- Take packages with `npm run expo -- install <name>`, so that the version fits. Never `npm audit fix`.
- Write `process.env.EXPO_PUBLIC_TEST` out in full. Only so does a normal build leave the test code out. `tools/look.mjs` checks it.
- Import our own files with their ending: `from "./shared.ts"`.
- More traps: section 4.6 of `../HANDOVER-APP.md`.
