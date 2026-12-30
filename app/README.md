# Song Next Door: the phone app

The app for Android and iPhone. It uses the website's search and picks unchanged. It has run in two emulators, Android 7 and Android 16. It has not run on a real phone yet, and it is in no store.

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

Make a file that others can put on their Android phone (an APK). You need JDK 21 and Android's command line tools, no account:

```bash
npm run data && rm -rf android && npm run expo -- prebuild --platform android --no-install
cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a -Pexpo.useLegacyPackaging=true
node ../tools/release-check.mjs app/build/outputs/apk/release/app-release.apk
```

It has 24 MB and runs on Android 7.1 or newer (file 3 of 29 December also installs on 7.0, but gets no lists of next songs there). The second setting packs the libraries; without it the file has 47 MB. Only for `arm64-v8a` it would be about 17 MB, but cheap phones often have 32 bits. The file is signed with Expo's public test key: good for trying, not for a store. A version from the store cannot be installed over it.

| Read | For |
|---|---|
| `../HANDOVER-APP.md` | How the app works, its rules, and what is open |
| `AGENTS.md` | Commands, and what is easy to get wrong |
| `store/release.md` | The way into the stores, step by step, for the owner |
| `RELEASES.md` | The numbers of all uploads |
