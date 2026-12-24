# Every build that went to a store

**One row for each upload, also for test groups and for builds that were refused.** The newest stands at the bottom. Write the row on the day of the upload, before you begin the next build.

- **Phone** is `Android` or `iPhone`, exactly so. `release-check.mjs` in `app/tools/` reads all rows, and stops an Android build whose number is not higher than Android's last one (test 49 of `HANDOVER-APP.md`). It cannot look into a build for the iPhone: compare `buildNumber` with the last iPhone row yourself.
- **Build** is `versionCode` (Android) or `buildNumber` (iPhone) in `app.config.ts`. A store never takes the same number twice, so it goes up by one with every upload. Both phones count for themselves.
- **Version** is what listeners see, such as 1.0.0.
- **Where to**: internal test, closed test, TestFlight, or store. Later the share of listeners, such as "store, 20%".

A row looks like this: `| 2027-02-01 | Android | 1 | 1.0.0 | Closed test | First build for the group |`

| Day | Phone | Build | Version | Where to | What is new, or what happened |
|---|---|---|---|---|---|

Nothing has been uploaded yet (24 December 2026).
