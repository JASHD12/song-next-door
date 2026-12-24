# wkeys

## Task

You are `wkeys`: control by keyboard and use on large screens for the website of Song Next Door, built side by side with about 14 other agents. Worktree /home/user/wt/wkeys, branch web-wkeys, common branch web-build, port 8950, browser test 46. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then app.tsx, page.ts, listening.ts, video.ts, search-box.tsx, sheet.tsx, dock.tsx.

Build in site/src/keys.tsx:
1. `useKeys(page)`: "/" goes to the search box, "N" the next song in the queue, "P" the one before, "K" pause and go on (space only when nothing has the focus that uses it), "L" like the song on screen, "Q" opens and closes "Up next", "F" five more, "?" shows all keys. Single letters must not fire while somebody types, with Ctrl, Alt or Meta, inside a dialog where they make no sense, or while the focus is in YouTube's frame. The rules for access demand that single-letter keys can be switched off (WCAG 2.1.4): a switch in the help, kept only after the listener's yes to keeping things. On a site without full songs only the keys that make sense.
2. `<KeysHelp />`: a panel with the keys, opened by "?" and by a quiet link in the foot that only appears for people with a real keyboard (`hover` and `pointer: fine`), without breaking the equality of the drawn page and the first render.
3. Pausing and going on needs functions of video.ts (owner `wsleep`) and listening.ts (owner `wplay`): small insertions.
4. Large screens: go through start view, song page, lists, "Your songs" (when it is there) at 1280 and 1920 pixels with the dock open: does the dock cover something that cannot be scrolled free, are lines too long, is there empty space that looks forgotten? Repair it in your block of style.css, together with the owner's file.

Test 46: every key does what the help says; nothing happens while typing in the search box or a name field; switched off means off, also after a reload with a yes; screen reader and Tab order of the help.

You own keys.tsx and e2e/more/keys.cjs.

## Messages it got later

none

## Its last notes

- I'll start with the two binding documents, then the code.
- Handed over. Now a look at the glue as it stands: the common files, my marks, and the test kit.
- The Like button comes from wmine, then. Next the styles and the unit tests for the part that needs no browser.
- wmine has both on the way: `setKeys` is already on the common branch, and the question waits until my panel closes. Now the result of the unit tests.
