# settings

## Task

You are `settings`: Settings, About, Privacy and licences in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/settings, branch app-settings, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 5 ("Save and restore"), 7.1, 7.4 to 7.7, 11, 13 (tests 21, 23, 29, 31, 32) in your worktree, and the website's about.html, privacy.html and terms, HANDOVER.md section 2 and docs/SOURCES.md for the credits.

Build in src/pages/ (route files under (library): settings.tsx exists from `glue`; add about.tsx, app-privacy.tsx and licences.tsx beside it and tell `glue` in your report):
1. settings.tsx, SettingsPage: languages (several), the usual app (UsualApp), the question about likes and skips with today's answer and the same words as section 7.5, "Clear history" after a second question, "Save my library", "Restore" with a clear result in words (how much was added, or "This file is not a saved library."), About, Privacy, Licences, Contact, the version and build number. "Save data" only when the player is on.
2. about.tsx: what the app is, where songs and picks come from, the credits that the licences of the data demand, that we are not connected with Apple, YouTube, Spotify, Amazon or JioSaavn. Short, plain, warm.
3. app-privacy.tsx: what stays on the phone, what is sent and only after a yes, for how long it is kept, what Apple and our server see when the app loads something, how to delete everything. Every sentence must be true for the code: read src/apple/votes.ts, src/songs/, worker/src/event.ts and worker/src/ before you write it. The same text will become the page /app-privacy on the website, so keep it in one place (src/privacy-text.ts, plain data without React).
4. licences.tsx: from src/licences.ts of `art`.

Build on src/parts/ (`theme`), src/apple/parts.tsx, src/store/file.ts and useApp(); in tests use `pretendApp` of src/test/pretend.tsx (from `glue`).

Tests: every setting is kept and works at once; a no after a yes stops sending; restore with a good, a broken, a foreign and a too big file, and giving up in the middle; the texts name no service beside Apple's things; labels for the screen reader.

You own: src/pages/{settings,about,app-privacy,licences}.tsx, src/privacy-text.ts, their route files and tests.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent `settings`, one of about 20 agents building the phone app **Song Next Door** (Expo 58, React Native) side by side. Another agent (the coordinator) launched me; it only reads my final report. The task, verbatim:

> You are `settings`: Settings, About, Privacy and licences in the phone app of Song Next Door (Expo, React Native), built side by side with about 20 other agents. Worktree /home/user/wt/settings, branch app-settings, common branch app-build. Read /home/user/wt/RULES.md first (binding), then app/src/contracts.ts and HANDOVER-APP.md sections 2, 5 ("Save and restore"), 7.1, 7.4 to 7.7, 11, 13 (tests 21, 23, 29, 31, 32) in your worktree, and the website's about.html, privacy.html and terms, HANDOVER.md section 2 and docs/SOURCES.md for the credits.
>
> Build in src/pages/ (route files under (library): settings.tsx exists from `glue`; add about.tsx, app-privacy.tsx and licences.tsx beside it and tell `glue` in your report):
> 1. settings.tsx, SettingsPage: languages (several), the usual app (UsualApp), the question about likes and skips with today's answer and the same words as section 7.5, "Clear history" after a second question, "Save my library", "Restore" with a clear result in words (how much was added, or "This file is not a saved library."), About, Privacy,

## Its last notes

- Let me check in the real store what "Clear history" does with skips, because the privacy text must say how each thing is deleted.
- While `save` answers, the tests. First how the others write theirs with the real parts:
- I want one About sentence to be exact: which 12,000 songs the app knows. Checking how the list is made, and what the thanks really have to say:
- Now `settings.tsx` and the shared line for lists. `file.ts` isn't on the common branch yet, so I put a temporary, uncommitted stand-in with `save`'s two signatures into my worktree for type checks.
- The library's store is on the common branch now. Votes, clips and songs are still placeholders, so the checks against them come later. The tests for Privacy and Licences:
- A fair wish, and it's my file: the head should say how the website gets the text. I'll change that while the tests run.
