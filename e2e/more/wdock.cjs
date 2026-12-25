// Browser tests 72 and 72b: the look of the dock and of "Up next". kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, FULL, board, dock, upNext, full, openSong, agree, plays, inSight, coming, songsHere, title } = kit;
  const on = { sites: [FULL] };
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  const box = (part) => part.boundingBox();
  const begin = async (page, base, tap) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
  };

  await test(72, "the player stands above the song and the buttons, which keep their order and place from song to song, and Up next marks the song that plays", async (v) => {
    const { page, base, tap } = v;
    await begin(page, base, tap);
    const where = async () => {
      await sleep(200); // a button that was tapped is a little smaller for a moment
      const [player, name, ...keys] = await Promise.all([box(dock(page).locator("iframe")), box(dock(page).locator(".line")), ...["Back", "Next", "Up next", "More"].map((word) => box(button(dock(page), word)))]);
      return { player, name: name.y, keys };
    };
    const before = await where();
    assert(before.player.y + before.player.height <= before.name && before.keys.every(({ y }) => y > before.name), "the player is not above the rest");
    assert(before.keys.every(({ x, y, width, height }, i) => width >= 44 && height >= 44 && y === before.keys[0].y && (!i || x > before.keys[i - 1].x)), "the buttons are not in their order");
    await tap(button(dock(page), "Up next"));
    await upNext(page).locator("li").first().waitFor();
    const playing = upNext(page).locator("p.line");
    assert.match(await playing.textContent(), /Playing now\s*Tum Hi Ho/);
    const [{ name }] = await coming(page);
    await tap(button(dock(page), "Next"));
    await page.waitForFunction(() => window.played.length === 2);
    assert.equal(await playing.locator(".name").textContent(), name);
    assert.deepEqual(await where(), before, "the dock changed with its song");
    assert(!(await coming(page)).some((song) => song.name === name), "the song that plays is still to come");
    // For the thumb: every button of a song is as large as a target should be, and they do not touch the song itself.
    const small = await upNext(page).locator("li button").evaluateAll((all) => all.map((e) => e.getBoundingClientRect()).filter(({ width, height }) => width < 44 || height < 44).length);
    assert.equal(small, 0);
  }, on);

  await test("72b", "on wide windows Up next is a column beside the page, which makes room for it, stays in use, and gets its width back", async (v) => {
    const { page, base, tap } = v;
    await page.setViewportSize({ width: 1920, height: 1000 });
    await begin(page, base, tap);
    const wide = async () => (await box(page.locator("main"))).width;
    const [before, [song]] = [await wide(), await songsHere(page)];
    await plays(page, song);
    await tap(button(dock(page), "Up next"));
    await upNext(page).locator("li").first().waitFor();
    await sleep(200);
    const [main, column, under] = await Promise.all([box(page.locator("main")), box(upNext(page)), box(dock(page))]);
    assert(main.x + main.width <= column.x, "the column lies over the page");
    assert(Math.abs(column.x - under.x) < 1 && Math.abs(column.y + column.height - under.y) < 1, "Up next and the dock are not one column");
    await inSight(page, "beside the column");
    await fine(v, "the column");
    // A tap on the page does what it says, and the column stays.
    await tap(button(board(page), "Like"));
    await button(board(page), "Liked").waitFor();
    assert.deepEqual([await upNext(page).count(), await title(page).innerText()], [1, "Tum Hi Ho"]);
    await tap(button(upNext(page), "Close"));
    assert.deepEqual([await upNext(page).count(), await wide()], [0, before]);
    assert.equal(await page.evaluate(() => window.tubes), 1);
  }, { ...on, sizes: [{ width: 1280, height: 800 }] });
};
