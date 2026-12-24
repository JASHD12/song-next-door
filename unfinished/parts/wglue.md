# wglue

## Task

You are `wglue`: you open the website of Song Next Door for about 14 other agents who add playlists, mixes, radio and more at the same time. They wait for your first part, so be quick. Worktree /home/user/wt/wglue, branch web-wglue, common branch web-build, port 8810. Read /home/user/wt/RULES.md and /home/user/wt/WEB.md first (both binding).

**Part 1, within minutes, handed over to web-build at once:**
- address.ts: the new addresses of WEB.md with their functions and unit tests. page.ts: the new views, `page.own`, `follow()` for them, and one marked place for each agent who adds a method. app.tsx: shows the new views and has marked places. A quiet link "Your songs" in the head of every page, drawn by the build too, so that it is there from the first moment (the drawn page and the first render must be equal; the row of brand, link and search must fit at 320 pixels).
- A placeholder with the right name, props and types for every component and function in the table of WEB.md, each in its own file, so that everybody's type check works.
- style.css: one marked, empty block for each agent at the end. e2e/run.cjs: loads e2e/more/<name>.cjs for each name of a list, each file exports `async (kit) => { await kit.test(35, "…", …); }`, with all helpers that such tests need in `kit`. An empty file for each agent. E2E_ONLY must work with them.
**Part 2:** hand over what the others ask for by their merges, keep web-build green (types, unit tests, browser tests 3d, 7, 11, 18, 19, 21, 21b, 23, 26, 28, 29), replace placeholders when the real parts come, repair what does not fit together. When all parts are there: walk through the whole site with a script at 360 and 1280 pixels, light and dark, look at the pictures, and repair what jars between the parts (order, spacing, two names for one thing).

You own page.ts, app.tsx, address.ts, main.tsx, draw.tsx, files.ts, e2e/run.cjs and the marks. Stay until every other branch web-w* is merged or quiet for twenty minutes.

## Messages it got later

none

## Its last notes


