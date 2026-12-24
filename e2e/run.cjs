// Browser tests against the built site and a local copy of the server. Run "npm run build" first; "npm run check" does it all.
// Needs Chromium once: npx playwright install chromium. A machine that already has one: CHROMIUM_PATH=/path/to/chromium
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { mkdtempSync, readdirSync, readFileSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { AxeBuilder } = require("@axe-core/playwright");
const { chromium } = require("playwright");
const { fakeApple } = require("./fake-apple.cjs");

const root = path.join(__dirname, "..");
const store = mkdtempSync(path.join(tmpdir(), "song-e2e-"));
const port = process.env.E2E_PORT ?? "8790";
const base = `http://localhost:${port}`;
const wrangler = [path.join(root, "node_modules/wrangler/bin/wrangler.js")];
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const step = (text) => console.log(`ok  ${text}`);
const SIZES = [{ width: 360, height: 740 }, { width: 1280, height: 800 }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The songs that the tests use
const TUM_HI_HO = 1073359419;
const KESARIYA = 1635014240;
const NOBODY = 999999999999; // no song has this number

/** The address of each song's page, by Apple's number: the files that the build has written */
const songPages = new Map(readdirSync(path.join(root, "dist/song")).map((name) => [Number(/-(\d+)\.html$/.exec(name)[1]), `/song/${name.replace(".html", "")}`]));

let server;
let browser;

/** A fresh visitor. `errors` and `calls` fill up while the page is used. */
async function visitor(size, mode, scheme = "light") {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600, colorScheme: scheme });
  const calls = await fakeApple(context, base, mode);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { context, page, errors, calls };
}

/** What must be true of the page at any moment. */
async function sound({ page, errors, calls }, size) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, `the page is ${wide} pixels too wide at ${size.width}`);
  // The title of a card can be tapped on the whole front of its house. A name within a line of text is as high as that line.
  const low = await page.evaluate(() => [...document.querySelectorAll("button, a, input")].filter((e) => e.checkVisibility()).map((e) => ({
    what: e.textContent, height: (e.closest(".card .sign") ? e.closest(".front") : e).getBoundingClientRect().height, least: e.matches(".song .facts a, .text :is(p, li) > a:not(.button)") ? 23 : 44,
  })).filter(({ height, least }) => height < least).map(({ what, height }) => `${what} ${height}`));
  assert.deepEqual(low, [], "buttons lower than 44 pixels");
  assert.deepEqual(calls.filter((c) => !c.known), [], "the page called an unknown address");
  assert.deepEqual(errors, []);
}

const only = process.env.E2E_ONLY?.split(","); // E2E_ONLY=3,4b node e2e/run.cjs runs only these

/** One of the numbered browser tests of HANDOVER.md, section 9, or one of ours with a letter: a fresh visitor at each size, side by side. */
async function test(number, text, run, { sizes = SIZES, mode = "ok" } = {}) {
  if (only && !only.includes(String(number))) return;
  await Promise.all(sizes.map(async (size) => {
    const v = await visitor(size, mode);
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
/** Waits until the start view is there and the songs are loaded. */
const ready = async (page) => {
  await page.getByRole("heading", { name: "Start with one of these" }).waitFor();
  await page.locator('[data-songs="open"]').waitFor();
};
const houses = (page) => page.locator(".houses a");
const cards = (page) => page.locator(".card:not(.empty)");
/** Waits for all cards, or for new ones after a change. */
const dealt = async (page, before = []) => {
  await page.waitForFunction((old) => { const now = [...document.querySelectorAll('.cards[aria-busy="false"] h3')].map((h) => h.id); return now.length && !now.some((id) => old.includes(id)); }, before);
  return page.locator(".card h3").evaluateAll((all) => all.map((h) => h.id));
};
/** Where these parts of the page are, to see if something moves. */
const places = (page, parts = "main *, footer") => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => {
  const { x, y, width, height } = e.getBoundingClientRect();
  return { what: `${e.tagName} "${e.textContent.slice(0, 30)}"`, at: [x, y + scrollY, width, height] };
}), parts);
/** The same places as before? A text may change, such as "Like" to "Liked". The browser itself is only exact to some thousandths of a pixel. */
const unmoved = (before, now) => {
  const moved = now.map(({ what, at }, i) => ({ what, at, was: before[i]?.at ?? [] })).filter(({ at, was }) => !at.every((n, k) => Math.abs(n - was[k]) < 0.02)).slice(0, 5).map(({ what, at, was }) => `${what} is now at ${at}, and was at ${was}`);
  assert(!moved.length && now.length === before.length, `something moved, came or went (${before.length} parts before, ${now.length} now):\n${moved.join("\n")}`);
};
const REASON = /^(Often played with .|Same film: .|Same album: .|Also by .|Fans of .+ also play .|Popular( in .+)?$|You might like this$|Lately on Apple's India chart)/;
const here = (page) => page.evaluate(() => location.pathname + location.search);
/** The way from a card to its song */
const door = (card) => card.locator("h3 a");
/** Waits until this song, film or list is on screen. */
const shows = (page, name) => page.waitForFunction((t) => document.querySelector("h1")?.textContent === t, name).catch(async (e) => {
  e.message = `"${name}" should be on screen, but it is "${await title(page).textContent()}" at ${await here(page)}. ${e.message}`;
  throw e;
});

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
/** The parts of the page that are there before Apple answers */
const LASTING = ".board, .board h1, .board .facts, .board .choices button, .card, .card h3, .card .cover, .card .facts, .card .reason, .card .choices button, .more, .foot";
/** Waits until Apple's answer for the song on screen and all cards is on the page. */
const covered = (page, songs = 6) => page.waitForFunction((n) => { const all = [...document.querySelectorAll(".board, .card:not(.empty)")]; return all.length >= n && all.every((c) => c.querySelector(".badge")); }, songs);
const otherApps = (part) => part.getByRole("button", { name: "Full song" });
const panel = (page) => page.getByRole("dialog");
const links = (page) => panel(page).locator("a").evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.target]));
/** The addresses of section 7.6 */
const searches = ({ name, singer }) => {
  const text = encodeURIComponent(`${name} ${singer}`);
  return [
    ["YouTube", `https://www.youtube.com/results?search_query=${text}`, "_blank"],
    ["Spotify", `https://open.spotify.com/search/${text}`, "_blank"],
    ["YouTube Music", `https://music.youtube.com/search?q=${text}`, "_blank"],
    ["Amazon Music", `https://music.amazon.in/search/${text}`, "_blank"],
    ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`, "_blank"],
  ];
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
      await shows(page, "Tum Hi Ho");
      assert.equal(await here(page), "/song/tum-hi-ho-1073359419");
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

  await test("2b", "the start view has six songs and a list for each language, and Back returns to the same place in that list", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    assert.equal(await houses(page).count(), 6);
    assert.equal(await page.getByRole("link", { name: "Other" }).count(), 0);
    assert.deepEqual(await page.locator(".languages a > :last-child").allInnerTexts(), ["Hindi", "Tamil", "Punjabi", "Telugu", "Malayalam", "Urdu", "Bengali", "English", "Haryanvi", "Kannada", "Marathi"]);
    const tamil = page.getByRole("link", { name: "தமிழ் Tamil", exact: true });
    await tamil.scrollIntoViewIfNeeded();
    const below = await page.evaluate(() => scrollY);
    await tap(tamil);
    await shows(page, "Tamil songs");
    assert.equal(await page.title(), "Tamil songs | Song Next Door");
    assert.equal(await page.evaluate(() => scrollY), 0);
    const songs = page.locator(".lines a");
    assert.equal(await songs.count(), 24);
    await tap(page.getByRole("button", { name: "More songs" }));
    assert.equal(await songs.count(), 48);
    const last = songs.last();
    await last.scrollIntoViewIfNeeded();
    const [name, height] = [await last.locator(".name").innerText(), await page.evaluate(() => scrollY)];
    await tap(last);
    await shows(page, name);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goBack();
    await shows(page, "Tamil songs");
    assert.equal(await songs.count(), 48);
    assert.equal(await page.evaluate(() => scrollY), height);
    await page.goBack();
    await ready(page);
    assert.equal(await page.evaluate(() => scrollY), below);
    assert.equal(await page.title(), "Song Next Door");
    // The address alone is enough, and one that makes no sense leads to the start.
    await page.goto(`${base}/?language=Tamil`);
    await shows(page, "Tamil songs");
    await page.goto(`${base}/?language=Klingon`);
    await says(page, "We don't have songs for this.");
    await ready(page);
  });

  await test("2c", "the film and the singers of a song lead to their songs, each to its best-known ones", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await tap(board(page).getByRole("link", { name: "Aashiqui 2" }));
    await shows(page, "Songs from Aashiqui 2");
    const inFilm = file.songs.filter(([, , film]) => film === file.songs.find(([id]) => id === TUM_HI_HO)[2]).map(([, name]) => name);
    await says(page, `${inFilm.length} songs, best known first`);
    assert.deepEqual(await page.locator(".lines .name").allInnerTexts(), inFilm);
    assert.equal(new Set(await page.locator(".lines .number").evaluateAll((all) => all.map((n) => n.className))).size, 1, "songs from one film have one colour");
    await page.reload();
    await shows(page, "Songs from Aashiqui 2");
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    await dealt(page);
    await tap(board(page).getByRole("link", { name: "Arijit Singh" }));
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await page.locator(".lines a").count(), 24);
    await tap(page.locator(".lines a").nth(3));
    assert.equal((await dealt(page)).length, 5);
    assert.match(await board(page).innerText(), /Arijit Singh/);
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
    await search(page).pressSequentially(" ho");
    assert.equal(await results(page).count(), 0);
    await results(page).filter({ hasText: "Tum Hi Ho" }).first().waitFor();

    // The songs do not come at all.
    await page.unrouteAll();
    await page.route("**/songs.json", (route) => route.abort());
    await page.goto(base);
    await says(page, "Could not load the songs. Check your connection.");
    await page.locator('[data-songs="failed"]').waitFor();
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    await ready(page);
    assert.equal(await page.getByRole("alert").count(), 0);

    // The same for the next songs.
    await page.route("**/next/*.json", (route) => route.abort());
    await houses(page).first().click();
    await says(page, "Could not load the next songs.");
    assert.equal(await title(page).innerText(), "Kesariya");
    assert.equal(await cards(page).count(), 0);
    await page.getByRole("button", { name: "Try again" }).click();
    await says(page, "Could not load the next songs.");
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    assert.equal((await dealt(page)).length, 5);
  });

  await test("3b", "the page of a song shows it and the next one before the songs are loaded, and a vote then is not lost", async ({ page, calls, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); });
    // How often a clip was stopped before its end
    await page.addInitScript(() => {
      window.cut = 0;
      const { pause } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.pause = function () { if (!this.ended) window.cut++; return pause.call(this); };
    });
    let open;
    const closed = new Promise((r) => { open = r; });
    await page.route("**/songs.json", async (route) => { await closed; await route.continue(); });
    await page.goto(base + songPages.get(TUM_HI_HO));
    await covered(page, 2);
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
    assert.equal(await cards(page).count(), 1);
    assert.equal(await page.locator(".card.empty").count(), 4);
    const first = cards(page).first();
    const [id, name] = [await first.locator("h3").getAttribute("id"), await first.locator("h3").innerText()];
    assert.equal(await first.locator(".reason").innerText(), "Often played with Tum Hi Ho");
    const next = songAt(Number(id.replace("song-", "")));
    assert.deepEqual(lookups(calls), [[TUM_HI_HO, next.id]]);
    // Clip, panel and vote already work.
    await tap(hear(first));
    await stop(first).waitFor();
    await tap(otherApps(first));
    assert.deepEqual(await links(page), searches(next));
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await tap(first.getByRole("button", { name: "Like" }));
    const before = await places(page, ".board *, .card:first-child :is(.front, .hear) *");
    const cut = await page.evaluate(() => window.cut);
    await tap(hear(first));
    await first.locator(".clip.on:not(.waiting)").waitFor();
    open();
    const all = await dealt(page);
    await hear(first).waitFor(); // the clip has come to its end
    assert.equal(await page.evaluate(() => window.cut), cut, "the clip was stopped when the songs came");
    // It stays as it was, and four more come.
    assert.deepEqual([all.length, all[0]], [5, id]);
    assert.equal(await first.getByRole("button", { name: "Liked" }).count(), 1);
    unmoved(before, await places(page, ".board *, .card:first-child :is(.front, .hear) *"));
    await covered(page);
    const asked = lookups(calls);
    assert.deepEqual([asked.length, asked[1].length, new Set(asked.flat()).size], [2, 4, 6], "two calls, and no song in both");
    assert.deepEqual(sent.map(({ kind, from, to, card, src }) => ({ kind, from, to, card, src })), ["clip", "like", "clip"].map((kind) => ({ kind, from: TUM_HI_HO, to: next.id, card: 1, src: "engine" })));
    // The liked song counts: the next five come after it.
    await tap(page.getByRole("button", { name: "Five more" }));
    await dealt(page, all);
    assert((await page.locator(".card .reason").allInnerTexts()).some((reason) => reason.includes(name)), `nothing follows from ${name}`);
  });

  await test("3c", "while the songs are not there, links work by themselves, and what fails can be tried again", async ({ page, tap }) => {
    await page.route("**/songs.json", (route) => route.abort());
    await page.goto(base + songPages.get(TUM_HI_HO));
    await says(page, "Could not load the songs. Check your connection.");
    assert.equal(await cards(page).count(), 1);
    const name = await cards(page).locator("h3").innerText();
    await tap(door(cards(page).first()));
    await shows(page, name);
    await says(page, "Could not load the songs. Check your connection.");
    await tap(page.locator(".brand"));
    await page.getByRole("heading", { name: "Start with one of these" }).waitFor();
    await tap(houses(page).first());
    await shows(page, "Kesariya");
    await says(page, "Could not load the songs. Check your connection.");
    await page.unrouteAll();
    await page.route("**/next/*.json", (route) => route.abort());
    await tap(page.getByRole("button", { name: "Try again" }));
    await says(page, "Could not load the next songs.");
    assert.equal(await cards(page).count(), 1);
    await page.unrouteAll();
    await tap(page.getByRole("button", { name: "Try again" }));
    await cards(page).nth(4).waitFor();
    assert.equal(await cards(page).count(), 5);
    assert.equal(await page.getByRole("alert").count(), 0);
  });

  await test("3d", "the pages that the build has drawn are exactly those that the script begins with", async ({ page }) => {
    await page.route("**/songs.json", () => {});
    for (const address of ["/", songPages.get(TUM_HI_HO), songPages.get(KESARIYA)]) {
      await page.goto(base + address);
      // Only the script gives the search box its keys. Until Apple has answered, nothing else is new.
      const [now, built] = await page.evaluate(async () => {
        const file = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), "text/html");
        const parts = (d) => { const app = d.getElementById("app"); app.querySelectorAll(".listen, .cover").forEach((e) => { e.innerHTML = ""; }); return app.innerHTML; };
        return [parts(document), parts(file)];
      });
      assert.equal(now, built);
    }
  });

  await test(4, "links open their song, unknown numbers say so, Back returns to the song before", async ({ page, tap }) => {
    const gone = "We don't have this song any more.";
    // An old link: it gets today's address, which is not a new step.
    await page.goto(base);
    await ready(page);
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await shows(page, "Tum Hi Ho");
    assert.equal(await here(page), songPages.get(TUM_HI_HO));
    await page.goBack();
    await ready(page);
    await page.goForward();
    await shows(page, "Tum Hi Ho");
    await search(page).fill("kesariya");
    await tap(results(page).first());
    assert.deepEqual([await title(page).innerText(), await here(page)], ["Kesariya", songPages.get(KESARIYA)]);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.equal(await here(page), songPages.get(TUM_HI_HO));
    await page.goForward();
    await shows(page, "Kesariya");
    // Going back and forth adds no steps: one step back is still Tum Hi Ho.
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    // A page of a song whose name has changed since, or was cut off, but whose number is whole.
    for (const address of [`/song/an-old-name-${KESARIYA}`, `/song/${KESARIYA}`]) {
      await page.goto(base + address);
      await shows(page, "Kesariya");
      assert.equal(await here(page), songPages.get(KESARIYA));
    }
    await page.goto(`${base}/song/no-song-${NOBODY}`);
    await says(page, gone);
    await page.goto(`${base}/song/no-number`);
    await shows(page, "Page not found");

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
    await shows(page, "Tum Hi Ho");
    const link = `${base}/song/tum-hi-ho-1073359419`;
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
    await shows(page, "Kesariya");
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
    await shows(page, "Tum Hi Ho");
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
    const name = await page.locator(`#${third}`).innerText();
    for (let i = 0; i < 20 && (await at()) !== `${third} ${name}`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await shows(page, name);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
  });

  await test(6, "a picked song gets five different songs, each with a reason", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    for (const name of ["Kesariya", "Softly", "Naatu Naatu"]) {
      await tap(houses(page).filter({ hasText: name }));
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
    assert.equal(await page.locator(".liked .reason").innerText(), "More like this next.");
    assert.match(await page.locator(".skipped .reason").innerText(), /^Less of .+ next\.$/);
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

  await test(8, "a tap anywhere on the front of a house, or on its arrow, puts that song on screen, with new cards, and Back returns", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const before = await dealt(page);
    const card = cards(page).nth(4);
    const [id, name] = [before[4], await card.locator("h3").innerText()];
    await tap(card.locator(".front")); // in the middle of it
    await shows(page, name);
    const after = await dealt(page, before);
    assert.equal(after.length, 5);
    assert(!after.includes(id));
    assert.equal(await here(page), songPages.get(songAt(Number(id.replace("song-", ""))).id));
    assert.equal(await page.evaluate(() => scrollY), 0);
    const second = await cards(page).nth(1).locator("h3").innerText();
    await tap(cards(page).nth(1).locator(".go"));
    await shows(page, second);
    await page.goBack();
    await shows(page, name);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.equal((await dealt(page, [...before, ...after])).length, 5);
    assert.equal(await page.evaluate(() => scrollY), 0, "five new songs begin at the top");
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
    await page.getByText(`Film: ${evil} film`, { exact: true }).waitFor();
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
    await door(cards(page).nth(0)).dispatchEvent("click");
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
      const box = cover.getBoundingClientRect();
      let seen = 1;
      let filter = "";
      for (let e = picture; e; e = e.parentElement) { const s = getComputedStyle(e); seen *= Number(s.opacity); filter += s.filter.replace("none", ""); }
      return {
        cover: cover.src, whole: box.width >= 88 && Math.abs(box.width - box.height) < 1, clip: part.querySelector(".clip").textContent,
        link: badge.href, badge: picture.getAttribute("src"), alt: picture.alt, high: height >= 30, shape: Math.abs(width / height - 140.62 / 41) < 0.02, seen, filter,
        words: part.innerText.includes("provided courtesy of iTunes"),
      };
    }));
    assert.deepEqual(parts, songs.map(({ id }) => ({
      cover: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/264x264bb.webp`, whole: true, clip: "Hear a clip",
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

  await test("11c", "if Apple ever drops the sharper covers, those that it names itself are shown", async ({ page }) => {
    await page.route("**/264x264bb.webp", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    await page.waitForFunction(() => { const all = [...document.querySelectorAll(".cover img")]; return all.length === 6 && all.every((img) => img.complete && img.naturalWidth); });
    assert.deepEqual([...new Set(await page.locator(".cover img").evaluateAll((all) => all.map((img) => img.src.split("/").pop())))], ["100x100bb.jpg"]);
    // Without any picture: the first letter of the title.
    await page.unrouteAll();
    await page.route(/mzstatic\.com/, (route) => route.fulfill({ status: 404, body: "" }));
    await page.reload();
    await covered(page);
    await page.waitForFunction(() => !document.querySelector(".cover img"));
    assert.equal(await board(page).locator(".cover").innerText(), "T");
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

  await test(12, "the panel for other apps has five right links and nothing of Apple's, and opening it stops a clip", async ({ page, calls, tap }) => {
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
    assert.deepEqual(searches(songs[0])[1][1], "https://open.spotify.com/search/Tum%20Hi%20Ho%20Arijit%20Singh");
    assert.equal(lookups(calls).length, 1);
    // The browser's Back does not leave the panel lying over another view.
    await page.goto(base);
    await ready(page);
    await tap(houses(page).first());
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
      const button = i % 2 ? page.getByRole("button", { name: "Five more" }) : door(cards(page).first());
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
    const other = path.join(store, "clips-off");
    execFileSync(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", other], { cwd: root, env: { ...env, VITE_CLIPS: "off" }, stdio: "pipe" });
    await page.route(({ origin, pathname }) => origin === base && /^\/($|assets\/|song\/)/.test(pathname), (route) => {
      const { pathname } = new URL(route.request().url());
      return route.fulfill({ path: path.join(other, pathname === "/" ? "index.html" : pathname.startsWith("/song/") ? `${pathname}.html` : pathname) });
    });
    await page.goto(base);
    await ready(page);
    await page.goto(base + songPages.get(TUM_HI_HO));
    const seen = await dealt(page);
    const songs = await songsHere(page);
    await tap(otherApps(cards(page).nth(0)));
    const { name, singer } = songs[1];
    assert.deepEqual(await links(page), [...searches(songs[1]), ["Apple Music", `https://music.apple.com/in/search?term=${encodeURIComponent(`${name} ${singer}`)}`, "_blank"]]);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.equal((await dealt(page, seen)).length, 5);
    await tap(door(cards(page).nth(1)));
    await dealt(page);
    await sleep(300);
    assert.equal(await page.locator(`${APPLE}, .cover, .listen, audio`).count(), 0);
    assert.doesNotMatch(await page.locator("body").innerText(), /apple|itunes|clip/i);
    assert.deepEqual(calls, []);
  }, { sizes: [SIZES[0]] });
}

/** Runs SQL in the local database and returns the rows. */
const sql = (command) => JSON.parse(execFileSync(process.execPath, [...wrangler, "d1", "execute", "DB", "--local", "--persist-to", store, "--json", "--command", command], { cwd: root, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }))[0].results;
const PAGES = [["/about", "About"], ["/privacy", "Privacy"], ["/nothing-here", "Page not found"]];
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
    await shows(page, "Dakiya Chaand Ka");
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

  await test("17c", "whoever types before the songs of the chart have come still gets them, and nothing that is already listed moves", async ({ page, tap }) => {
    let come;
    const wait = new Promise((done) => { come = done; });
    await page.route("**/api/new", async (route) => { await wait; await route.continue(); });
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("dakiya chand");
    await page.waitForFunction(() => document.querySelector(".found button, .found p"));
    const before = await results(page).allInnerTexts();
    assert(before.every((text) => !text.includes("Dakiya Chaand Ka")));
    come();
    const found = results(page).filter({ hasText: "Dakiya Chaand Ka" });
    await found.waitFor();
    assert.deepEqual((await results(page).allInnerTexts()).slice(0, before.length), before);
    await tap(found);
    await shows(page, "Dakiya Chaand Ka");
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

/** A small phone with the bars of its browser: this much of a page is in sight */
const SMALL_PHONE = [{ width: 360, height: 650 }];
/** Short and long titles, one singer and five, a film with many songs and none */
const MANY = ["Tum Hi Ho", "Kesariya", "Deewani Mastani", "Husn", "Kashmir Main Tu Kanyakumari", "Vaathi Coming", "Teri Baaton Mein Aisa Uljha Jiya Title Song", "Softly", "Naatu Naatu", "Lag Ja Gale Se Phir"];

async function lookTests() {
  await test(21, "on a small phone the next song's clip button is in sight, and the page is not long", async ({ page }) => {
    // One of the five cards is drawn at random from 50 songs. This draw gives a Hindi song a tall one, so the longest page is measured every time, not by chance.
    await page.addInitScript(() => { Math.random = () => 0.14; });
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      const { clip, length } = await page.evaluate(() => ({ clip: document.querySelector(".card .clip").getBoundingClientRect().bottom, length: document.documentElement.scrollHeight }));
      assert(clip <= 650, `${name}: the clip button of the next song ends at ${clip} pixels`);
      assert(length < 1900, `${name}: the page is ${length} pixels long`);
    }
  }, { sizes: SMALL_PHONE });

  await test("21b", "on tablets and laptops the song on screen stays low too, and no text leaves its house", async ({ page, size }) => {
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      const { wall, length, out } = await page.evaluate(() => {
        const out = [...document.querySelectorAll(".sign, .clip, .badge, .courtesy, .choices > *")].filter((e) => {
          const [text, house] = [document.createRange(), e.closest(".wall").getBoundingClientRect()];
          text.selectNodeContents(e);
          const { left, right } = text.getBoundingClientRect();
          return left < house.left - 1 || right > house.right + 1;
        });
        return { wall: document.querySelector(".board").offsetHeight, length: document.documentElement.scrollHeight, out: out.map((e) => e.textContent || e.className) };
      });
      assert(wall <= 420, `${name}: the wall of the song on screen is ${wall} pixels high`);
      assert(length < 1900, `${name}: the page is ${length} pixels long`);
      assert.deepEqual(out, [], `${name} at ${size.width}`);
    }
  }, { sizes: [768, 1024, 1152, 1440].map((width) => ({ width, height: 800 })) });

  await test(22, "songs from one film share a colour, songs from two films never do, and a house keeps its colour when it is entered", async ({ page }) => {
    const colour = (e) => /c\d/.exec(e.className)[0];
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      for (let i = 0, seen = []; i < 3; i++) {
        seen = [...seen, ...(await dealt(page, seen))];
        const walls = await page.locator(".board, .card").evaluateAll((all, at) => all.map((e) => ({ film: e.matches(".card") ? Number(e.querySelector("h3").id.replace("song-", "")) : at, colour: /c\d/.exec(e.className)[0] })), file.songs.findIndex(([n]) => n === id));
        for (const wall of walls) wall.film = file.songs[wall.film][2] === -1 ? `song ${wall.film}` : file.songs[wall.film][2];
        for (const a of walls) for (const b of walls) assert.equal(a.colour === b.colour, a.film === b.film, `${name}: ${JSON.stringify(walls)}`);
        if (i < 2) await page.getByRole("button", { name: "Five more" }).click();
      }
      const before = await cards(page).nth(2).evaluate(colour);
      await door(cards(page).nth(2)).click();
      await page.waitForFunction((t) => document.querySelector("h1")?.textContent !== t, name);
      assert.equal(await board(page).evaluate(colour), before);
    }
  }, { sizes: SMALL_PHONE });

  await test(23, "nothing lies over a button or a link: each can be tapped up to its edges", async ({ page }) => {
    const covering = () => page.evaluate(() => {
      const bad = [];
      for (const e of document.querySelectorAll("main :is(a, button), .foot a, .top :is(a, input)")) {
        if (!e.checkVisibility() || (e.closest("main") && e.closest(".card .sign"))) continue; // the front of a house is tested below
        e.scrollIntoView({ block: "center" });
        for (const { left, right, top, bottom } of e.getClientRects()) {
          for (const [x, y] of [[left + 2, top + 2], [right - 2, top + 2], [left + 2, bottom - 2], [right - 2, bottom - 2], [(left + right) / 2, (top + bottom) / 2]]) {
            const hit = document.elementFromPoint(x, y);
            if (!e.contains(hit)) bad.push(`${e.textContent.trim().slice(0, 30) || e.className}: ${hit?.tagName} ${hit?.className} ${hit?.textContent.trim().slice(0, 30)}`);
          }
        }
      }
      for (const front of document.querySelectorAll(".card .front")) {
        front.scrollIntoView({ block: "center" });
        const { left, right, top, bottom } = front.getBoundingClientRect();
        const link = front.querySelector("h3 a");
        for (let y = top + 2; y < bottom - 1; y += 8) for (let x = left + 2; x < right - 1; x += 8) {
          const hit = document.elementFromPoint(x, y);
          if (!link.contains(hit)) bad.push(`front of ${link.textContent}: ${hit?.tagName} ${hit?.className}`);
        }
      }
      return [...new Set(bad)];
    });
    for (const name of MANY.slice(0, 5)) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      assert.deepEqual(await covering(), [], name);
    }
    for (const address of ["/", "/?language=Hindi", "/about", "/privacy"]) {
      await page.goto(base + address);
      if (address.length < 3 || address.includes("?")) await page.locator('[data-songs="open"]').waitFor();
      assert.deepEqual(await covering(), [], address);
    }
  });

  await test(24, "nothing moves by itself, and nothing turns for people who ask for less movement", async ({ page, tap }) => {
    const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    await page.route(/\/itunes-assets\//, () => {}); // this clip never comes, so its button goes on waiting
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    assert.equal(await moving(), 0);
    await tap(hear(board(page)));
    await page.locator(".clip.waiting").waitFor();
    assert.equal(await moving(), 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await moving(), 0);
  });

  await test(25, "every song has a page of its own, and says there what a chat shows of its link", async ({ page }) => {
    assert.equal(songPages.size, file.songs.length);
    const meta = (html, name) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
    const reply = await page.request.get(base + songPages.get(TUM_HI_HO));
    const html = await reply.text();
    assert.equal(reply.status(), 200);
    assert.match(reply.headers()["content-type"], /^text\/html/);
    assert.equal(meta(html, "og:title"), "Tum Hi Ho by Arijit Singh");
    assert.match(meta(html, "og:description"), /^Songs next door: Sunn Raha Hai, .+, .+$/);
    // All others, from the files
    const plain = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, "&");
    const wrong = file.songs.filter(([id, title, , singers]) => {
      const head = readFileSync(path.join(root, "dist", `${songPages.get(id)}.html`), "utf8").slice(0, 3000);
      const name = [title, file.singers[singers[0]]].filter(Boolean).join(" by ");
      return plain(meta(head, "og:title") ?? "") !== name || !plain(head).includes(`<title>${title} | Song Next Door</title>`) || meta(head, "robots") !== "noindex";
    });
    assert.deepEqual(wrong.map(([, title]) => title), []);
  }, { sizes: SMALL_PHONE });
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
      await fine(`start, ${colorScheme}`);
      await search(page).fill("tum");
      await results(page).first().waitFor();
      await fine(`search, ${colorScheme}`);
      await page.keyboard.press("Escape");
      await tap(page.getByRole("link", { name: "Marathi" }));
      await shows(page, "Marathi songs");
      await fine(`list, ${colorScheme}`);
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await dealt(page);
      await covered(page);
      await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
      await tap(cards(page).nth(2).getByRole("button", { name: "Skip" }));
      await fine(`song, ${colorScheme}`);
      await tap(otherApps(cards(page).nth(0)));
      await fine(`panel, ${colorScheme}`);
      for (const [address, heading] of PAGES) {
        await page.goto(base + address);
        assert.equal(await title(page).innerText(), heading);
        await fine(`${heading}, ${colorScheme}`);
      }
    }
  });

  await test("18b", "About and Privacy open from the start page, and lead back", async ({ page, tap }) => {
    for (const [address, heading] of PAGES.slice(0, 2)) {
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

  for (const [number, what, address] of [[19, "the first view", "/"], ["19b", "the page of a song", songPages.get(TUM_HI_HO)]]) {
    await test(number, `${what}, without the list of all songs, is less than 200 KB`, async ({ page, context }) => {
      const cdp = await context.newCDPSession(page);
      const files = new Map();
      await cdp.send("Network.enable");
      cdp.on("Network.responseReceived", ({ requestId, response }) => files.set(requestId, { address: response.url, size: 0 }));
      cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => { const f = files.get(requestId); if (f) f.size = encodedDataLength; });
      await page.goto(base + address);
      await page.locator('[data-songs="open"]').waitFor();
      await page.waitForLoadState("networkidle");
      const own = [...files.values()].filter(({ address }) => address.startsWith(base) && !address.includes("/data/"));
      const total = own.reduce((sum, { size }) => sum + size, 0);
      assert(own.length >= 4 && total > 10_000 && total < 200_000, `${own.length} files, ${total} bytes`);
      console.log(`    ${own.length} files, ${Math.round(total / 1000)} KB; the songs are ${Math.round([...files.values()].filter(({ address }) => address.includes("/data/")).reduce((sum, { size }) => sum + size, 0) / 1000)} KB more`);
    });
  }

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
  execFileSync(process.execPath, [...wrangler, "d1", "migrations", "apply", "DB", "--local", "--persist-to", store], { cwd: root, env, stdio: "pipe" });
  server = spawn(process.execPath, [...wrangler, "dev", "--persist-to", store, "--port", port, "--inspector-port", "0"], { cwd: root, env, stdio: "ignore", detached: true });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break;
    assert(i < 120, "the local server did not start");
    await new Promise((r) => setTimeout(r, 250));
  }

  assert.equal((await fetch(`${base}/nothing-here`)).status, 404);
  assert.equal((await fetch(`${base}/api/nothing`)).status, 404);
  const policy = (await fetch(base)).headers.get("content-security-policy") ?? "";
  assert.match(policy, /^default-src 'self'; connect-src 'self' https:\/\/itunes\.apple\.com;/);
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
  const { version } = await (await fetch(`${base}/data/version.json`)).json();
  file = JSON.parse(readFileSync(path.join(root, "dist/data", String(version), "songs.json"), "utf8"));
  await pageTests();
  await lookTests();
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
