# wimport

## Task

You are `wimport`: "Bring your playlist" on the website of Song Next Door: listeners paste or open a list of songs from another app, and get it here as an own list with suggestions. About 50 other agents build side by side. Worktree /home/user/wt/wimport, branch web-wimport, common branch web-build, port 9040, browser test 52. Read /home/user/wt/RULES.md, /home/user/wt/WEB.md and /home/user/wt/WAVE2.md first (all binding), then search.ts, fold.ts, library.ts, mine.ts, words.ts, check/search.json. search.ts stays as it is.

1. site/src/bring.ts, plain functions without network: `readSongs(text): { title: string; singer?: string; film?: string }[]` understands lines such as "Tum Hi Ho - Arijit Singh", "Arijit Singh – Tum Hi Ho", numbered lines, times at the end, and CSV or TSV files with a head line in the usual words (track, title, artist, album …), quotes and other separators, up to 1,000 songs and 1 MB. `match(lib, songs): { sure: number[]; unsure: { asked: string; rows: number[] }[]; missing: string[] }`: title and singer must both fit for "sure" (compare through `fold`, forgive the usual spellings and additions such as "From …", "feat.", "Remastered", but never take a remix, cover, live or other-language version for the original); in doubt it is unsure. 1,000 songs in less than a second on this machine, in pieces so that the page stays quick.
2. site/src/bring.tsx, the page /?my=bring (add the word to `My` in address.ts and the page in app.tsx by small insertions), reached from "Your songs": a field to paste, "Open a file", then: found songs, unsure ones with up to three to choose from, and those we do not have by name; "Make a list" with a name. One sentence says that everything stays on this device: the text is never sent.
3. The other way: "Take this list with you" on an own list: copies "Title - Singer" lines, or saves a CSV file that other programs can read. Text that begins with `=`, `+`, `-` or `@` must not become a formula in a spreadsheet.
4. No names of other music services in buttons or titles; a plain hint such as "Most music apps and tools can export a list as text or CSV" is enough.

Measure and report with the real list: take 500 random songs of ours, disturb their spelling and order in ten usual ways, and count right, unsure, wrong and missing. Wrong must stay below 1 percent.

Test 52: paste ten lines, choose one unsure song, make the list, find it in "Your songs"; a file with `<script>` in it shows as text; 1,000 lines; nothing leaves the page.

You own bring.ts, bring.tsx, e2e/more/wimport.cjs (add its name to the list in run.cjs).

## Messages it got later

none

## Its last notes

- I'll start with the binding rules and the files named.
