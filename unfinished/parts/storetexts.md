# storetexts

## Task

You are `storetexts`: everything on paper that the phone app of Song Next Door needs for Google Play and the App Store and that can be prepared without an account. It is built side by side with about 20 other agents. Worktree /home/user/wt/storetexts, branch app-storetexts, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 1, 2, 3, 4.4, 5, 7.3 to 7.6, 10, 11, 12 (steps 7 and 8), 13 (tests 49 to 52), 15 and docs/OWNER.md in your worktree.

Write, for an owner who has never published an app, in the folder app/store/:
1. android.md and ios.md: name, short and long description, keywords, category, answers for the content rating, for Google's "Data safety" and Apple's "Privacy" forms, for encryption, target age, adverts, permissions, each with the reason in one sentence and the place in the code or handover that proves it. The descriptions promise only what the app does, name no other company as a feature, and use no word or look of Spotify's.
2. review-notes.md: the notes for the reviewers of both stores, including the switch of section 7.4 (no hidden switches), where clips come from and why the app is more than a website.
3. pictures.md: which five pictures to take in which size, in which order, with their one-line texts. No cover, clip or badge of Apple's in them (section 2).
4. release.md: every click from "no account" to "in the test group" and to the first release, with costs, waiting times and what only the owner can do, and app/RELEASES.md with its first empty table.

Look up today's rules of both stores on their own pages (sizes of pictures, length of texts, test group for new personal accounts, target API level, forms) instead of trusting your memory, and write the address and the date beside each rule. Where a rule is unclear or could stop the app, say so plainly at the top.

Compare your text about data with the code of the other agents once it is on app-build (src/apple/votes.ts, src/songs/, src/store/, src/privacy-text.ts, worker/src/event.ts) and correct what does not fit.

You own: app/store/** and app/RELEASES.md. Nothing is uploaded, no account is made, nobody is written to.

## Messages it got later

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`storetexts`** (a subagent; a coordinating session launched me and reads only my final report). The task, verbatim:

> You are `storetexts`: everything on paper that the phone app of Song Next Door needs for Google Play and the App Store and that can be prepared without an account. It is built side by side with about 20 other agents. Worktree /home/user/wt/storetexts, branch app-storetexts, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 1, 2, 3, 4.4, 5, 7.3 to 7.6, 10, 11, 12 (steps 7 and 8), 13 (tests 49 to 52), 15 and docs/OWNER.md in your worktree.
>
> Write, for an owner who has never published an app, in the folder app/store/:
> 1. android.md and ios.md: name, short and long description, keywords, category, answers for the content rating, for Google's "Data safety" and Apple's "Privacy" forms, for encryption, target age, adverts, permissions, each with the reason in one sentence and the place in the code or handover that proves it. The descriptions promise only what the app does, name no other company as a feature, and use no word or look of Spotify's.
> 2. review-notes.md: the notes for the reviewers of both stores, including the switch of section 7.4 (no hidden switches), where clips come from and why the a

This session is being continued from a previous conversation that ran out of context. The summary below covers the earlier portion of the conversation.


Summary:
## 1. Primary Request and Intent

I am the agent **`storetexts`** (a subagent; a coordinating session launched me and reads only my final report). The task, verbatim:

> You are `storetexts`: everything on paper that the phone app of Song Next Door needs for Google Play and the App Store and that can be prepared without an account. It is built side by side with about 20 other agents. Worktree /home/user/wt/storetexts, branch app-storetexts, common branch app-build. Read /home/user/wt/RULES.md first (binding), then HANDOVER-APP.md sections 1, 2, 3, 4.4, 5, 7.3 to 7.6, 10, 11, 12 (steps 7 and 8), 13 (tests 49 to 52), 15 and docs/OWNER.md in your worktree.
>
> Write, for an owner who has never published an app, in the folder app/store/:
> 1. android.md and ios.md: name, short and long description, keywords, category, answers for the content rating, for Google's "Data safety" and Apple's "Privacy" forms, for encryption, target age, adverts, permissions, each with the reason in one sentence and the place in the code or handover that proves it. The descriptions promise only what the app does, name no other company as a feature, and use no word or look of Spotify's.
> 2. review-notes.md: the notes for the reviewers of both stores, including the switch of section 7.4 (no hidden switches), where clips come from and why the a

## Its last notes

- Google's pages already bring news that the handover doesn't have (the six age groups, likes counted as "Other actions", a device check, the 90-day rule for deletion). Now Apple's pages.
- I have the facts I need. First the current state of the common branch, then the writing.
- The size note in my records was wrong: Apple's "Required" belongs to the large displays. I will write it correctly. Now the age item.
- India is not named there, so nothing more to do for age checks. Now I look at what the other parts have drafted, so that my texts match the real code.
- The release check reads my table, so I will use exactly its columns. A few open facts first: store languages for India, limits of the instruction box, and the rating form's categories.
- I have what I need. Now I write the first file, the Google Play one.
