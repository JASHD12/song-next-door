# base

## Task

You are `base`: you make the Expo project that about 20 other agents are waiting for, so your first part must be there within minutes. Worktree /home/user/wt/base, branch app-base, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 2, 4, 12 ("Step 1 in detail"), 13 (tests 1 to 5) and 16 in your worktree.

**Part 1, as fast as you can.** Make the project with the exact commands and versions of section 4.4 (create it in an empty temporary folder and copy it over, because app/ already holds src/contracts.ts; set EXPO_NO_TELEMETRY=1). Remove what the tool adds (section 4.6). Put in place: package.json with a package-lock.json, metro.config.js, jest.config.js, tsconfig.json, app.config.ts, .gitignore, tools/data.mjs, src/shared.ts, src/data.ts, src/settings.ts, src/selfcheck/, src/check.test.ts, src/rules.test.ts, all as in sections 4.4 and 16. Add the lines of "Step 1 in detail", item 3, to the .gitignore of the repo. As soon as `npx tsc --noEmit` and one jest test run: commit, hand over to app-build, make sure /home/user/wt/base/app/node_modules is complete, and create the file /home/user/wt/base.ready. Pages in src/app/ and the stand-ins in src/test/ belong to the agent `glue`; until they are there, leave out what needs them.

**Part 2.** The scripts of item 7 in app/package.json, a short app/AGENTS.md, test 3 with the list of allowed packages and the permissions from `npx expo config --type introspect --json`, the self-check in Jest ("0 wrong of 1112"), and `npx expo export` for both phones once glue's pages are on app-build (through /home/user/wt/heavy). A normal build must not contain the self-check page. If `expo export` needs pictures that `art` has not handed over yet, wait for them.

You own: every file directly in app/ (except assets/), app/tools/data.mjs, app/src/{shared,data,settings,check.test,rules.test}.ts and app/src/selfcheck/. `npm run check` of the website must not suffer: check that the website's `npm run typecheck` and `npm test` ignore app/.

## Messages it got later

none

## Its last notes

- The template brings a start picture of its own. Let me see what a listener would see at every start.
- The page test ran into Jest's limit of 5 seconds. With 20 agents on 4 cores that says more about the machine than about the test. Let me measure before I change anything.
- Part 2 is on `app-build` (`f4f3d9e`). Now the start picture. How does this SDK want it done, and can it work without a new package?
- The door works on yellow and in the dark. The scratch folder is shared with the other agents, so I'll first move my things into a folder of my own. Then I'll add the package.
- The package is in. The lockfile changed more than I expected, so I'll check what moved there before I trust it.
- Exactly one new package, the rest are labels. Now the setting, the lists of test 3, and a native project in the scratch copy to see the result.
