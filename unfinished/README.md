# Unfinished parts, 24 December 2026

This branch is only a safety copy. Nobody merges it: many parts stand here half done and untested. Its own files are those of the app's common branch.

- `RULES.md`, `WEB.md`, `WAVE2.md`: how the parts work together. `parts/<name>.md`: the task of each part and its last notes. `REPORTS.md`: what has been reported. `repairs.patch`: a reviewer's tried repairs of the player.
- Every branch below is saved as a parent of this commit. To go on with one: `git fetch origin <this branch>`, then `git branch <name> <commit>`.
- `glue` stopped in the middle of a merge: both sides of a clash stand in `app/src/go.ts`.
- Scratch tests to take out: `app/src/pages/probe.test.tsx` (songpage), `app/src/tmpcheck/` (visit).

| Branch | Commit | Last change |
|---|---|---|
| `app-adecades` | 68c793b29b15 | Merge branch 'app-build' into app-adecades |
| `app-amixes` | 435283a9d7ac | Merge branch 'app-build' into app-amixes |
| `app-anumbers` | 57b957fa6538 | Unfinished: anumbers, stopped by the usage limit on 24 December |
| `app-art` | dba9decb272e | Merge branch 'app-build' into app-art |
| `app-asharelist` | aaf484fcc8cb | Merge branch 'web-build' into app-asharelist |
| `app-asuggest` | fc26fb6ca86a | Merge branch 'app-build' into app-asuggest |
| `app-base` | 51d70a9d42ac | Unfinished: base, stopped by the usage limit on 24 December |
| `app-build` | 435283a9d7ac | Merge branch 'app-build' into app-amixes |
| `app-ci` | 1abb7db7df3d | Unfinished: ci, stopped by the usage limit on 24 December |
| `app-clipparts` | 225baae59c15 | Unfinished: clipparts, stopped by the usage limit on 24 December |
| `app-clips` | e5db0aa9d930 | Unfinished: clips, stopped by the usage limit on 24 December |
| `app-glue` | 4855341ed367 | Unfinished: glue, stopped by the usage limit on 24 December |
| `app-home` | 596123070fe8 | Unfinished: home, stopped by the usage limit on 24 December |
| `app-library` | 58b04984eed4 | Unfinished: library, stopped by the usage limit on 24 December |
| `app-player` | edbb4f4970cf | Merge branch 'app-build' into app-store |
| `app-playerui` | 19bc750da1d1 | Unfinished: playerui, stopped by the usage limit on 24 December |
| `app-rows` | f4f3d9ed754e | Merge branch 'app-build' into app-base |
| `app-save` | f48e13d6f4b7 | Unfinished: save, stopped by the usage limit on 24 December |
| `app-search` | a64b50375046 | Unfinished: search, stopped by the usage limit on 24 December |
| `app-settings` | bb495965ae5c | Unfinished: settings, stopped by the usage limit on 24 December |
| `app-songpage` | c29a8f7b3221 | Unfinished: songpage, stopped by the usage limit on 24 December |
| `app-songs` | 6171ddcb6f19 | Unfinished: songs, stopped by the usage limit on 24 December |
| `app-store` | 141f1e40ce71 | Unfinished: store, stopped by the usage limit on 24 December |
| `app-storetexts` | 3d5509cbd485 | Unfinished: storetexts, stopped by the usage limit on 24 December |
| `app-theme` | edbb4f4970cf | Merge branch 'app-build' into app-store |
| `app-visit` | 972790ec5a76 | Unfinished: visit, stopped by the usage limit on 24 December |
| `app-weblook` | 35f2479ab55f | Unfinished: weblook, stopped by the usage limit on 24 December |
| `app-whole` | 56ddacda04f1 | Unfinished: whole, stopped by the usage limit on 24 December |
| `join` | 965f0cffe05d | Merge branch 'app-build' into join |
| `join-web` | 5dc720634aca | The website's checks run on GitHub's machines, with the browser tests in four parts |
| `web-build` | 5dc720634aca | The website's checks run on GitHub's machines, with the browser tests in four parts |
| `web-wappjson` | 46acd08078d6 | Unfinished: wappjson, stopped by the usage limit on 24 December |
| `web-wdecades` | 8243f082fb9f | Unfinished: wdecades, stopped by the usage limit on 24 December |
| `web-wglue` | 7f80935c4c31 | The visitor's record no longer needs the page's file, so that the phone app can use it |
| `web-wimport` | 9ce8e9c52fe2 | Merge branch 'web-build' into web-wkeys |
| `web-wkeys` | 3528bc292add | Merge branch 'web-build' into web-wkeys |
| `web-wlists` | 33b0a4134a7d | Merge branch 'web-build' into web-wlists |
| `web-wmine` | 74ce6d715c4e | Unfinished: wmine, stopped by the usage limit on 24 December |
| `web-wmixes` | af884c9a22d4 | Unfinished: wmixes, stopped by the usage limit on 24 December |
| `web-wnumbers` | b6afcc158c09 | Unfinished: wnumbers, stopped by the usage limit on 24 December |
| `web-wplay` | 899682540077 | Unfinished: wplay, stopped by the usage limit on 24 December |
| `web-wradio` | d0180356d2c6 | Unfinished: wradio, stopped by the usage limit on 24 December |
| `web-wrelated` | 9ce8e9c52fe2 | Merge branch 'web-build' into web-wkeys |
| `web-wrepair` | 5dc720634aca | The website's checks run on GitHub's machines, with the browser tests in four parts |
| `web-wresume` | 5dc720634aca | The website's checks run on GitHub's machines, with the browser tests in four parts |
| `web-wsearch` | 9ce8e9c52fe2 | Merge branch 'web-build' into web-wkeys |
| `web-wshare` | d514d4ef4ef7 | Merge branch 'web-build' into web-wshare |
| `web-wsleep` | 250f96e36e39 | Unfinished: wsleep, stopped by the usage limit on 24 December |
| `web-wspeed` | 9ce8e9c52fe2 | Merge branch 'web-build' into web-wkeys |
| `web-wsuggest` | d429776b0eb1 | Unfinished: wsuggest, stopped by the usage limit on 24 December |
| `web-wtaste` | acdf37ab1cb9 | Unfinished: wtaste, stopped by the usage limit on 24 December |
| `web-wyour` | 4de0a72ed755 | Unfinished: wyour, stopped by the usage limit on 24 December |
