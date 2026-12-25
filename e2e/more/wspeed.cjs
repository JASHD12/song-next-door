// Browser tests 53 and 53 with a letter behind it: the site stays small and quick. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");

module.exports = async (kit) => {
  const { test, open, ready, shows, says, here, board, agree, plays, openSong, BOTH, PLAIN, FULL, TUM_HI_HO } = kit;
  /** The file with the visitor's own pages, and all scripts of ours */
  const OWN = /\/assets\/own-pages-[^/]+\.js$/;
  /** The file with the panel, "Up next", the dock and the help for the keys, and its style sheet */
  const LATE = /\/assets\/parts-[^/]+\.(js|css)$/;
  const SCRIPT = /\/assets\/[^/]+\.js$/;
  const yours = (page) => page.locator(".yours");
  /** Every script that the page asks for from now on */
  const scripts = (page) => {
    const all = [];
    page.on("request", (r) => { const { pathname } = new URL(r.url()); if (SCRIPT.test(pathname) && r.method() === "GET") all.push(pathname); });
    return all;
  };
  const again = (page) => page.getByRole("button", { name: "Try again" });
  const SORRY = "Could not load this page. Check your connection.";
  /** Is the reading position at the title? */
  const reads = (page) => page.waitForFunction(() => document.activeElement?.matches("h1"));

  await test(53, "the visitor's own pages come with the first one that is opened, once", async ({ page, tap, base }) => {
    const asked = scripts(page);
    await page.goto(base);
    await ready(page);
    await page.waitForLoadState("networkidle");
    const first = [...asked];
    assert(first.length > 0 && !first.some((name) => OWN.test(name)), `the first view loads ${first}`);
    // Every script of the first view stands in the page itself, so that none has to wait for another.
    const known = await page.evaluate(() => [...document.querySelectorAll("script[src], link[rel=modulepreload]")].map((e) => new URL(e.src || e.href).pathname));
    // Only the file with the dock and the panels, and what it is made of, comes by itself after that: nothing on the first picture needs it.
    const text = (name) => page.evaluate((at) => fetch(at).then((r) => r.text()), name);
    const parts = first.find((name) => LATE.test(name));
    const itsOwn = parts ? [parts, ...[...(await text(parts)).matchAll(/"\.\/([^"/]+\.js)"/g)].map(([, name]) => `/assets/${name}`)] : [];
    assert.deepEqual(first.filter((name) => !known.includes(name) && !itsOwn.includes(name)), []);

    await tap(yours(page));
    await shows(page, "Your songs");
    await reads(page);
    assert.equal(await page.title(), "Your songs | Song Next Door");
    await page.goBack();
    await ready(page);
    await page.goForward();
    await shows(page, "Your songs");
    assert.equal(asked.filter((name) => OWN.test(name)).length, 1);

    // Whoever comes straight to one of these pages does not wait for the songs first.
    asked.length = 0;
    await page.route("**/songs.json", () => {});
    await page.reload();
    for (const end = Date.now() + 10_000; !asked.some((name) => OWN.test(name)); await kit.sleep(50)) assert(Date.now() < end, "the file waits for the songs");
    await page.unroute("**/songs.json");
  }, { sites: BOTH });

  await test("53b", "without a connection the page says so, and \"Try again\" loads it", async ({ page, tap, base }) => {
    await page.goto(base);
    await ready(page);
    await page.route(({ pathname }) => SCRIPT.test(pathname), (route) => route.abort("internetdisconnected"));
    await tap(yours(page));
    await says(page, SORRY);
    assert.equal(await here(page), "/?my=songs");
    assert.equal(await page.title(), "Song Next Door");
    await tap(again(page));
    await says(page, SORRY); // still no connection
    await page.unroute(({ pathname }) => SCRIPT.test(pathname));
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await tap(again(page));
    await shows(page, "Your songs");
    await reads(page);
    assert.equal(await page.title(), "Your songs | Song Next Door");
  });

  await test("53c", "a page that was left open over a new version of the site loads itself anew, once", async ({ page, tap, base }) => {
    let opened = 0; // how often the whole page was loaded, without the steps within it
    let back = false;
    page.on("domcontentloaded", () => { opened++; });
    await page.goto(base);
    await ready(page);
    // What this page was built from is no longer on the server. The browser itself still has the first script.
    await page.route(({ pathname }) => SCRIPT.test(pathname), (route) => (back || (route.request().method() === "GET" && !OWN.test(new URL(route.request().url()).pathname)) ? route.fallback() : route.fulfill({ status: 404 })));
    opened = 0;
    await tap(yours(page));
    await says(page, SORRY);
    // Only once, although the file did not come then either.
    assert.equal(opened, 1);
    back = true;
    await tap(again(page));
    await shows(page, "Your songs");
    assert.equal(opened, 1);
  });

  await test("53d", "a new version of the site does not interrupt a song", async (v) => {
    const { page, tap } = v;
    await openSong(v);
    await tap(board(page).getByRole("button", { name: "Full song" }));
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    let old = true;
    await page.route(({ pathname }) => SCRIPT.test(pathname), (route) => (old ? route.fulfill({ status: 404 }) : route.fallback()));
    await tap(yours(page));
    await says(page, SORRY);
    old = false;
    await tap(again(page));
    await shows(page, "Your songs");
    assert.equal(await page.evaluate(() => window.tube.state), 1, "the song no longer plays");
  }, { sites: [FULL] });

  const late = ({ pathname }) => LATE.test(pathname);
  const NOT_YET = "Could not load this. Check your connection.";
  const box = (page) => page.locator(".keep");

  await test("53g", "the file with the dock and the panels comes by itself", async ({ page, base }) => {
    const came = page.waitForResponse((r) => late(new URL(r.url())) && r.url().endsWith(".js"));
    await page.goto(base);
    await ready(page);
    await came;
  }, { sites: BOTH });

  await test("53h", "while that file is slow the page says so, a second wish or \"Close\" counts, and it opens when the file is there", async (v) => {
    const { page, tap } = v;
    let go;
    const held = new Promise((done) => { go = done; });
    await page.route(late, async (route) => { await held; await route.fallback(); });
    await page.goto(`${v.base}/?song=${TUM_HI_HO}`, { waitUntil: "commit" }); // the page is not done loading as long as that file is on its way
    await kit.dealt(page);
    await board(page).locator("button:not([aria-haspopup])").filter({ hasText: "Full song" }).waitFor(); // its video is known
    const more = board(page).getByRole("button", { name: "More" });
    await tap(more);
    await says(page, "One moment…");
    await kit.fine(v, "the page that waits");
    await tap(box(page).getByRole("button", { name: "Close" }));
    await box(page).waitFor({ state: "detached" });
    assert.equal(await more.evaluate((b) => b === document.activeElement), true, "the reading position was lost");
    await tap(board(page).getByRole("button", { name: "Full song" }));
    await says(page, "One moment…");
    go();
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    assert.equal(await box(page).count(), 0);
  }, { sites: [FULL] });

  await test("53i", "without that file no button stays silent, and \"Try again\" brings it whole", async (v) => {
    const { page, tap, base } = v;
    // Each half of it may be missing: the script, or only its style sheet
    let without = /\.js$/;
    await page.route(late, (route) => (without?.test(route.request().url()) ? route.abort("internetdisconnected") : route.fallback()));
    await openSong(v);
    const panel = page.locator("dialog.panel");
    const more = board(page).getByRole("button", { name: "More" });
    await tap(more);
    await says(page, NOT_YET);
    assert.equal(await again(page).evaluate((b) => b === document.activeElement), true, "the reading position is not at the way on");
    await kit.fine(v, "the page without the file");
    without = /\.css$/;
    await tap(again(page));
    // The page has loaded itself anew, because some browsers remember that a file was not there. Or the file was tried again: then its style sheet is missing.
    await page.waitForFunction((words) => document.querySelector(".keep")?.textContent.includes(words) || !document.querySelector(".keep"), NOT_YET);
    without = null;
    if (await again(page).count()) await tap(again(page));
    if (!(await panel.count())) await kit.sleep(1000);
    if (!(await panel.count())) await tap(more);
    await panel.waitFor();
    await page.keyboard.press("Escape");
    await panel.waitFor({ state: "detached" });
    await page.goto(base);
    await ready(page);
    if (v.size.width > 600) {
      await page.getByRole("button", { name: "Keyboard" }).click();
      await panel.waitFor();
      assert.equal(await panel.locator("dl").evaluate((dl) => getComputedStyle(dl).display), "grid", "the panel has no style sheet");
    }
  }, { sites: [FULL] });

  await test("53j", "without the file behind the reasons a tap on one says so, the next tap brings it, and the search works all the same", async (v) => {
    const { page, tap, base } = v;
    let gone = true;
    await page.route(({ pathname }) => /\/assets\/extra-/.test(pathname), (route) => (gone ? route.abort("internetdisconnected") : route.fallback()));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await kit.dealt(page);
    const card = kit.cards(page).nth(1);
    const reason = card.locator(".reason button");
    await tap(reason);
    await says(page, NOT_YET);
    await kit.fine(v, "a reason without its words");
    await tap(reason);
    gone = false;
    await tap(reason);
    // Some browsers remember that a file was not there. Then the page has to be loaded anew, and that brings it.
    await page.waitForFunction(() => /\.$/.test(document.querySelector(".about")?.textContent ?? ""));
    if (await card.locator(".about").innerText() === NOT_YET) {
      await page.reload();
      await kit.dealt(page);
      await tap(reason);
    }
    await page.waitForFunction((words) => { const says = document.querySelector(".about")?.textContent ?? ""; return says.length > 30 && says !== words; }, NOT_YET);
    // The same file knows "sad songs"
    await page.locator("#q").fill("sad songs");
    await page.getByRole("link", { name: "Song finder", exact: true }).waitFor();
  });

  /**
   * The most bytes that may travel, packed. The owner has allowed so much on 25 December 2026, for the richer design.
   * If one of these is passed, first look for what the first view does not need: it can come later, like own-pages.tsx and parts.tsx.
   * own: all scripts and styles that opening one of the visitor's own pages loads beyond the first view. The page with the most counts.
   * late: the same for the dock and the panels. extra: the same for what comes with a song on screen or an open search box, see extra.ts. This one is ours too.
   */
  const MOST = { view: 135_000, scripts: 52_000, styles: 17_000, own: 30_000, late: 12_000, extra: 4_000 };
  /** Every page of the visitor's, from the type My in address.ts, so that a new one cannot be forgotten */
  const [, words] = /export type My = ([^;]+);/.exec(readFileSync(path.join(__dirname, "../../site/src/address.ts"), "utf8"));
  const OWN_PAGES = [...words.matchAll(/["`]([^"`]+)["`]/g)].map(([, name]) => name.replace("${number}", "1"));
  for (const [number, site] of [["53e", PLAIN], ["53f", FULL]]) {
    await test(number, `the ${site.name} site stays small: its scripts, its styles, its first view, each of the visitor's own pages, and the dock`, async ({ page, base }) => {
      const file = (name) => readFileSync(path.join(site.folder, name));
      const packed = (names) => names.reduce((sum, name) => sum + (name.endsWith(".woff2") ? file(name) : gzipSync(file(name))).length, 0);
      // What the first page itself asks for: scripts, styles and the letters
      const asked = [...file("index.html").toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="(\/(?:assets|fonts)\/[^"]+)"/g)].map(([, name]) => name);
      const scripts = asked.filter((name) => name.endsWith(".js"));
      const styles = asked.filter((name) => name.endsWith(".css"));
      assert(scripts.length > 0 && styles.length > 0 && asked.some((name) => name.endsWith(".woff2")), `${asked}`);

      // What comes later, as the browser asks for it
      let came = new Set();
      page.on("request", (r) => { const { pathname } = new URL(r.url()); if (/^\/assets\/.+\.(js|css)$/.test(pathname) && r.method() === "GET" && !asked.includes(pathname)) came.add(pathname); });
      const sizes = {};
      const dock = page.waitForResponse((r) => late(new URL(r.url())) && r.url().endsWith(".js"));
      await page.goto(base);
      await ready(page);
      await dock;
      await page.waitForLoadState("networkidle");
      const lateOnes = came;
      const lateSize = packed([...lateOnes]);
      await page.route(late, (route) => route.abort()); // it comes by itself, whatever page is open, and has a limit of its own
      for (const what of [...OWN_PAGES, "a shared list"]) {
        came = new Set();
        await page.goto(what.includes(" ") ? `${base}/list#1.x` : `${base}/?my=${what}`);
        await page.locator("main h1#title").waitFor();
        await page.waitForLoadState("networkidle");
        sizes[what] = packed([...came].filter((name) => !LATE.test(name)));
        assert(sizes[what] > 0, `${what} loads nothing`);
      }
      came = new Set();
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await kit.dealt(page);
      await page.waitForLoadState("networkidle");
      const extra = packed([...came].filter((name) => !lateOnes.has(name)));
      assert(extra > 0, "a song's page does not load what a tap on a reason needs");
      await page.unroute(late);
      const [[worst, own]] = Object.entries(sizes).sort((a, b) => b[1] - a[1]);
      const now = { view: packed(["index.html", ...asked]), scripts: packed(scripts), styles: packed(styles), own, late: lateSize, extra };
      console.log(`    ${Object.entries(now).map(([what, size]) => `${what} ${(size / 1000).toFixed(1)} of ${MOST[what] / 1000} KB`).join(", ")}. The largest own page: ${worst}`);
      for (const what in MOST) assert(now[what] <= MOST[what], `${what}: ${now[what]} bytes, and ${MOST[what]} is the most ${what === "own" ? JSON.stringify(sizes) : ""}`);
    }, { sites: [site], sizes: [{ width: 360, height: 740 }] });
  }
};
