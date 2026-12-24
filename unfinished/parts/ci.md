# ci

## Task

You are `ci`: the automatic checks on GitHub for Song Next Door (a Preact website and an Expo app in app/), built side by side with about 20 other agents. Worktree /home/user/wt/ci, branch app-ci, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 2, 4.4, 4.6, 4.7, 11, 12 ("Step 1 in detail", items 7 to 9 and the table of the four jobs) and 13 (all tests marked E) in your worktree, and package.json, .node-version, docs/OWNER.md of the repo.

Build:
1. .github/workflows/checks.yml with the four jobs of the table: Website, App, Android (installable test app signed with the debug key and kept as an artifact, `aapt2 dump permissions` against the list of section 4.4, emulator with KVM, Maestro), iPhone (simulator, without signing, Maestro). Started by every push and by hand, older runs of the same branch are cancelled, least rights (`permissions: contents: read`), actions of others pinned to a commit. Look up the current versions, runner images, Xcode and action commits in their documentation and repositories instead of trusting your memory; note each source in a comment. Caches for npm, Gradle and CocoaPods, time limits for every job. The phone jobs must work even if the website is not online: the build has EXPO_PUBLIC_TEST=1, and test 16 needs a build whose EXPO_PUBLIC_SITE is set.
2. app/flows/: Maestro flows, small and steady, found by labels and ids, not by places on the screen: start.yaml (self-check ends with "0 wrong of"), find.yaml (Welcome, search "tumhi ho", open, five cards, one card further, Back), library.yaml (Like, new playlist, add, restart, still there), offline.yaml (test 16, airplane mode from the first start), player.yaml (test 42, Android, a test sound). Write them against the texts in src/texts.ts and the pages on app-build, and adapt them when the pages arrive.
3. app/tools/release-check.mjs (test 49): looks into a finished APK: no self-check, no plain http, only the permissions of section 4.4, a higher build number than the last one in app/RELEASES.md. With a unit test on small made-up inputs.

You cannot push to GitHub or see a run from here; the coordinator pushes and will send you the logs. So check everything that can be checked here: YAML with `actionlint` (or its schema), every shell line of the workflow by running it as far as this machine allows (`npx expo prebuild` for both phones in a scratch copy outside the worktree, through /home/user/wt/heavy), Maestro files with its own syntax check.

You own: .github/**, app/flows/**, app/tools/release-check.mjs and its test.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the subagent **`ci`**: I build the automatic checks on GitHub for **Song Next Door** (a Preact website and an Expo app in `app/`), side by side with about 20 other agents. Worktree **/home/user/wt/ci**, branch **app-ci**, common branch **app-build**. I own only `.github/**`, `app/flows/**`, `app/tools/release-check.mjs` and its test.

To build (from the task):
1. **`.github/workflows/checks.yml`** with four jobs (Website, App, Android, iPhone). Started by every push and by hand, older runs of the same branch cancelled, `permissions: contents: read`, actions of others pinned to a commit, sources noted in comments, caches for npm/Gradle/CocoaPods, time limits for every job. Phone jobs must work even if the website is not online (`EXPO_PUBLIC_TEST=1`); test 16 needs a build whose `EXPO_PUBLIC_SITE` is set.
2. **`app/flows/`**: `start.yaml`, `find.yaml`, `library.yaml`, `offline.yaml`, `player.yaml` (Maestro), found by labels and ids, not by places on the screen; written against `src/texts.ts` and the pages on app-build, adapted when the pages arrive.
3. **`app/tools/release-check.mjs`** (test 49) with a unit test on small made-up inputs.

I cannot push to GitHub or see runs; the coordinator pushes and sends logs. So everything that can be checked here must be checked here.

**Fina

## Its last notes

- I stop my trial build for now, because it only adds to the load. The tests under `e2e/more` are not on the common branch yet, so I look at how the others load them.
- That was my own stop (exit 143). Now I need to know how `run.cjs` loads the additional tests, and what one of those files looks like.
- The engine's packages are pinned, so I check that they exist ready-made for the Python of GitHub's machine. And I check whether the website's branch has the folder `app/` at all.
- The website's branch has no `app/` yet, so the App jobs must be able to skip themselves there. I look up the commit for the Python action, and then write the first part.
- Version 7.1.0, and the image even has the same Python 3.13.18 as this machine. Now the two files.
- Handed over as commit `9a94523`. I tell the coordinator, and in the meantime try one small part with a real browser.
