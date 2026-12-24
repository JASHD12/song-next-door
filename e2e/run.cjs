// Browser tests against a build of the site and a local copy of the server. "npm run check" runs them after everything else.
// The build is their own, with full songs switched on: whether "npm run build" has them depends on the list of videos on your machine.
// Needs Chromium once: npx playwright install chromium. A machine that already has one: CHROMIUM_PATH=/path/to/chromium
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { AxeBuilder } = require("@axe-core/playwright");
const { chromium } = require("playwright");
const { fakeApple } = require("./fake-apple.cjs");
const { fakeYouTube, videoOf } = require("./fake-youtube.cjs");

const root = path.join(__dirname, "..");
const store = mkdtempSync(path.join(tmpdir(), "song-e2e-"));
const port = process.env.E2E_PORT ?? "8790";
const base = `http://localhost:${port}`;
const wrangler = [path.join(root, "node_modules/wrangler/bin/wrangler.js")];
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
/** The files that the server hands out */
const dist = path.join(store, "site");
/** Builds the site into a folder of its own, with these switches. Vite allows one build of a project at a time: if another one runs, this one waits. */
async function build(folder, switches) {
  for (let i = 0; ; i++) {
    try {
      return execFileSync(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", folder], { cwd: root, env: { ...env, VITE_CLIPS: "on", ...switches }, stdio: "pipe" });
    } catch (e) {
      if (i === 40 || !/another Vite build/.test(String(e.stderr))) throw e;
      await sleep(250);
    }
  }
}
const step = (text) => console.log(`ok  ${text}`);
const SIZES = [{ width: 360, height: 740 }, { width: 1280, height: 800 }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The songs that the tests use
const TUM_HI_HO = 1073359419;
const KESARIYA = 1635014240;
const NOBODY = 999999999999; // no song has this number

let server;
let browser;

/** A fresh visitor. `errors`, `calls` (to Apple, or to an unknown address) and `tubes` (to YouTube) fill up while the page is used. */
async function visitor(size, mode, how, scheme = "light") {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600, colorScheme: scheme });
  const calls = await fakeApple(context, base, mode);
  const tubes = await fakeYouTube(context, how); // after Apple's, which takes every address that nobody else wants
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { context, page, errors, calls, tubes };
}

/** What must be true of the page at any moment. */
async function sound({ page, errors, calls }, size) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, `the page is ${wide} pixels too wide at ${size.width}`);
  const low = await page.evaluate(() => [...document.querySelectorAll("button, a, input")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().height < 44).map((e) => `${e.textContent} ${e.getBoundingClientRect().height}`));
  assert.deepEqual(low, [], "buttons lower than 44 pixels");
  assert.deepEqual(calls.filter((c) => !c.known), [], "the page called an unknown address");
  assert.deepEqual(errors, []);
}

const only = process.env.E2E_ONLY?.split(","); // E2E_ONLY=3,4b node e2e/run.cjs runs only these

/** One of the numbered browser tests of HANDOVER.md, section 9, or one of ours with a letter: a fresh visitor at each size, side by side. */
async function test(number, text, run, { sizes = SIZES, mode = "ok", how = {} } = {}) {
  if (only && !only.includes(String(number))) return;
  await Promise.all(sizes.map(async (size) => {
    const v = await visitor(size, mode, { ...how });
    const tap = (locator) => (size.width < 600 ? locator.tap() : locator.click());
    try {
      await run({ ...v, size, tap });
      await sound(v, size);
    } catch (e) {
      e.message = `test ${number} at ${size.width} pixels: ${e.message}`;
      throw e;
    }
    await v.context.close();
  }));
  step(`${number}. ${text}`);
}

const search = (page) => page.getByRole("searchbox");
const results = (page) => page.locator(".found button");
const title = (page) => page.locator("h1");
/** Waits until this text stands on the page. */
const says = (page, text) => page.getByText(text, { exact: true }).first().waitFor();
/** Waits until the page has loaded its songs. */
const ready = (page) => page.getByRole("heading", { name: "Start with one of these" }).waitFor();
const cards = (page) => page.locator(".card:not(.empty)");
/** Waits for the cards, or for new ones after a change. */
const dealt = async (page, before = []) => {
  await page.waitForFunction((old) => { const now = [...document.querySelectorAll(".card:not(.empty) h3")].map((h) => h.id); return now.length && !now.some((id) => old.includes(id)); }, before);
  return page.locator(".card h3").evaluateAll((all) => all.map((h) => h.id));
};
/** Where these parts of the page are, to see if something moves. */
const places = (page, parts = "main *, footer") => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
  const { x, y, width, height } = e.getBoundingClientRect();
  return { what: `${e.tagName} "${e.textContent.slice(0, 30)}"`, at: [x, y + scrollY, width, height].join(" ") };
}), parts);
/** The same places as before? A text may change, such as "Like" to "Liked". */
const unmoved = (before, now) => {
  const moved = now.filter(({ at }, i) => at !== before[i]?.at).slice(0, 5).map(({ what, at }) => `${what} is now at ${at}`);
  assert(!moved.length && now.length === before.length, `something moved, came or went (${before.length} parts before, ${now.length} now):\n${moved.join("\n")}`);
};
const REASON = /^(Often played with .|Same film: .|Same album: .|Also by .|Fans of .+ also play .|Popular( in .+)?$|You might like this$|Lately on Apple's India chart)/;
const songOf = (page) => page.evaluate(() => new URLSearchParams(location.search).get("song"));

/** The songs as the page gets them: Apple's number, title and main singer of the song in this row. */
let file;
const songAt = (row) => {
  const [id, name, , singers] = file.songs[row];
  return { id, name, singer: file.singers[singers[0]] };
};
/** The song of every card on the page, the song on screen first. */
const songsHere = async (page) => {
  const rows = await cards(page).locator("h3").evaluateAll((all) => all.map((h) => Number(h.id.replace("song-", ""))));
  return [file.songs.findIndex(([id]) => id === TUM_HI_HO), ...rows].map(songAt);
};

/** The calls that Apple counts. Covers and clips are in the list too, but come from other machines of Apple's. */
const lookups = (calls) => calls.filter(({ url }) => new URL(url).pathname === "/lookup").map(({ url }) => new URL(url).searchParams.get("id").split(",").map(Number));
const clips = (calls) => calls.filter(({ url }) => url.includes("/itunes-assets/")).map(({ url }) => Number(/(\d+)\.m4a$/.exec(url)[1]));
const hear = (part) => part.getByRole("button", { name: "Hear a clip" });
const stop = (part) => part.getByRole("button", { name: "Stop" });
const board = (page) => page.locator(".board");
/** Everything on the page that comes from Apple or belongs to it */
const APPLE = 'img[src*="mzstatic"], .badge, .clip, .courtesy';
/** The parts of the page that are there before Apple answers, and before the list of videos comes */
const LASTING = ".board, .board h1, .board .facts, .board .choices > *, .card, .card h3, .card .cover, .card .facts, .card .reason, .card .choices > *, .more, .foot";
/** Waits until Apple's answer for the song on screen and all cards is on the page. */
const covered = (page, songs = 6) => page.waitForFunction((n) => { const all = [...document.querySelectorAll(".board, .card")]; return all.length >= n && all.every((c) => c.querySelector(".badge")); }, songs);
const otherApps = (part) => part.getByRole("button", { name: "More", exact: true });
const panel = (page) => page.getByRole("dialog");
const links = (page) => panel(page).locator("a").evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.target]));
/** The addresses of section 7.6 */
const searches = ({ name, singer }) => {
  const text = encodeURIComponent(`${name} ${singer}`);
  return [
    ["Spotify", `https://open.spotify.com/search/${text}`, "_blank"],
    ["YouTube Music", `https://music.youtube.com/search?q=${text}`, "_blank"],
    ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`, "_blank"],
  ];
};

const full = (part) => part.getByRole("button", { name: "Play full song" });
const dock = (page) => page.locator(".dock");
/** Agrees to the notice about YouTube's player. */
const agree = (page, tap) => tap(dock(page).getByRole("button", { name: "Play, and keep going" }));
/** Waits until this song plays in the dock. */
const plays = (page, { id }) => page.waitForFunction((video) => window.played?.at(-1) === video && window.tube.video === video, videoOf(id));
/** YouTube's rules: at least 200 by 200 pixels, all of it in the window, and nothing in front of it. */
/** The pretend list: every fifth song has no video, except those that the tests play */
const hasVideo = (row) => row % 5 !== 4 || [KESARIYA, TUM_HI_HO].includes(file.songs[row][0]);
const upNext = (page) => page.getByRole("dialog", { name: "Up next" });
/** The titles in "Up next" and the reasons of those that are our picks. */
const coming = (page) => upNext(page).locator("li").evaluateAll((all) => all.map((li) => ({ name: li.querySelector(".name").textContent, why: li.querySelector(".why")?.textContent ?? "" })));
/** The next `count` cards whose song has a video are added to the queue. Returns the songs. */
async function lineUp(page, tap, count) {
  const songs = [];
  while (songs.length < count) {
    const seen = await dealt(page);
    for (const id of seen.slice(0, 5)) {
      const card = cards(page).filter({ has: page.locator(`[id="${id}"]`) });
      if (songs.length === count || !(await full(card).count())) continue;
      await otherApps(card).dispatchEvent("click");
      await tap(panel(page).getByRole("button", { name: "Add to the queue" }));
      await panel(page).getByRole("status").filter({ hasText: /./ }).waitFor();
      await page.keyboard.press("Escape");
      await panel(page).waitFor({ state: "detached" });
      songs.push(songAt(Number(id.replace("song-", ""))));
    }
    if (songs.length < count) {
      await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
      await dealt(page, seen);
    }
  }
  return songs;
}
const inSight = async (page, what) => {
  const { box, high, over } = await page.evaluate(() => {
    const frame = document.querySelector(".dock iframe");
    const { x, y, width, height } = frame.getBoundingClientRect();
    const over = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      const at = document.elementFromPoint(x + 1 + ((width - 2) * i) / 8, y + 1 + ((height - 2) * j) / 8);
      if (at !== frame) over.push(at?.outerHTML.slice(0, 80) ?? "outside the window");
    }
    return { box: { width, height }, high: innerHeight, over: [...new Set(over)] };
  });
  assert(box.width >= 200 && box.height >= 200, `${what}: the player is only ${box.width} by ${box.height} pixels`);
  assert.deepEqual(over, [], `${what}: something lies over the player (window ${high} pixels high)`);
};

/** Hands out another build of the site to this visitor: its pages and scripts come from there, the songs still from the server. */
async function otherBuild(page, name, switches) {
  const folder = path.join(store, name);
  await build(folder, switches);
  await page.route(({ origin, pathname }) => origin === base && (/^\/\w*$/.test(pathname) || pathname.startsWith("/assets/")), (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: path.join(folder, pathname === "/" ? "index.html" : pathname.startsWith("/assets/") ? pathname : `${pathname}.html`) });
  });
}

/** index.html and app.tsx must begin with the same page, or the first drawing would change what the visitor already sees. */
const sameFirstPage = async (page) => {
  const drawn = await page.evaluate(async () => {
    const shell = new DOMParser().parseFromString(await (await fetch("/")).text(), "text/html");
    return [document, shell].map((d) => d.getElementById("app").innerHTML);
  });
  assert.equal(drawn[0], drawn[1], "index.html and app.tsx no longer begin with the same page");
};

async function pageTests() {
  await test(1, "search finds Tum Hi Ho by three spellings, and a tap puts it on screen and into the address", async ({ page, tap }) => {
    for (const typed of ["tumhi ho", "तुम ही हो", "aashiqui"]) {
      await page.goto(base);
      await ready(page);
      await search(page).pressSequentially(typed);
      const found = results(page).filter({ hasText: "Tum Hi Ho" }).first();
      await found.waitFor();
      assert.equal(await results(page).count(), 5);
      assert.match(await found.innerText(), /Aashiqui 2 · Arijit Singh · 2013/);
      await tap(found);
      await page.waitForFunction((id) => new URLSearchParams(location.search).get("song") === id, String(TUM_HI_HO));
      assert.equal(await title(page).innerText(), "Tum Hi Ho");
      assert.equal(await page.title(), "Tum Hi Ho | Song Next Door");
      assert.equal(await results(page).count(), 0, "the list is still open");
    }
  });

  await test(2, "a search without a result says so, and nothing says so too early", async ({ page }) => {
    const sorry = "We don't have this song yet. Try the film or singer.";
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("aa"); // one letter for the search, on the way to "aashiqui"
    assert.equal(await page.getByText(sorry).count(), 0);
    await search(page).fill("xqzt");
    await says(page, sorry);
    assert.equal(await results(page).count(), 0);
    await search(page).fill("காதல்"); // Tamil letters, which the search does not know
    await says(page, `${sorry} Search works with English and Hindi letters.`);
  });

  await test("2b", "the start view has six songs and a list for each language, and Back returns to that list", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    assert.equal(await page.locator(".tiles button").count(), 6);
    assert.equal(await page.getByRole("button", { name: "Other" }).count(), 0);
    assert.deepEqual(await page.locator(".choices button").allInnerTexts(), ["Hindi", "Tamil", "Punjabi", "Telugu", "Malayalam", "Urdu", "Bengali", "English", "Haryanvi", "Kannada", "Marathi"]);
    await tap(page.getByRole("button", { name: "Tamil" }));
    await page.getByRole("heading", { name: "Best known in Tamil" }).waitFor();
    const songs = page.locator(".lines button");
    assert.equal(await songs.count(), 12);
    const last = songs.last();
    await last.scrollIntoViewIfNeeded();
    const [name, height] = [await last.locator(".name").innerText(), await page.evaluate(() => scrollY)];
    await tap(last);
    await page.waitForFunction((t) => document.querySelector("h1").textContent === t, name);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goBack();
    await page.getByRole("heading", { name: "Best known in Tamil" }).waitFor();
    assert.equal(await page.evaluate(() => scrollY), height);
    assert.equal(await page.title(), "Song Next Door");
  });

  await test(3, "letters typed while things load are not lost, and Try again works", async ({ page }) => {
    // The script comes late: the box is there without it.
    await page.route("**/assets/*.js", async (route) => { await sleep(1000); await route.continue(); });
    await page.route("**/songs.json", async (route) => { await sleep(2000); await route.continue(); });
    await page.goto(base, { waitUntil: "commit" });
    await search(page).pressSequentially("tumhi");
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.endsWith(".js") && r.responseEnd)), false, "the script was there already");
    // Then the songs come late.
    await page.waitForFunction(() => performance.getEntriesByType("resource").some((r) => r.name.endsWith(".js") && r.responseEnd));
    await says(page, "Loading songs…");
    await sameFirstPage(page);
    await search(page).pressSequentially(" ho");
    assert.equal(await results(page).count(), 0);
    await results(page).filter({ hasText: "Tum Hi Ho" }).first().waitFor();

    // The songs do not come at all.
    await page.unrouteAll();
    await page.route("**/songs.json", (route) => route.abort());
    await page.goto(base);
    await says(page, "Could not load the songs. Check your connection.");
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    await ready(page);

    // The same for the next songs.
    await page.route("**/next/*.json", (route) => route.abort());
    await page.locator(".tiles button").first().click();
    await says(page, "Could not load the next songs.");
    assert.equal(await title(page).innerText(), "Kesariya");
    assert.equal(await cards(page).count(), 0);
    await page.getByRole("button", { name: "Try again" }).click();
    await says(page, "Could not load the next songs.");
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    assert.equal((await dealt(page)).length, 5);
  });

  await test(4, "links open their song, unknown numbers say so, Back returns to the song before", async ({ page, tap }) => {
    const gone = "We don't have this song any more.";
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Tum Hi Ho");
    await search(page).fill("kesariya");
    await tap(results(page).first());
    assert.deepEqual([await title(page).innerText(), await songOf(page)], ["Kesariya", String(KESARIYA)]);
    await page.goBack();
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Tum Hi Ho");
    assert.equal(await songOf(page), String(TUM_HI_HO));
    await page.goForward();
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Kesariya");
    // Going back and forth adds no steps: one step back is still Tum Hi Ho.
    await page.goBack();
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Tum Hi Ho");

    await page.goto(`${base}/?song=${NOBODY}`);
    await says(page, gone);
    await ready(page);
    // Our own server hangs: three seconds, not longer.
    await page.route("**/api/new", () => {});
    await page.goto(`${base}/?song=${NOBODY}`);
    await says(page, "Looking for this song…");
    const from = Date.now();
    await says(page, gone);
    const took = Date.now() - from;
    assert(took > 2000 && took < 4000, `it took ${took} milliseconds`);
    await ready(page);
  });

  await test("4b", "Share opens the phone's own window, or copies the link", async ({ page, tap, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const link = `${base}/?song=${TUM_HI_HO}`;
    const button = page.locator(".board").getByRole("button").last();
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await tap(button);
    await says(page, "Link copied");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link);
    await page.reload();
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: async (what) => { window.shared = what; }, configurable: true }); });
    await tap(button);
    await page.waitForFunction(() => window.shared);
    assert.deepEqual(await page.evaluate(() => window.shared), { title: "Tum Hi Ho | Song Next Door", url: link });
    assert.equal(await page.getByText("Link copied").count(), 0);
  });

  await test(5, "the keyboard alone is enough to search, to choose a song and to use the cards", async ({ page }) => {
    const at = () => page.evaluate(() => { const e = document.activeElement; return `${e.closest(".card")?.querySelector("h3").id ?? ""} ${e.textContent}`; });
    await page.goto(base);
    await ready(page);
    while (!(await search(page).evaluate((e) => e === document.activeElement))) await page.keyboard.press("Tab");
    await page.keyboard.type("kesariya");
    await results(page).first().waitFor();
    await page.keyboard.press("Enter"); // picks the first result
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Kesariya");
    assert.equal(await results(page).count(), 0);
    while (!(await search(page).evaluate((e) => e === document.activeElement))) await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("tumhi ho");
    await results(page).first().waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.evaluate(() => document.activeElement.textContent.includes("Tum Hi Ho")), true);
    await page.keyboard.press("Escape");
    assert.equal(await results(page).count(), 0);
    assert.equal(await search(page).evaluate((e) => e === document.activeElement), true);
    await page.keyboard.type(" "); // opens the list again
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Tum Hi Ho");
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    const [first, second] = await dealt(page);
    for (let i = 0; i < 20 && (await at()) !== `${first} Like`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.equal(await at(), `${first} Liked`, "the reading position was lost");
    for (let i = 0; i < 20 && (await at()) !== `${second} Skip`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    assert.equal(await at(), `${second} Skipped`);
    for (let i = 0; i < 40 && (await at()) !== " Five more"; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const [third] = await dealt(page, [first, second]);
    assert.equal(await at(), " Next songs");
    for (let i = 0; i < 20 && (await at()) !== `${third} Go to this song`; i++) await page.keyboard.press("Tab");
    const name = await page.locator(`#${third}`).innerText();
    await page.keyboard.press("Enter");
    await page.waitForFunction((t) => document.querySelector("h1").textContent === t, name.replace(/\s+Explicit$/, ""));
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
  });

  await test(6, "a picked song gets five different songs, each with a reason", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    for (const name of ["Kesariya", "Softly", "Naatu Naatu"]) {
      await tap(page.locator(".tiles button").filter({ hasText: name }));
      const ids = await dealt(page);
      assert.equal(ids.length, 5);
      assert.equal(new Set(ids).size, 5);
      const reasons = await page.locator(".card .reason").allInnerTexts();
      assert.equal(reasons.length, 5);
      for (const reason of reasons) assert.match(reason, REASON);
      await page.goBack();
      await ready(page);
    }
  });

  await test(7, "Like and Skip mark their own card and move nothing; Five more brings songs that were not there before", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const seen = await dealt(page);
    await covered(page); // what Apple's answer may move is a matter for test 11b
    const before = await places(page);
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(cards(page).nth(3).getByRole("button", { name: "Skip" }));
    await page.locator(".liked + .card + .skipped").waitFor();
    assert.deepEqual(await cards(page).evaluateAll((all) => all.map((c) => [...c.querySelectorAll("button")].filter((b) => /^(Like|Skip)/.test(b.textContent)).map((b) => b.textContent + (b.ariaDisabled ? " off" : "")).join())),
      ["Like,Skip", "Liked off,Skip off", "Like,Skip", "Like off,Skipped off", "Like,Skip"]);
    unmoved(before, await places(page));
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
    // There is no way back.
    await cards(page).nth(1).getByRole("button", { name: "Skip" }).dispatchEvent("click");
    assert.equal(await cards(page).nth(1).getByRole("button", { name: "Skipped" }).count(), 0);
    for (let i = 0; i < 4; i++) {
      await tap(page.getByRole("button", { name: "Five more" }));
      const now = await dealt(page, seen);
      assert.equal(now.length, 5);
      seen.push(...now);
    }
    assert.equal(new Set(seen).size, 25);
    assert.equal(await page.locator(".liked, .skipped").count(), 0);
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
  });

  await test(8, "Go to this song puts it on screen, with new cards, and Back returns", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const before = await dealt(page);
    const card = cards(page).nth(4);
    const [id, name] = [before[4], await card.locator("h3").evaluate((h) => h.firstChild.textContent)];
    await tap(card.getByRole("button", { name: "Go to this song" }));
    await page.waitForFunction((t) => document.querySelector("h1").textContent === t, name);
    const after = await dealt(page, before);
    assert.equal(after.length, 5);
    assert(!after.includes(id));
    assert.notEqual(await songOf(page), String(TUM_HI_HO));
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goBack();
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Tum Hi Ho");
    assert.equal((await dealt(page, [...before, ...after])).length, 5);
  });

  await test(9, "names are shown as text, never as page code", async ({ page, tap }) => {
    const evil = "<img src=x onerror=alert(1)>";
    await page.route("**/songs.json", async (route) => {
      const reply = await route.fetch();
      const file = await reply.json();
      const song = file.songs.find(([id]) => id === TUM_HI_HO);
      song[1] = evil;
      file.films[song[2]][0] = `${evil} film`;
      file.singers[song[3][0]] = `${evil} singer`;
      await route.fulfill({ response: reply, json: file });
    });
    page.on("dialog", () => assert.fail("the code ran"));
    await page.goto(base);
    await ready(page);
    await search(page).fill(evil);
    await tap(results(page).filter({ has: page.locator(".name", { hasText: evil }) }).first()); // the evil singer has other songs
    await dealt(page);
    assert.equal(await title(page).innerText(), evil);
    assert.equal(await page.title(), `${evil} | Song Next Door`);
    await page.getByText(`Film: ${evil} film`).waitFor();
    await page.getByText(`Often played with ${evil}`).first().waitFor();
    assert.equal(await page.locator('img[src="x"]').count(), 0);
  });

  await test(10, "nothing plays before a tap, one clip at a time, and after a clip nothing starts", async ({ page, calls, tap }) => {
    await page.addInitScript(() => {
      window.plays = 0;
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () { window.plays++; return play.call(this); };
    });
    const sounds = () => page.evaluate(() => ({ players: document.querySelectorAll("audio, video").length, plays: window.plays, on: [...document.querySelectorAll("audio")].filter((a) => !a.paused).length }));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const [onScreen, first, second, third] = await songsHere(page);
    await sleep(300);
    assert.deepEqual(await sounds(), { players: 1, plays: 0, on: 0 });
    assert.deepEqual(clips(calls), [], "a clip was loaded before a tap");
    assert.equal(await page.locator("audio").getAttribute("preload"), "none");
    assert.equal(await hear(page).count(), 6);

    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await tap(hear(cards(page).nth(1)));
    await stop(cards(page).nth(1)).waitFor();
    assert.equal(await stop(page).count(), 1, "two clips at a time");
    assert.deepEqual(await sounds(), { players: 1, plays: 2, on: 1 });
    // The pretend clip lasts one second.
    await page.waitForFunction(() => !document.querySelector(".clip.on"));
    await sleep(700);
    assert.deepEqual(await sounds(), { players: 1, plays: 2, on: 0 });

    // A tap on "Stop" stops it.
    await tap(hear(cards(page).nth(2)));
    await tap(stop(cards(page).nth(2)));
    assert.deepEqual(await sounds(), { players: 1, plays: 3, on: 0 });
    assert.equal(await stop(page).count(), 0);
    // So does a page that goes out of sight.
    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; });
    assert.deepEqual(await sounds(), { players: 1, plays: 4, on: 0 });
    // So do new cards, but only for a clip of the cards before. The song on screen stays, and so does its clip.
    const more = page.getByRole("button", { name: "Five more" });
    let now = await dealt(page);
    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await more.dispatchEvent("click");
    now = await dealt(page, now);
    assert.equal((await sounds()).on, 0);
    await tap(hear(board(page)));
    await more.dispatchEvent("click");
    await dealt(page, now);
    assert.equal((await sounds()).on, 1);
    assert.equal(await stop(board(page)).count(), 1);
    // And going to another song stops it.
    await cards(page).nth(0).getByRole("button", { name: "Go to this song" }).dispatchEvent("click");
    assert.deepEqual(await sounds(), { players: 1, plays: 6, on: 0 });
    assert.deepEqual([...new Set(clips(calls))].sort(), [onScreen, first, second, third].map((s) => s.id).sort(), "a clip of another song");
    // Nothing of all this is kept.
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await caches.keys()).length, (await indexedDB.databases()).length, document.cookie]), [0, 0, 0, 0, ""]);
  });

  await test(11, "every cover and clip has Apple's badge with the right link and the words in the same card", async ({ page, calls, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    await tap(cards(page).nth(3).getByRole("button", { name: "Skip" })); // fades, but not what is Apple's
    const songs = await songsHere(page);
    const parts = await page.locator(".board, .card").evaluateAll((all) => all.map((part) => {
      const [cover, badge, picture] = ['img[src*="mzstatic"]', "a.badge", "a.badge img"].map((s) => part.querySelector(s));
      const { width, height } = picture.getBoundingClientRect();
      let seen = 1;
      let filter = "";
      for (let e = picture; e; e = e.parentElement) { const s = getComputedStyle(e); seen *= Number(s.opacity); filter += s.filter.replace("none", ""); }
      return {
        cover: cover.src, small: cover.width <= 100 && cover.height <= 100, clip: part.querySelector(".clip").textContent,
        link: badge.href, badge: picture.getAttribute("src"), alt: picture.alt, high: height >= 30, shape: Math.abs(width / height - 140.62 / 41) < 0.02, seen, filter,
        words: part.innerText.includes("provided courtesy of iTunes"),
      };
    }));
    assert.deepEqual(parts, songs.map(({ id }) => ({
      cover: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/100x100bb.jpg`, small: true, clip: "Hear a clip",
      link: `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`, badge: "/apple-music-badge.svg", alt: "Listen on Apple Music", high: true, shape: true, seen: 1, filter: "",
      words: true,
    })));
    assert.deepEqual(lookups(calls), [songs.map((s) => s.id)], "one call for all six songs");
    // The start view has no covers, so it needs no call.
    await page.goto(base);
    await ready(page);
    assert.equal(lookups(calls).length, 1);
    assert.equal(await page.locator(APPLE).count(), 0);
  });

  await test("11b", "nothing moves when Apple answers, and what Apple leaves out is missing without a word", async ({ page }) => {
    let answer;
    const wait = new Promise((r) => { answer = r; });
    await page.route("https://itunes.apple.com/lookup*", async (route) => {
      const ids = new URL(route.request().url()).searchParams.get("id").split(",");
      const good = (id) => ({ trackId: Number(id), trackViewUrl: `https://music.apple.com/in/album/x/2?i=${id}`, artworkUrl100: `https://is1-ssl.mzstatic.com/${id}/100x100bb.jpg`, previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/${id}.m4a` });
      const all = ids.map(good);
      delete all[2].previewUrl;
      all[3].trackViewUrl = "https://music.apple.com.evil.test/x";
      all[4].artworkUrl100 = "https://evil.test/cover.jpg";
      all[5].previewUrl = "http://audio-ssl.itunes.apple.com/x.m4a";
      all.splice(1, 1); // Apple does not know this song
      await wait;
      await route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "text/javascript", body: JSON.stringify({ resultCount: all.length, results: all }) });
    });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await page.evaluate(() => document.fonts.ready);
    const before = await places(page, LASTING);
    const has = () => page.locator(".board, .card").evaluateAll((all) => all.map((part) => ["img[src*=mzstatic]", ".clip", ".badge", ".courtesy"].map((s) => (part.querySelector(s) ? 1 : 0)).join("")));
    assert.deepEqual(await has(), Array(6).fill("0000"));
    answer();
    await page.locator(".badge").first().waitFor();
    assert.deepEqual(await has(), ["1111", "0000", "1011", "0000", "0111", "1011"]);
    unmoved(before, await places(page, LASTING));
  });

  await test(12, "the panel for other apps has three right links and nothing of Apple's, and opening it stops a clip", async ({ page, calls, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const songs = await songsHere(page);
    const parts = page.locator(".board, .card");
    for (const n of [0, 1, 5]) {
      await tap(hear(parts.nth(n)));
      await stop(parts.nth(n)).waitFor();
      await tap(otherApps(parts.nth(n)));
      await panel(page).waitFor();
      assert.equal(await page.evaluate(() => document.querySelector("audio").paused), true);
      assert.equal(await page.locator(".clip.on").count(), 0);
      assert.deepEqual(await links(page), searches(songs[n]));
      assert.deepEqual((await panel(page).innerText()).split("\n").filter(Boolean).slice(0, 2), [songs[n].name, songs[n].singer]);
      assert.equal(await panel(page).locator(`img, audio, video, ${APPLE}`).count(), 0);
      assert.doesNotMatch(await panel(page).innerText(), /apple|itunes/i);
      // Nor does a cover show beside it: what lies behind the panel is filled completely.
      assert.match(await panel(page).evaluate((d) => { const s = getComputedStyle(d, "::backdrop"); return `${s.backgroundColor} ${s.opacity} ${s.width === `${innerWidth}px` && s.height === `${innerHeight}px`}`; }), /^rgb\([^/]+\) 1 true$/);
      if (n === 1) await page.keyboard.press("Escape");
      else await tap(panel(page).getByRole("button", { name: "Close" }));
      await panel(page).waitFor({ state: "detached" });
      assert.equal(await otherApps(parts.nth(n)).evaluate((b) => b === document.activeElement), true, "the reading position was lost");
    }
    assert.deepEqual(searches(songs[0])[0][1], "https://open.spotify.com/search/Tum%20Hi%20Ho%20Arijit%20Singh");
    assert.equal(lookups(calls).length, 1);
    // The browser's Back does not leave the panel lying over another view.
    await page.goto(base);
    await ready(page);
    await tap(page.locator(".tiles button").first());
    await dealt(page);
    await tap(otherApps(cards(page).nth(1)));
    await panel(page).waitFor();
    await page.goBack();
    await ready(page);
    assert.equal(await panel(page).count(), 0);
  });

  for (const [mode, what] of [["down", "Apple does not answer"], ["busy", "Apple answers 403"]]) {
    await test(13, `${what}: cards, reasons and other apps still work, and there is no second call within 60 seconds`, async ({ page, calls, tap }) => {
      await page.clock.install();
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      const seen = await dealt(page);
      const still = async () => {
        assert.equal(await cards(page).count(), 5);
        for (const reason of await page.locator(".card .reason").allInnerTexts()) assert.match(reason, REASON);
        assert.equal(await page.locator(APPLE).count(), 0);
        assert.equal(await page.locator("[role=alert]").count(), 0);
      };
      await still();
      for (let i = 0; i < 3; i++) {
        await page.clock.fastForward(15_000);
        await tap(page.getByRole("button", { name: "Five more" }));
        seen.push(...(await dealt(page, seen)));
        await still();
      }
      const songs = await songsHere(page);
      await tap(otherApps(cards(page).nth(2)));
      assert.deepEqual(await links(page), searches(songs[3]));
      await tap(panel(page).getByRole("button", { name: "Close" }));
      assert.equal(lookups(calls).length, 1);
      // After the minute it does not ask by itself, but the next cards do.
      await page.clock.fastForward(30_000);
      await sleep(200);
      assert.equal(lookups(calls).length, 1);
      await tap(page.getByRole("button", { name: "Five more" }));
      await dealt(page, seen);
      await still();
      assert.equal(lookups(calls).length, 2);
      assert.equal(lookups(calls)[1][0], TUM_HI_HO, "the song on screen has no cover yet");
    }, { mode });
  }

  await test(14, "moving quickly through many songs makes at most 15 calls to Apple in 60 seconds", async ({ page, calls }) => {
    await page.clock.install();
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    let now = await dealt(page);
    for (let i = 0; i < 20; i++) {
      const button = i % 2 ? page.getByRole("button", { name: "Five more" }) : cards(page).first().getByRole("button", { name: "Go to this song" });
      await button.dispatchEvent("click");
      now = await dealt(page, now);
    }
    await sleep(200);
    assert.equal(lookups(calls).length, 15);
    assert.equal(await cards(page).locator(".badge").count(), 0);
    // The last cards wait for their covers. Those that the visitor left behind do not.
    await page.clock.fastForward(61_000);
    await covered(page, 2);
    assert.equal(lookups(calls).length, 16);
    const last = now.map((id) => songAt(Number(id.replace("song-", ""))).id); // it may be fewer than five after so many
    assert.deepEqual(lookups(calls)[15].slice(-last.length), last);
  });

  await test(15, "a build with VITE_CLIPS=off makes no call to Apple", async ({ page, calls, tap }) => {
    await otherBuild(page, "clips-off", { VITE_CLIPS: "off", VITE_FULL: "on" });
    await page.goto(base);
    await ready(page);
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const seen = await dealt(page);
    const songs = await songsHere(page);
    await tap(otherApps(cards(page).nth(0)));
    const { name, singer } = songs[1];
    assert.deepEqual(await links(page), [...searches(songs[1]), ["Apple Music", `https://music.apple.com/in/search?term=${encodeURIComponent(`${name} ${singer}`)}`, "_blank"]]);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.equal((await dealt(page, seen)).length, 5);
    await tap(cards(page).nth(1).getByRole("button", { name: "Go to this song" }));
    await sleep(300);
    assert.equal(await page.locator(`${APPLE}, .cover, .listen, audio`).count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /apple|itunes|clip/i);
    assert.deepEqual(calls, []);
  }, { sizes: [SIZES[0]] });

  await test(22, "a build with VITE_FULL=off never calls YouTube and does not speak of it", async ({ page, calls, tubes, tap }) => {
    await otherBuild(page, "full-off", { VITE_FULL: "off" });
    let go;
    const hold = new Promise((done) => { go = done; });
    await page.route("**/songs.json", async (route) => { await hold; await route.continue(); });
    await page.goto(base);
    await page.locator("audio").waitFor({ state: "attached" }); // the script has run
    await sameFirstPage(page);
    go();
    await ready(page);
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    assert.equal(await page.locator(".full").count(), 0);
    assert.equal(await page.getByRole("button", { name: "Open in another app" }).count(), 6);
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.doesNotMatch(await page.locator("body").innerText(), /youtube/i);
    for (const [address, heading] of PAGES) {
      await page.goto(base + address);
      assert.equal(await title(page).innerText(), heading);
      assert.doesNotMatch((await page.locator("body").innerText()).replace("Song Next Door is not connected with Apple, Spotify, YouTube or JioSaavn.", ""), /youtube/i);
    }
    assert.deepEqual(tubes, []);
    assert.deepEqual(calls.filter(({ known }) => !known), []);
  }, { sizes: [SIZES[0]] });
}

async function fullSongTests() {
  await test(23, "nothing from YouTube loads before the notice is answered, nor before a tap on a later visit, and the notice is asked once", async ({ page, tubes, tap }) => {
    const stored = () => page.evaluate(() => Object.entries(localStorage).map(([key, value]) => [key, JSON.parse(value)]));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const [song] = await songsHere(page);
    await tap(full(board(page)));
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Full songs play in YouTube's player");
    assert.deepEqual(await dock(page).locator("a").evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.target])), [
      ["Our terms", `${base}/terms`, "_blank"], ["Our privacy page", `${base}/privacy`, "_blank"],
      ["YouTube's Terms of Service", "https://www.youtube.com/t/terms", "_blank"], ["Google's Privacy Policy", "http://www.google.com/policies/privacy", "_blank"],
    ]);
    // "Not now": nothing was loaded, nothing is kept, and the reading position is where it was.
    await tap(dock(page).getByRole("button", { name: "Not now" }));
    assert.equal(await dock(page).count(), 0);
    assert.equal(await full(board(page)).evaluate((b) => b === document.activeElement), true);
    await sleep(300);
    assert.deepEqual([tubes, await stored()], [[], []]);
    await tap(full(board(page)));
    await tap(dock(page).getByRole("button", { name: "Play only this song" }));
    await plays(page, song);
    assert.deepEqual(await stored(), [["song-next-door", { agreed: 1, keep: false, small: false }]]);
    assert.equal(await dock(page).locator(".line .name").innerText(), "Tum Hi Ho");
    await dock(page).getByRole("status").filter({ hasText: "Now playing: Tum Hi Ho" }).waitFor();
    assert.equal(await dock(page).locator(".source").getAttribute("href"), `https://www.youtube.com/watch?v=${videoOf(song.id)}`);
    assert.deepEqual(tubes.map((url) => url.split("?")[0]), ["https://www.youtube.com/iframe_api", `https://www.youtube-nocookie.com/embed/${videoOf(song.id)}`]);
    assert.match(tubes[1], new RegExp(`origin=${encodeURIComponent(base)}`));

    // The next visit: no notice, and still nothing before a tap.
    tubes.length = 0;
    await page.reload();
    await covered(page);
    await full(board(page)).waitFor();
    await sleep(300);
    assert.deepEqual(tubes, []);
    await tap(full(board(page)));
    await plays(page, song);
    assert.equal(await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).count(), 0);
    // Another song: the same player, and no second one.
    const other = cards(page).filter({ has: page.getByRole("button", { name: "Play full song" }) }).first();
    const id = await other.locator("h3").getAttribute("id");
    await tap(full(other));
    await plays(page, songAt(Number(id.replace("song-", ""))));
    assert.deepEqual([await page.evaluate(() => window.tubes), await page.locator("iframe").count()], [1, 1]);
  });

  await test(24, "the player is large enough and nothing lies over it, with search results and More open, in both sizes", async ({ page, size, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length);
    const all = async (what) => {
      await page.evaluate(() => scrollTo(0, 0));
      await inSight(page, what);
      // A long list of results ends above the dock.
      await search(page).fill("arijit");
      await results(page).nth(4).waitFor();
      await inSight(page, `${what}, results`);
      await search(page).fill("");
      const small = (await dock(page).getAttribute("class")).includes("small");
      const buttons = await dock(page).locator(".choices .button").allInnerTexts();
      assert.deepEqual(buttons, small ? ["Next"] : ["Back", "Next", "Up next", "More"]);
      if (!small) {
        const button = dock(page).getByRole("button", { name: "Up next" });
        await tap(button);
        await upNext(page).locator("li").nth(4).waitFor();
        await inSight(page, `${what}, Up next`);
        const [above, under] = await Promise.all([upNext(page).boundingBox(), dock(page).boundingBox()]);
        assert(above.y >= 0 && above.y + above.height <= under.y, `${what}: "Up next" does not end above the dock`);
        await tap(button); // the same button closes it
        await upNext(page).waitFor({ state: "detached" });
      }
      for (const part of small ? [board(page)] : [board(page), dock(page)]) {
        await tap(otherApps(part));
        await panel(page).waitFor();
        assert.equal(await panel(page).evaluate((d) => d.contains(document.activeElement)), true, "the reading position is not in the panel");
        await inSight(page, `${what}, More`);
        const [above, under] = await Promise.all([panel(page).boundingBox(), dock(page).boundingBox()]);
        assert(above.y >= 0 && above.y + above.height <= under.y, `${what}: the panel does not end above the dock`);
        await page.keyboard.press("Escape");
        await panel(page).waitFor({ state: "detached" });
        assert.equal(await otherApps(part).evaluate((b) => b === document.activeElement), true, "the reading position was lost");
      }
      // The end of the page can be scrolled free of the dock.
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await inSight(page, `${what}, at the end of the page`);
      const [foot, under] = await Promise.all([page.locator(".foot p").boundingBox(), dock(page).boundingBox()]);
      assert(foot.y + foot.height <= under.y, `${what}: the end of the page is under the dock`);
    };
    await all("large");
    // A tap beside the panel closes it.
    await tap(otherApps(dock(page)));
    await panel(page).waitFor();
    await (size.width < 600 ? page.touchscreen.tap(4, 4) : page.mouse.click(4, 4));
    await panel(page).waitFor({ state: "detached" });
    if (size.width < 600) {
      await tap(dock(page).getByRole("button", { name: "Smaller" }));
      await all("small");
      await tap(dock(page).getByRole("button", { name: "Larger" }));
    } else assert.equal(await dock(page).getByRole("button", { name: "Smaller" }).count(), 0);
    // A phone with its keyboard open, or on its side
    for (const [width, height] of [[size.width, 440], [740, 360], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await sleep(100);
      await inSight(page, `${width} by ${height}`);
    }
    await page.setViewportSize(size);
    assert.equal(await page.evaluate(() => window.tubes), 1, "another size must not start the song again");
  });

  await test(25, "while the dock is open nothing from Apple is on the page, and closing the dock brings it back", async ({ page, calls, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const [song] = await songsHere(page);
    const before = await places(page, LASTING);
    await tap(hear(cards(page).nth(1)));
    await stop(cards(page).nth(1)).waitFor();
    await tap(full(board(page)));
    // From the notice on: it speaks of YouTube.
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    const none = async () => {
      assert.equal(await page.locator(APPLE).count(), 0);
      assert.equal(await page.evaluate(() => document.querySelector("audio").paused), true);
      assert.doesNotMatch(await page.locator("body").innerText(), /apple(?!'s India chart)|itunes/i);
    };
    await none();
    unmoved(before, await places(page, LASTING));
    await agree(page, tap);
    await plays(page, song);
    await none();
    const asked = calls.length;
    const seen = await dealt(page);
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    const now = await dealt(page, seen);
    await tap(otherApps(dock(page)));
    await panel(page).waitFor();
    await sleep(300);
    await none();
    assert.equal(calls.length, asked, "Apple was asked");
    // Closing: the panel goes too, because Apple's covers may not stand beside links to other apps.
    await dock(page).getByRole("button", { name: "Close" }).dispatchEvent("click");
    await covered(page);
    assert.deepEqual([await panel(page).count(), await dock(page).count(), await page.locator("iframe").count()], [0, 0, 0]);
    assert.deepEqual(lookups(calls).at(-1).slice(-now.length), now.map((id) => songAt(Number(id.replace("song-", ""))).id));
    assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue("--dock")), "");
  });

  const errors = [2, 5, 100, 101, 150, 153];
  await test(26, "every error of the player is told, leads to the other apps, and does not stop the next song", async ({ page, tap }) => {
    const word = dock(page).getByRole("alert").filter({ hasText: "YouTube cannot play this video here." });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const [song] = await songsHere(page);
    const other = cards(page).filter({ has: page.getByRole("button", { name: "Play full song" }) }).first();
    const next = songAt(Number((await other.locator("h3").getAttribute("id")).replace("song-", "")));
    for (const code of errors) {
      await page.evaluate((c) => { window.fail = c; }, code);
      await tap(full(board(page)));
      if (code === errors[0]) await agree(page, tap);
      await word.waitFor();
      await inSight(page, `error ${code}`);
      await page.evaluate(() => { window.fail = 0; });
      await tap(full(other));
      await plays(page, next);
      assert.equal(await word.count(), 0, `the word about error ${code} is still there`);
    }
    await page.evaluate(() => { window.fail = 150; });
    await tap(full(board(page)));
    await word.waitFor();
    await tap(otherApps(dock(page)));
    assert.deepEqual(await links(page), searches(song));
  });

  await test("26b", "a phone that wants a tap on the player itself: the dock says so, and the word goes when the song plays", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await tap(full(board(page)));
    await agree(page, tap);
    const word = dock(page).getByRole("alert");
    await word.filter({ hasText: "Tap the play button in the video." }).waitFor();
    const before = await dock(page).locator("iframe").boundingBox();
    await page.evaluate(() => window.tube.tap());
    await word.waitFor({ state: "detached" });
    assert.deepEqual(await dock(page).locator("iframe").boundingBox(), before, "the player moved");
  }, { how: { blocked: true } });

  await test(27, "YouTube cannot be reached or does not answer: the page says so, and everything else works", async ({ page, tap, context }) => {
    await page.route("https://www.youtube.com/iframe_api", (route) => route.abort());
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const seen = await dealt(page);
    await tap(full(board(page)));
    await agree(page, tap);
    const word = dock(page).getByRole("alert");
    await word.filter({ hasText: "YouTube cannot be reached." }).waitFor();
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    const now = await dealt(page, seen);
    await tap(otherApps(dock(page)));
    await panel(page).getByRole("link", { name: "Spotify" }).waitFor();
    await page.keyboard.press("Escape");
    // It is back: "Try again" plays the song.
    await page.unroute("https://www.youtube.com/iframe_api");
    await tap(dock(page).getByRole("button", { name: "Try again" }));
    await plays(page, songAt(file.songs.findIndex(([id]) => id === TUM_HI_HO)));
    assert.equal(await word.count(), 0);
    await dock(page).getByRole("button", { name: "Close" }).dispatchEvent("click");
    await covered(page, now.length + 1);

    // The player's own part never answers.
    const other = await context.newPage();
    await other.clock.install();
    await other.route("https://www.youtube-nocookie.com/**", () => {});
    await other.goto(`${base}/?song=${TUM_HI_HO}`);
    await full(board(other)).click();
    await dock(other).locator("iframe").waitFor();
    await other.clock.fastForward(14_000);
    assert.equal(await dock(other).getByRole("alert").count(), 0);
    await other.clock.fastForward(2_000);
    await dock(other).getByRole("alert").filter({ hasText: "The song has not started yet." }).waitFor();
    await other.close();
  });

  await test("27b", "a list of videos that is too old or belongs to other songs is not used, and nothing moves when the list comes", async ({ page, tubes, tap }) => {
    let list;
    let come;
    await page.route("**/data/videos.json", async (route) => {
      const good = await (await route.fetch()).json();
      await new Promise((done) => { come = done; });
      await route.fulfill({ json: { ...good, ...list } });
    });
    const day = (back) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
    for (const [change, works] of [[{ made: day(29) }, true], [{ made: day(31) }, false], [{ version: "0000000000" }, false], [{ made: "" }, false]]) {
      list = change;
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await covered(page);
      await page.evaluate(() => document.fonts.ready);
      const before = await places(page, LASTING);
      assert.equal(await page.locator("button.full").count(), 0);
      come();
      await page.locator("button.full").first().waitFor();
      unmoved(before, await places(page, LASTING));
      assert.equal(await full(board(page)).count(), works ? 1 : 0, JSON.stringify(change));
    }
    // A song without a video leads to the other apps.
    await tap(board(page).getByRole("button", { name: "Other apps" }));
    await panel(page).getByRole("link", { name: "Spotify" }).waitFor();
    assert.deepEqual(tubes, []);
  });

  await test(28, "five songs of the visitor play in order, then our picks, each with its reason, none twice, and the page does not move", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const [first] = await songsHere(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, first);
    const own = [first, ...await lineUp(page, tap, 4)];
    await tap(dock(page).getByRole("button", { name: "Up next" }));
    await upNext(page).waitFor();
    assert.deepEqual(await coming(page), own.slice(1).map(({ name }) => ({ name, why: "" })).concat((await coming(page)).slice(4)));
    const before = await places(page, LASTING);
    const names = own.map(({ name }) => name);
    for (const song of own.slice(1)) {
      await page.evaluate(() => window.tube.end());
      await plays(page, song);
    }
    // From here on it is our turn.
    for (let i = 0; i < 12; i++) {
      await upNext(page).locator("li").first().waitFor();
      const [next] = await coming(page);
      assert.match(next.why, REASON);
      const because = /^Often played with (.+)$/.exec(next.why)?.[1];
      if (because) assert(names.includes(because), `"${next.why}": that song was not heard`);
      const count = await page.evaluate(() => { window.tube.end(); return window.played.length; });
      await page.waitForFunction((n) => window.played.length > n, count);
      assert.equal(await dock(page).locator(".line .name").innerText(), next.name);
      names.push(next.name);
    }
    const played = await page.evaluate(() => window.played);
    assert.deepEqual([played.length, new Set(played).size], [17, 17]);
    const songs = played.map((video) => file.songs.findIndex(([id]) => videoOf(id) === video));
    assert(songs.every((row) => hasVideo(row)), "a song without a video was chosen");
    assert.deepEqual(songs.map((row) => file.songs[row][1]), names);
    unmoved(before, await places(page, LASTING));
    assert.equal(await songOf(page), String(TUM_HI_HO));
    assert.equal(await page.evaluate(() => window.tubes), 1);
  });

  await test(29, "Back, Next, Up, Remove, Play next, Shuffle, Repeat, and a tap on a song in the list", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const [first] = await songsHere(page);
    await tap(full(board(page)));
    await tap(dock(page).getByRole("button", { name: "Play only this song" }));
    await plays(page, first);
    const [a, b, c] = await lineUp(page, tap, 3);
    // The last one again, with "Play next": it moves to the front, and stands there only once.
    await otherApps(cards(page).filter({ has: page.getByRole("heading", { name: c.name, exact: true }) })).dispatchEvent("click");
    await tap(panel(page).getByRole("button", { name: "Play next" }));
    await panel(page).getByRole("status").filter({ hasText: "It plays after this song." }).waitFor();
    await page.keyboard.press("Escape");
    await panel(page).waitFor({ state: "detached" });
    const list = async (songs) => assert.deepEqual((await coming(page)).map(({ name }) => name), songs.map(({ name }) => name));
    const inList = (name, nth) => upNext(page).locator("li").nth(nth).getByRole("button", { name });
    const step = (name) => tap(dock(page).getByRole("button", { name, exact: true }));
    const focus = () => page.evaluate(() => document.activeElement.textContent);
    await step("Up next");
    assert.equal(await focus(), "Up next");
    await list([c, a, b]);
    await tap(inList("Up", 1));
    await list([a, c, b]);
    assert((await focus()).startsWith(a.name), "the reading position did not stay with the song");
    await tap(inList("Remove", 1));
    await list([a, b]);
    assert((await focus()).startsWith(b.name));

    await step("Next");
    await plays(page, a);
    await list([b]);
    await step("Back");
    await plays(page, first);
    await list([a, b]);
    // Later in a song Back begins it again.
    await step("Next");
    await plays(page, a);
    const count = await page.evaluate(() => { window.tube.at = 40; return window.played.length; });
    await step("Back");
    await page.waitForFunction((n) => window.tube.at === 0 && window.played.length === n + 1, count);
    await plays(page, a);

    // Repeat: all songs, then this song, then off.
    await tap(upNext(page).getByRole("button", { name: "Repeat: off" }));
    await page.evaluate(() => window.tube.end());
    await plays(page, b);
    await page.evaluate(() => window.tube.end());
    await plays(page, first);
    await tap(upNext(page).getByRole("button", { name: "Repeat: all songs" }));
    await page.evaluate(() => { window.tube.at = 200; window.tube.end(); });
    await page.waitForFunction(() => window.tube.at === 0);
    await plays(page, first);
    await tap(upNext(page).getByRole("button", { name: "Repeat: this song" }));
    await upNext(page).getByRole("button", { name: "Repeat: off" }).waitFor();

    // A tap on a song plays it, and the others stay.
    await tap(upNext(page).locator("li .line").nth(1));
    await plays(page, b);
    await list([a]);
    // Shuffle: the same songs. There is none with fewer than two.
    assert.equal(await upNext(page).getByRole("button", { name: "Shuffle" }).count(), 0);
    await page.keyboard.press("Escape");
    await upNext(page).waitFor({ state: "detached" });
    assert.equal(await dock(page).getByRole("button", { name: "Up next" }).evaluate((e) => e === document.activeElement), true, "the reading position was lost");
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    await dealt(page);
    await lineUp(page, tap, 2);
    await step("Up next");
    const names = (await coming(page)).map(({ name }) => name).sort();
    await tap(upNext(page).getByRole("button", { name: "Shuffle" }));
    assert.deepEqual((await coming(page)).map(({ name }) => name).sort(), names);
    // The visitor said "only this song": after their own songs it is over, until they want more.
    for (const _ of names) {
      const n = await page.evaluate(() => { window.tube.end(); return window.played.length; });
      await page.waitForFunction((x) => window.played.length > x, n);
    }
    assert.deepEqual(await coming(page), []);
    const n = await page.evaluate(() => { window.tube.end(); return window.played.length; });
    await dock(page).getByRole("alert").filter({ hasText: "That was the last song." }).waitFor();
    await inSight(page, "after the last song");
    await tap(dock(page).getByRole("button", { name: "Keep playing" }));
    await page.waitForFunction((x) => window.played.length > x, n);
    assert.equal(await upNext(page).getByRole("switch", { name: "Keep playing similar songs" }).getAttribute("aria-checked"), "true");
    await upNext(page).locator("li").nth(3).waitFor();
    await tap(upNext(page).getByRole("switch"));
    assert.deepEqual(await coming(page), []);
  });

  await test(30, "while nobody looks at the page the next song waits, and begins when they are back", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    const look = (hidden) => page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, value: h });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: h ? "hidden" : "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
    await look(true);
    await page.evaluate(() => window.tube.end());
    await sleep(400);
    assert.equal(await page.evaluate(() => window.played.length), 1, "a song began while the page was hidden");
    await look(false);
    await page.waitForFunction(() => window.played.length === 2);
    await look(true);
    await look(false);
    await sleep(200);
    assert.equal(await page.evaluate(() => window.played.length), 2, "coming back must not skip a song");
  });

  await test("30b", "a song that cannot play is passed over, and after three in a row we stop", async ({ page, tap }) => {
    await page.clock.install();
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    const word = (text) => dock(page).getByRole("alert").filter({ hasText: text }).waitFor();
    const name = () => dock(page).locator(".line .name").innerText();
    await page.evaluate(() => { window.fail = 150; window.tube.end(); });
    const names = [];
    for (const text of ["The next song comes in a moment.", "The next song comes in a moment.", "YouTube could not play three songs in a row."]) {
      await page.clock.runFor(100);
      await word(text);
      await inSight(page, text);
      names.push(await name());
      await page.clock.runFor(4000);
    }
    assert.equal(new Set(names).size, 3);
    assert.equal(await name(), names[2], "it must stop after three");
    // The visitor can go on. A song that plays makes an end of the counting.
    await page.evaluate(() => { window.fail = 0; });
    await tap(dock(page).getByRole("button", { name: "Next", exact: true }));
    await page.clock.runFor(100);
    await page.waitForFunction(() => window.played.length === 2);
    assert.equal(await dock(page).getByRole("alert").count(), 0);
  });
}

/** Runs SQL in the local database and returns the rows. */
const sql = (command) => JSON.parse(execFileSync(process.execPath, [...wrangler, "d1", "execute", "DB", "--local", "--persist-to", store, "--json", "--command", command], { cwd: root, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }))[0].results;
const PAGES = [["/about", "About"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/nothing-here", "Page not found"]];
/** A song that is only on the chart. Made up, by a singer whom the site knows */
const CHART_SONG = 1999999999;

async function serverTests() {
  await test(16, "Like, Skip, clip and open arrive in the database once, with the right fields, and taps on the song on screen do not", async ({ page, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await covered(page);
    // The links would open other websites. The page must still see the tap.
    await page.evaluate(() => document.addEventListener("click", (e) => { if (e.target.closest("a[target=_blank]")) e.preventDefault(); }, true));
    const why = await page.locator(".card .reason").allInnerTexts();
    const songs = await songsHere(page);
    const card = (n) => cards(page).nth(n - 1);
    const want = [];
    const expected = (kind, n) => want.push({ kind, from_id: TUM_HI_HO, to_id: songs[n].id, card: n, src: why[n - 1].startsWith("Popular") ? "popular" : "engine", version: String(file.version) });

    // The song on screen is on no card: none of this is sent.
    await tap(hear(board(page)));
    await tap(stop(board(page)));
    await tap(board(page).locator(".badge"));
    await tap(otherApps(board(page)));
    await tap(panel(page).getByRole("link", { name: "Spotify" }));
    await tap(panel(page).getByRole("button", { name: "Close" }));

    await tap(card(2).getByRole("button", { name: "Like" }));
    expected("like", 2);
    await card(2).getByRole("button", { name: "Skip" }).dispatchEvent("click"); // is off now
    await tap(card(4).getByRole("button", { name: "Skip" }));
    expected("skip", 4);
    await tap(hear(card(1)));
    expected("clip", 1);
    await tap(stop(card(1)));
    await tap(hear(card(1))); // a second time: sent, but kept once
    await tap(card(3).locator(".badge"));
    expected("open", 3);
    await tap(otherApps(card(5)));
    await tap(panel(page).getByRole("link", { name: "JioSaavn" }));
    expected("open", 5);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await page.waitForLoadState("networkidle");
    assert.equal(sent.length, 6);
    const { sid } = sent[0];
    assert.match(sid, /^[0-9a-f-]{36}$/);
    assert(sent.every((e) => e.sid === sid));
    assert.deepEqual(sql(`SELECT kind, from_id, to_id, card, src, version FROM events WHERE sid = '${sid}' ORDER BY id`), want);
  });

  sql(`INSERT INTO new_songs VALUES (${CHART_SONG}, 'Dakiya Chaand Ka', 'Arijit Singh & Shreya Ghoshal', 'Dakiya Chaand Ka - Single', 2026, 'Bollywood', 0, 3, ${Date.now()}, ${Date.now()})`);
  await test(17, "a song of Apple's chart is found by search, opens from its link and gets five cards", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${CHART_SONG}`);
    await page.waitForFunction(() => document.querySelector("h1").textContent === "Dakiya Chaand Ka");
    assert.equal((await dealt(page)).length, 5);
    for (const reason of await page.locator(".card .reason").allInnerTexts()) assert.match(reason, REASON);
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("dakiya chand");
    const found = results(page).filter({ hasText: "Dakiya Chaand Ka" });
    await found.waitFor();
    await tap(found);
    await page.waitForFunction((id) => new URLSearchParams(location.search).get("song") === id, String(CHART_SONG));
    assert.equal((await dealt(page)).length, 5);
  });

  await test("16b", "on an address without https, where browsers leave out some functions, the page works and votes are kept", async ({ page, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData()).sid); });
    await page.addInitScript(() => { delete Crypto.prototype.randomUUID; delete Navigator.prototype.clipboard; delete Navigator.prototype.share; });
    await page.goto(`${base}/?song=${TUM_HI_HO}`, { timeout: 10_000 });
    await page.locator(".card h3").first().waitFor({ timeout: 10_000 });
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(board(page).getByRole("button", { name: "Share" }));
    await page.getByText("Copy this link:").waitFor();
    await page.waitForLoadState("networkidle");
    assert.equal(sql(`SELECT count(*) AS n FROM events WHERE sid = '${sent[0]}'`)[0].n, 1);
  });

  await test("17b", "with our own server down everything else works, and nothing looks broken", async ({ page, tap }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("tumhi ho");
    await tap(results(page).filter({ hasText: "Tum Hi Ho" }).first());
    const seen = await dealt(page);
    await covered(page);
    await tap(cards(page).nth(0).getByRole("button", { name: "Like" }));
    await tap(cards(page).nth(1).getByRole("button", { name: "Skip" }));
    await tap(hear(cards(page).nth(2)));
    await stop(cards(page).nth(2)).waitFor();
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.equal((await dealt(page, seen)).length, 5);
    assert.equal(await page.getByRole("alert").count(), 0);
  });
}

async function wholeSiteTests() {
  await test(18, "no serious accessibility fault on any page, in light and in dark", async ({ page, tap, size }) => {
    const fine = async (what) => {
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      assert.deepEqual(bad.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`), [], what);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(wide <= 0, `${what} is ${wide} pixels too wide at ${size.width}`);
    };
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(base);
      await ready(page);
      await tap(page.getByRole("button", { name: "Marathi" }));
      await fine(`start, ${colorScheme}`);
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await dealt(page);
      await covered(page);
      await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
      await tap(cards(page).nth(2).getByRole("button", { name: "Skip" }));
      await fine(`song, ${colorScheme}`);
      await tap(otherApps(cards(page).nth(0)));
      await fine(`panel, ${colorScheme}`);
      await page.keyboard.press("Escape");
      await tap(full(board(page)));
      if (colorScheme === "light") {
        await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
        await fine("notice");
        await page.emulateMedia({ colorScheme: "dark" });
        await fine("notice, dark");
        await page.emulateMedia({ colorScheme });
        await agree(page, tap);
      }
      await page.waitForFunction(() => window.played?.length);
      await fine(`dock, ${colorScheme}`);
      await tap(otherApps(dock(page)));
      await fine(`panel above the dock, ${colorScheme}`);
      await tap(dock(page).getByRole("button", { name: "Up next" }));
      await upNext(page).locator("li").nth(4).waitFor();
      await fine(`Up next, ${colorScheme}`);
      for (const [address, heading] of PAGES) {
        await page.goto(base + address);
        assert.equal(await title(page).innerText(), heading);
        await fine(`${heading}, ${colorScheme}`);
      }
    }
  });

  await test("18b", "About, Privacy and Terms open from the start page, and lead back", async ({ page, tap }) => {
    for (const [address, heading] of PAGES.slice(0, 3)) {
      await page.goto(base);
      await ready(page);
      await tap(page.locator(".foot").getByRole("link", { name: heading }));
      await page.waitForURL(base + address);
      assert.equal(await title(page).innerText(), heading);
      assert.equal(await page.title(), `${heading} | Song Next Door`);
      assert.doesNotMatch(await page.content(), /%[A-Z]+%/);
      await tap(page.getByRole("link", { name: "Pick a song" }));
      await ready(page);
    }
  });

  await test(19, "the first view, without the songs, is less than 200 KB", async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    const files = new Map();
    await cdp.send("Network.enable");
    cdp.on("Network.responseReceived", ({ requestId, response }) => files.set(requestId, { address: response.url, size: 0 }));
    cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => { const f = files.get(requestId); if (f) f.size = encodedDataLength; });
    await page.goto(base);
    await ready(page);
    await page.waitForLoadState("networkidle");
    const own = [...files.values()].filter(({ address }) => !address.includes("/data/"));
    const total = own.reduce((sum, { size }) => sum + size, 0);
    assert(own.length >= 4 && total > 10_000 && total < 200_000, `${own.length} files, ${total} bytes`);
    console.log(`    ${own.length} files, ${Math.round(total / 1000)} KB; the songs are ${Math.round([...files.values()].reduce((sum, { size }) => sum + size, -total) / 1000)} KB more`);
  });

  await test(20, "with the processor slowed 4 times, every typed letter shows its songs within 50 ms", async ({ page, context }) => {
    await page.goto(base);
    await ready(page);
    await page.waitForLoadState("networkidle");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const times = await page.evaluate(async (texts) => {
      const box = document.querySelector("#q");
      const times = [];
      box.focus();
      for (const text of texts) {
        for (let n = 1; n <= text.length; n++) {
          const typed = text.slice(0, n);
          await new Promise((done) => setTimeout(done, 20));
          const start = performance.now();
          box.value = typed;
          box.dispatchEvent(new InputEvent("input", { bubbles: true }));
          // The page draws in a microtask. Asking for a size makes the browser lay the list out.
          await Promise.resolve();
          await Promise.resolve();
          document.querySelector(".found")?.getBoundingClientRect();
          const ms = performance.now() - start;
          const list = () => document.querySelector(".found")?.textContent ?? "";
          const there = list();
          await new Promise((done) => setTimeout(done, 30));
          times.push({ typed, ms, late: list() !== there, shown: document.querySelectorAll(".found button").length });
        }
      }
      return times;
    }, ["tum hi ho", "kesariya", "arijit singh", "aashiqui 2", "तुम ही हो", "vaathi coming"]);
    assert.deepEqual(times.filter(({ late }) => late), [], "the list still changed after it was measured");
    const slow = times.filter(({ ms }) => ms > 50);
    assert.deepEqual(slow, []);
    assert(times.filter(({ shown }) => shown > 0).length > times.length / 2, "most letters should show songs");
    const sorted = times.map(({ ms }) => ms).sort((a, b) => a - b);
    console.log(`    ${times.length} letters: ${sorted[Math.floor(sorted.length / 2)].toFixed(1)} ms in the middle, ${sorted.at(-1).toFixed(1)} ms at most`);
  }, { sizes: [SIZES[0]] });
}

async function main() {
  assert(await fetch(base).then(() => false, () => true), `port ${port} is in use. Stop that server or set E2E_PORT, or this would test the wrong copy`);
  await build(dist, { VITE_FULL: "on" });
  const { version } = JSON.parse(readFileSync(path.join(dist, "data/version.json"), "utf8"));
  file = JSON.parse(readFileSync(path.join(dist, "data", String(version), "songs.json"), "utf8"));
  // A pretend list, whatever the owner's own one is: every fifth song has no video, except those that the tests play
  const list = { version, made: new Date().toISOString().slice(0, 10), videos: file.songs.map(([id], row) => (hasVideo(row) ? videoOf(id) : "")) };
  writeFileSync(path.join(dist, "data/videos.json"), JSON.stringify(list));
  execFileSync(process.execPath, [...wrangler, "d1", "migrations", "apply", "DB", "--local", "--persist-to", store], { cwd: root, env, stdio: "pipe" });
  server = spawn(process.execPath, [...wrangler, "dev", "--assets", dist, "--persist-to", store, "--port", port, "--inspector-port", "0"], { cwd: root, env, stdio: "ignore", detached: true });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break;
    assert(i < 120, "the local server did not start");
    await new Promise((r) => setTimeout(r, 250));
  }

  assert.equal((await fetch(`${base}/nothing-here`)).status, 404);
  assert.equal((await fetch(`${base}/api/nothing`)).status, 404);
  const policy = (await fetch(base)).headers.get("content-security-policy") ?? "";
  assert.match(policy, /^default-src 'self'; connect-src 'self' https:\/\/itunes\.apple\.com; script-src 'self' https:\/\/www\.youtube\.com; frame-src https:\/\/www\.youtube-nocookie\.com;/);
  step("the page, both 404 answers and the security headers are served");

  browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const size of SIZES) {
    const { context, page, errors, calls } = await visitor(size, "ok");
    await page.goto(base);
    await page.locator("h1").waitFor();
    await sound({ page, errors, calls }, size);
    const { violations } = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), []);
    await sound({ page, errors, calls }, size);
    await context.close();
    step(`first view at ${size.width} pixels: fits, no serious accessibility fault, no errors`);
  }
  await pageTests();
  await fullSongTests();
  await wholeSiteTests();
  await serverTests(); // last: the chart song that it adds would turn up in the other tests
}

main()
  .catch((e) => { console.error("FAILED ", e.message); process.exitCode = 1; })
  .finally(async () => {
    await browser?.close();
    if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
    rmSync(store, { recursive: true, force: true });
  });
