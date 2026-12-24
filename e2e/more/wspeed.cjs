// Browser tests 53 and 53 with a letter behind it: the site stays small and quick. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { readdirSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");

module.exports = async (kit) => {
  const { test, open, ready, shows, says, here, board, agree, plays, openSong, BOTH, PLAIN, FULL, TUM_HI_HO } = kit;
  /** The file with the visitor's own pages, and all scripts of ours */
  const OWN = /\/assets\/own-pages-[^/]+\.js$/;
  const SCRIPT = /\/assets\/[^/]+\.js$/;
  const yours = (page) => page.locator("header .yours");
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
    assert.deepEqual(first.filter((name) => !known.includes(name)), []);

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

  /**
   * The most bytes that may travel, packed. This is what stood here on 24 December 2026 and 15 in a hundred more.
   * If one of these is passed, first look for what the first view does not need: it can come later, like own-pages.tsx.
   */
  const MOST = { view: 116_000, scripts: 45_500, styles: 11_500, own: 30_000 };
  for (const [number, site] of [["53e", PLAIN], ["53f", FULL]]) {
    await test(number, `the ${site.name} site stays small: its scripts, its styles, its first view and the visitor's own pages`, async () => {
      const file = (name) => readFileSync(path.join(site.folder, name));
      const packed = (names) => names.reduce((sum, name) => sum + (name.endsWith(".woff2") ? file(name) : gzipSync(file(name))).length, 0);
      // What the first page itself asks for: scripts, styles and the letters
      const asked = [...file("index.html").toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="(\/(?:assets|fonts)\/[^"]+)"/g)].map(([, name]) => name);
      const own = readdirSync(path.join(site.folder, "assets")).map((name) => `/assets/${name}`).filter((name) => OWN.test(name));
      assert.equal(own.length, 1);
      const scripts = asked.filter((name) => name.endsWith(".js"));
      const styles = asked.filter((name) => name.endsWith(".css"));
      assert(scripts.length > 0 && styles.length > 0 && asked.some((name) => name.endsWith(".woff2")), `${asked}`);
      const now = { view: packed(["index.html", ...asked]), scripts: packed(scripts), styles: packed(styles), own: packed(own) };
      console.log(`    ${Object.entries(now).map(([what, size]) => `${what} ${(size / 1000).toFixed(1)} of ${MOST[what] / 1000} KB`).join(", ")}`);
      for (const what in MOST) assert(now[what] <= MOST[what], `${what}: ${now[what]} bytes, and ${MOST[what]} is the most`);
    }, { sites: [site], sizes: [{ width: 360, height: 740 }] });
  }
};
