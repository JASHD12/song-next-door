# Song Next Door: the phone app

The app for Android and iPhone. It uses the website's search and picks unchanged. It is built and tested on a pretend phone. It has not run on a real one yet, and it is in no store.

You need Node 22.19 or newer.

```bash
npm ci                 # here, and once in the folder above
npm run data           # writes the built-in song list
npm run check          # data, types, tests, the code for both phones
```

See a page in a browser, as a picture:

```bash
node tools/look/look.mjs /library
```

Start a test build on an Android phone or emulator. You need Android Studio:

```bash
rm -rf android && EXPO_PUBLIC_TEST=1 npm run android -- --variant release
```

| Read | For |
|---|---|
| `../HANDOVER-APP.md` | How the app works, its rules, and what is open |
| `AGENTS.md` | Commands, and what is easy to get wrong |
| `store/release.md` | The way into the stores, step by step, for the owner |
| `RELEASES.md` | The numbers of all uploads |
