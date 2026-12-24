// Browser tests 54 and 54b: the reading position in and around the dock, and a tap that comes too quickly. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, sleep, FULL, SIZES, NOBODY, board, dock, upNext, full, openSong, playable, cardOf, agree, plays, songAt, search, results, says } = kit;
  const on = { sites: [FULL] };
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  const end = (page) => page.evaluate(() => window.tube.end());
  const begun = (page) => page.evaluate(() => window.played.length);
  /** The song ends, and the next one begins. */
  const further = async (page) => {
    const before = await begun(page);
    await end(page);
    await page.waitForFunction((n) => window.played.length > n, before);
    await sleep(50);
  };
  /** Where the keyboard is: in this part of the page? */
  const inside = async (page, part, what) => {
    const [there, where] = await part.evaluate((e) => [e.contains(document.activeElement), document.activeElement.outerHTML.slice(0, 120)]);
    assert(there, `${what}: the reading position is at ${where}`);
  };

  await test(54, "the reading position is never lost when a button goes away, and nobody hears of a player that loads while the song plays", async ({ page, size, tap, base }) => {
    await page.route("https://www.youtube.com/iframe_api", (route) => route.abort());
    await openSong({ page, base });
    const name = dock(page).locator(".line");
    await tap(full(board(page)));
    await dock(page).getByRole("button", { name: "Play only this song" }).click();
    // "Try again" and "Keep playing" go with their sentence.
    await button(dock(page), "Try again").waitFor();
    await page.unroute("https://www.youtube.com/iframe_api");
    await button(dock(page), "Try again").press("Enter");
    await page.waitForFunction(() => window.played?.length === 1);
    await inside(page, name, "Try again");
    assert.equal(await dock(page).getByText("Loading YouTube's player…").count(), 0, "a screen reader still finds that the player loads");
    await end(page);
    await button(dock(page), "Keep playing").press("Enter");
    await page.waitForFunction(() => window.played.length === 2);
    await inside(page, name, "Keep playing");

    // "Play next" on a card goes when its song begins, and what stands there then goes when the song is over.
    const [row] = await playable(page);
    const card = cardOf(page, row);
    if ((await dock(page).locator(".line .name").innerText()) === songAt(row).name) await further(page);
    await button(card, "Play next").press("Enter");
    await further(page);
    await plays(page, songAt(row));
    await inside(page, card, "Play next, when the song begins");
    assert.equal(await card.locator(".now").innerText(), "Playing now");
    await further(page);
    await inside(page, card, "Playing now, when the song is over");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Play next");

    // The first song of "Up next" goes from the list when it begins.
    await tap(button(dock(page), "Up next"));
    const lines = upNext(page).locator("li .line");
    for (const part of [lines.first(), upNext(page).locator("li").first().getByRole("button", { name: "Remove" })]) {
      // Our picks come five at a time, when the last song begins.
      while ((await lines.count()) < 2) {
        await further(page);
        await lines.first().waitFor();
      }
      await part.focus();
      const second = await lines.nth(1).locator(".name").innerText();
      await further(page);
      await inside(page, lines.first(), "the first song of Up next begins");
      assert.equal(await lines.first().locator(".name").innerText(), second);
    }
    // The button that opened "Up next" is not there in the small form.
    if (size.width < 600) {
      await button(dock(page), "Smaller").tap();
      await button(upNext(page), "Close").tap();
      await upNext(page).waitFor({ state: "detached" });
      await inside(page, name, "Up next, Smaller, Close");
      await button(dock(page), "Larger").tap();
    }
  }, on);

  await test("54b", "a double tap on Full song does not answer the notice that nobody has read, and songs can play while a chart song is being looked for", async ({ page, tubes, tap, base }) => {
    await openSong({ page, base });
    const row = (await playable(page)).at(-1);
    const from = full(cardOf(page, row));
    const answer = button(dock(page), "Play, and keep going");
    await tap(from);
    await answer.waitFor();
    const there = await answer.boundingBox();
    await tap(button(dock(page), "Not now"));
    // "Full song" where the answer will stand a moment later
    await from.evaluate((b, y) => scrollBy(0, b.getBoundingClientRect().top - y), there.y);
    const { x, y, width, height } = await from.boundingBox();
    const at = [x + width / 2, y + height / 2];
    assert(at[0] > there.x && at[0] < there.x + there.width && at[1] > there.y && at[1] < there.y + there.height, "the two buttons do not stand in the same place");
    await page.touchscreen.tap(...at);
    await page.touchscreen.tap(...at);
    await sleep(600);
    assert.deepEqual([await answer.count(), tubes], [1, []], "the second tap has answered the notice");
    await tap(answer);
    await plays(page, songAt(row));

    // The address names a song that is perhaps in the chart, and the chart does not come. Here the page never stops waiting for it.
    await page.route("**/api/new", () => {});
    await page.addInitScript(() => {
      const later = window.setTimeout;
      window.setTimeout = (what, time, ...more) => (time === 3000 ? 0 : later(what, time, ...more));
    });
    await page.goto(`${base}/?song=${NOBODY}`);
    await says(page, "Looking for this song…");
    await search(page).fill("kesariya");
    await tap(results(page).filter({ hasText: "Kesariya" }).first());
    await board(page).locator("button:not([aria-haspopup])", { hasText: "Full song" }).waitFor();
  }, { ...on, sizes: [SIZES[0]] });
};
