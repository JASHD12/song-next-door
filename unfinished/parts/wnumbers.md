# wnumbers

## Task

You are `wnumbers`: "Your songs in numbers" on the website of Song Next Door, a look back at what a listener likes and plays, built side by side with about 14 other agents. Worktree /home/user/wt/wnumbers, branch web-wnumbers, common branch web-build, port 8920, browser test 43. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding), then lists.ts, words.ts, wall.ts, sign.ts, style.css, tools/pictures.cjs.

Build:
1. site/src/numbers.ts: `numbers(lib, mine)`: worked out on the device from likes, lists and lately played songs: how many songs, the five singers and films that come up most, languages, decades, the oldest and the newest song, the song that stands in most lists, the month in which most was liked. Only what is true and worth saying: a number needs at least ten songs behind it; ties are named together or left out; unknown years and languages are not counted and it says so.
2. site/src/numbers.tsx, `<Numbers page lib own />` at /?my=numbers: a street of painted houses that tells it in large painted words, one fact for each house, bars for decades and languages drawn with plain HTML and CSS (colours from the walls, a number on each bar, a table for the screen reader). Warm and proud, not a grey statistic. With fewer than ten songs: what is missing and a way on.
3. "Share as a picture": a picture of 1080 by 1920 pixels drawn on a canvas on the device, with our colours, the painted title font and the site's name, no covers, no photos, nothing sent to us; through the phone's share window, otherwise as a download. Letters of all our languages must come out right. No button where the browser cannot do it.

No word or look of Spotify's ("Wrapped" and so on).

Test 43: made-up likes give exactly the right facts; nine songs give the way on; the picture is a PNG of the right size and is not empty; no call leaves the page.

You own numbers.ts, numbers.tsx, e2e/more/numbers.cjs.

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

- RULES.md is binding for me and has changed, so I'll re-read it before going on.
- More has been handed over already; I'll take it in, then write the logic.
- Now I know the seams. Let me check the pieces I want to reuse from the start page (language names in their own letters, the door) and whether anyone else needs numbers from me.
- I have the picture. Now the logic: first the facts, each with the rule "ten songs behind it, ties together or not at all, unknown not counted".
- Now the logic for real, written around one gate (`enough`) so that no number can slip past the rule of ten.
- That change is my own script's edit; let me re-read the file to be sure it stands as I meant it.
