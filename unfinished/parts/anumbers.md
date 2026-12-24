# anumbers

## Task

You are `anumbers`: "Your songs in numbers" in the phone app of Song Next Door (Expo, React Native). About 50 other agents build side by side. Worktree /home/user/wt/anumbers, branch app-anumbers, common branch app-build. Read /home/user/wt/RULES.md and /home/user/wt/WAVE2.md first (both binding), then /home/user/wt/WEB.md (numbers.ts), app/src/contracts.ts, HANDOVER-APP.md sections 2, 5, 7.1, 7.7.

1. The logic is the website's site/src/numbers.ts, which `wnumbers` writes at this moment on web-build: `numbers(lib, mine)`. Do not copy or change it. `mineOf(store)` comes from app/src/taste.ts (`amixes`).
2. src/pages/numbers.tsx, NumbersPage at the route /numbers, reached from Library: a street of painted houses that tells it in large painted words, one fact for each house: singers and films that come up most, languages and decades as bars drawn with plain views (a number on each, and a sentence for the screen reader), oldest and newest song, the song in most playlists, the month with most likes. A tap on a singer, film, language or decade leads to its list. With fewer than ten songs: what is missing and a way on. Warm and proud, not a grey statistic.
3. "Share": the phone's share window with a short text of the best three facts and the website's address. A picture only if it works with the packages that are there; no new package.
4. Everything is worked out on the phone, nothing is sent. No word or look of Spotify's.

It must feel like a finished music app and look like ours: painted walls, large titles, good in light and dark, at double text size and 360 pixels.

Tests: made-up libraries give exactly the right facts, nine songs, ties, songs without a year, songs that left our list, a library of 5,000 songs without a noticeable wait, labels for the screen reader.

You own app/src/pages/numbers.tsx, its route file and tests.

## Messages it got later

Base directory for this skill: /tmp/claude-0/bundled-skills/2.1.357/e239b6f6e35177ed0ef69211ed8ffbce/dataviz

# Data Visualization

A chart is **read by people and executed by you**. This skill turns "make it look
good" into a procedure with checks, so the result is right by construction rather
than by taste.

**The method here is design-system-agnostic.** Nothing in the procedure, the form
heuristic, the six checks, or the mark specs is specific to one product. A design
system supplies a small set of *parameters* (its ramps, a categorical order, a
diverging pair, a status palette, a texture, its surfaces, its filter components);
the method consumes them unchanged. A **validated default palette** is the
reference instance, fully specified in `references/palette.md`. To target your
brand, read that file's structure and substitute its values - touch nothing else.

> The single most important habit: **the color part is computable, so compute it.**
> Never eyeball whether a palette is colorblind-safe - run `scripts/validate_palette.js`.

## The procedure - do these in order

Color comes LAST. Most bad charts pick colors first. In a `show_widget` widget, the chart
module of its `read_me` wins: no validator or table view there.

1. **Pick the form.** What is the data's job - magnitude, identity, polarity, a
   single headline, change-over-time? The job picks the chart type, and sometimes
   the answer is *not a chart* (a stat tile or hero number). -> `references/choosing-a-form.md`

## Its last notes

- I'll start with the binding rules and contracts.
- Now the texts block and the page. I write against the shapes that `wnumbers` and `amixes` are using in their working copies.
