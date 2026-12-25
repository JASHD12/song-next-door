// Browser tests 64 and 64 with a letter behind it: international songs. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, shows, fine, ready, file } = kit;
  const FOREVER = 1765191073;
  const first = file.songs.find((song) => song[5] === "wo");
  const byId = new Map(file.songs.map((song) => [song[0], song]));
  const cards = (page) => page.evaluate(() => [...document.querySelectorAll('main a[href^="/song/"]')].map((a) => Number(/(\d+)$/.exec(a.getAttribute("href"))[1])));

  await test(64, "the tile International leads to its songs, best known first, and on to their decades", async (v) => {
    const { page, base, tap } = v;
    await page.goto(base);
    await ready(page);
    const cut = await page.locator(".languages a > :only-child").evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().right > e.closest("a").getBoundingClientRect().right - 4).map((e) => e.textContent));
    assert.deepEqual(cut, [], "a name does not fit on its wall");
    await tap(page.locator(".languages").getByRole("link", { name: "International" }));
    await shows(page, "International songs");
    const songs = await cards(page);
    assert(songs.length > 10 && songs[0] === first[0] && songs.every((id) => byId.get(id)[5] === "wo"));
    await fine(v, "the list of international songs");
    await tap(page.getByRole("link", { name: "1990s" }).first());
    await shows(page, "International songs of the 1990s");
  });

  await test("64b", "“Forever” by HUGEL is found, and mostly international songs come after it", async ({ page, base, tap }) => {
    await page.goto(base);
    await ready(page);
    await page.locator("#q").fill("forever hugel");
    await tap(page.locator(".found button").first());
    await page.waitForURL((url) => url.pathname.endsWith(`-${FOREVER}`));
    await page.waitForFunction(() => document.querySelectorAll('main a[href^="/song/"]').length >= 5);
    const next = [...new Set(await cards(page))].filter((id) => id !== FOREVER);
    assert(next.filter((id) => byId.get(id)[5] === "wo").length >= next.length - 1, next.map((id) => byId.get(id)[1]).join());
  });
};
