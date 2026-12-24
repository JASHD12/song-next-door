# wappjson

## Task

You are `wappjson`: what the phone app needs from the website of Song Next Door, built side by side with about 14 other web agents and 20 app agents. Worktree /home/user/wt/wappjson, branch web-wappjson, common branch web-build, port 8960, browser test 47. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then `git show app-build:HANDOVER-APP.md` sections 2, 3 ("Changes to the website"), 7.4, 9.4, 11, 12 (steps 4 and 7) and 13 (tests 30, 50, 52), and vite.config.ts, tools/pages.ts, tools/ready.ts, tools/launch-check.ts, site/src/settings.ts, site/public/_headers, wrangler.jsonc, worker/src/.

Build:
1. /app.json, written by the build from two new lines in site/src/settings.ts, `APP_CLIPS = ""` and `APP_OLDEST = "1,1"`, exactly as in section 7.4: `VITE_APP_CLIPS` for tests on one's own computer; a build without clips writes `false` twice; kept by browsers for five minutes at most; the launch check refuses a value that makes no sense. Test 30 of the app's handover, on both kinds of build.
2. The page /app-privacy for the app, in the frame of the other plain pages, linked from /privacy. Its text comes from the app's one source, app/src/privacy-text.ts on app-build (owner `settings`, plain data without React): the build of the website must also work while the folder app/ is missing, and a unit test compares both texts when it is there.
3. Files for links into the app: /.well-known/assetlinks.json and /.well-known/apple-app-site-association, made by the build from settings (package name, fingerprint of the signing key, team id), and left out while those are empty, because only the owner gets them from the stores. The right content type in _headers, and a test that the local server hands them out. The launch check reminds of them.
4. Look at what the server says to an app: /api/event and /api/new without an Origin header, as section 7.5 of the app's handover promises. If a test for it is missing in worker/test, write it.

You own the new parts of settings.ts, tools/pages.ts, tools/ready.ts, vite.config.ts, site/app-privacy.html, site/public/_headers, e2e/more/app-files.cjs. List in your report what has to stand in docs/OWNER.md for the owner.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am `wappjson`, a subagent of a coordinating session. The task message (from the coordinator, user role), verbatim:

> You are `wappjson`: what the phone app needs from the website of Song Next Door, built side by side with about 14 other web agents and 20 app agents. Worktree /home/user/wt/wappjson, branch web-wappjson, common branch web-build, port 8960, browser test 47. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then `git show app-build:HANDOVER-APP.md` sections 2, 3 ("Changes to the website"), 7.4, 9.4, 11, 12 (steps 4 and 7) and 13 (tests 30, 50, 52), and vite.config.ts, tools/pages.ts, tools/ready.ts, tools/launch-check.ts, site/src/settings.ts, site/public/_headers, wrangler.jsonc, worker/src/.
>
> Build:
> 1. /app.json, written by the build from two new lines in site/src/settings.ts, `APP_CLIPS = ""` and `APP_OLDEST = "1,1"`, exactly as in section 7.4: `VITE_APP_CLIPS` for tests on one's own computer; a build without clips writes `false` twice; kept by browsers for five minutes at most; the launch check refuses a value that makes no sense. Test 30 of the app's handover, on both kinds of build.
> 2. The page /app-privacy for the app, in the frame of the other plain pages, linked from /privacy. Its text comes from the app's one source, app/src/

## Its last notes

- I'll start with the binding rules and the handover documents.
- The settings agent has taken both suggestions into its text. I'll check the state of my files, then write the checks and tests.
