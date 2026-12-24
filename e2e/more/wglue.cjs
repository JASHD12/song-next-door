// Browser test 56: what must hold between the parts of the site. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, shows, BOTH, SIZES, SMALL_PHONE } = kit;
  const saved = (row) => { const { id, name, singer } = kit.songAt(row); return { id, title: name, singer, at: 1 }; };

  await test(56, "while a page waits for the songs its foot is out of sight, and the buttons of a list stand in the same place on every page", async ({ page, base, size }) => {
    const footAt = () => page.locator(".foot").evaluate((foot) => foot.getBoundingClientRect().top);
    await page.addInitScript((text) => { localStorage["song-next-door"] ??= text; }, JSON.stringify({ may: "yes", likes: [], lately: [], lists: [{ id: 7, name: "Road trip", made: 1, songs: [0, 1, 2].map(saved) }] }));
    const open = await new Promise((done) => {
      const waits = [];
      let free = false;
      void page.route("**/songs.json", (route) => { if (free) return route.continue(); waits.push(route); }).then(() => done(() => { free = true; return Promise.all(waits.map((route) => route.continue())); }));
    });
    await page.goto(`${base}/?my=list-7`);
    await page.waitForFunction(() => !document.querySelector(".houses")); // the start page that the build has drawn is gone
    assert.ok(await footAt() >= size.height, `the foot stands at ${await footAt()}`);
    await open();
    await shows(page, "Road trip");
    if (!await page.locator(".play-all").count()) return;
    // The first time the room is kept free, the second time the list of videos is there already. Both must look the same.
    const place = () => page.getByRole("button", { name: "Play all" }).evaluate((b) => Math.round(b.getBoundingClientRect().left));
    await page.getByRole("button", { name: "Play all" }).waitFor();
    const before = await place();
    await page.locator("a.yours").click();
    await page.getByRole("link", { name: /^Road trip/ }).click();
    await page.getByRole("button", { name: "Play all" }).waitFor();
    assert.equal(await place(), before);
  }, { sites: BOTH, sizes: [...SMALL_PHONE, ...SIZES] });
};
