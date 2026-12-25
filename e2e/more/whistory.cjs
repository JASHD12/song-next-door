// Browser tests 35m and 35n: the history of all songs whose page was open. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { chromium } = require("playwright");

module.exports = async (kit) => {
  const { test, fine, shows, says, board, songAt, songPages, SIZES } = kit;
  const songs = () => [12, 700, 1900].map(songAt);
  const lines = (page) => page.locator(".mine .name").allInnerTexts();
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("song-next-door") ?? "null"));
  const look = async (page, base, song) => {
    await page.goto(base + songPages.get(song.id));
    await page.locator('[data-songs="open"]').waitFor();
    await shows(page, song.name);
  };
  const waitFor = (page, text) => page.waitForFunction((t) => [...document.querySelectorAll("[role=status]")].some((e) => e.textContent === t), text);

  await test("35m", "after the yes, likes and history are there again when the browser was closed and opened anew", async ({ base, size }) => {
    const folder = mkdtempSync(path.join(os.tmpdir(), "history-"));
    const [a, b, c] = songs();
    /** The browser as a whole, with a store of its own on the disk */
    const start = async () => {
      const context = await chromium.launchPersistentContext(folder, { viewport: size, ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }) });
      await context.route((url) => !url.href.startsWith(base), (route) => route.abort());
      return { context, page: await context.newPage() };
    };
    try {
      const first = await start();
      await look(first.page, base, a);
      await button(board(first.page), "Like").click();
      assert.equal(await stored(first.page), null, "something was stored before the yes");
      await button(first.page, "Yes, keep it").click();
      for (const song of [b, c]) await look(first.page, base, song);
      await first.context.close();

      const { context, page } = await start();
      await page.goto(`${base}/?my=history`);
      await waitFor(page, "3 songs, newest first");
      assert.deepEqual(await lines(page), [c.name, b.name, a.name]);
      await page.goto(`${base}/?my=likes`);
      await waitFor(page, "1 song");
      assert.deepEqual(await lines(page), [a.name]);
      assert.deepEqual((await stored(page)).lately, [], "a page that was only looked at is no song lately played");
      await context.close();
    } finally {
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    }
  }, { sizes: [SIZES[1]] });

  await test("35n", "the history shows what was open on this visit too, keeps nothing before a yes, and one song or all of it can go and come back", async (v) => {
    const { page, base, tap } = v;
    const [a, b, c] = songs();
    await look(page, base, a);
    // Within one visit: nothing is stored, so a new load would forget it.
    const go = (address) => page.evaluate((to) => { history.pushState(null, "", to); dispatchEvent(new PopStateEvent("popstate")); }, address);
    await tap(page.locator(".yours"));
    await shows(page, "Your songs");
    await page.getByText("Your history goes when you close this page.").waitFor();
    assert.equal(await stored(page), null);
    await fine(v, "your songs with nothing but a history");
    await tap(button(page, "Keep them on this device"));
    await says(page, "Only on this device. Nobody else sees them.");
    assert.deepEqual((await stored(page)).seen.map(({ id }) => id), [a.id]);
    for (const song of [b, c, a]) await look(page, base, song);
    await page.goto(`${base}/?my=songs`);
    await tap(page.getByRole("link", { name: /^History 3 songs/ }));
    await shows(page, "History");
    assert.deepEqual(await lines(page), [a.name, c.name, b.name]); // each once, and the latest first
    for (const colorScheme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `history, ${colorScheme}`);
    }
    await tap(button(page, `Remove ${c.name}`));
    await waitFor(page, "2 songs, newest first");
    assert.deepEqual((await stored(page)).seen.map(({ id }) => id), [a.id, b.id]);
    await tap(button(page, "Clear history"));
    await waitFor(page, "No song is left here");
    assert.equal((await stored(page)).seen, undefined);
    await tap(button(page, "Put everything back"));
    await waitFor(page, "3 songs, newest first");
    assert.deepEqual((await stored(page)).seen.map(({ id }) => id), [a.id, c.id, b.id]);
    // Back to a song that is in it already does not change its order.
    await tap(page.locator(".mine a").last());
    await shows(page, b.name);
    await page.goBack();
    await shows(page, "History");
    assert.deepEqual(await lines(page), [b.name, a.name, c.name]);
    await page.goto(`${base}/?my=songs`);
    await tap(button(page, "Delete everything on this device"));
    await tap(button(page, "Delete everything"));
    await waitFor(page, "Everything is deleted from this device.");
    assert.equal(await stored(page), null);
    await go("/?my=history");
    await page.getByText("Nothing is here yet. Every song that you look at comes here").waitFor();
    await fine(v, "history, empty");
  });
};
