// Browser tests 35 and 35 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
// 35b belongs to wyour.cjs.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, dealt, places, unmoved, cards, door, shows, board, openSong, more, full, panel, dock, agree, plays, playable, cardOf, inSight, songsHere, sleep, BOTH, FULL, TUM_HI_HO, KESARIYA } = kit;

  /** Everything in the browser's store for this site */
  const stored = (page) => page.evaluate(() => Object.fromEntries(Object.entries(localStorage).map(([key, value]) => [key, JSON.parse(value)])));
  /** Our record there, once it is as it should be. A tap in one tab reaches the others a moment later. */
  const record = (page, right) => page.waitForFunction((test) => {
    const mine = JSON.parse(localStorage.getItem("song-next-door") ?? "{}");
    return new Function("mine", `return ${test}`)(mine) && mine;
  }, right).then((found) => found.jsonValue());
  const question = (page) => page.getByRole("region", { name: /^Keep this on your (phone|device)\?$/ });
  const yes = (page) => question(page).getByRole("button", { name: "Yes, keep it" });
  const no = (page) => question(page).getByRole("button", { name: "No, only for now" });
  const like = (part) => part.getByRole("button", { name: "Like", exact: true });
  const liked = (part) => part.getByRole("button", { name: "Liked", exact: true });
  const gone = (what) => what.waitFor({ state: "detached" });
  const numbers = (songs) => songs.map(({ id }) => id);

  await test(35, "a like counts at once, is kept only after a yes, shows on its card and on its page, and can be taken back", async ({ page, tap, base, size }) => {
    await openPage(page, base);
    await kit.covered(page); // what Apple's answer may move is a matter for test 11b
    const before = await places(page);
    assert.equal(await question(page).count(), 0);
    const [here, next] = await songsHere(page);
    const card = cards(page).nth(0); // the only one that is sure to come again on the next visit: the others are drawn by lot
    await tap(like(card));
    await question(page).waitFor();
    assert.equal(await question(page).getByRole("heading").innerText(), `Keep this on your ${size.width < 600 ? "phone" : "device"}?`);
    // The tap counts, nothing on the page has moved, the reading position is where it was, and nothing is stored.
    await liked(card).waitFor();
    unmoved(before, await places(page));
    assert.equal(await page.evaluate(() => document.activeElement.closest(".keep")), null);
    assert.deepEqual(await stored(page), {});
    // Both answers look the same, and all of the question is in the window.
    const looks = await question(page).getByRole("button").evaluateAll((all) => all.map((b) => {
      const { color, backgroundColor, borderColor, borderWidth, fontSize, fontWeight } = getComputedStyle(b);
      const { width, height, top, bottom } = b.getBoundingClientRect();
      return { color, backgroundColor, borderColor, borderWidth, fontSize, fontWeight, width: Math.round(width), height: Math.round(height), top, bottom, inside: bottom <= innerHeight };
    }));
    assert.equal(looks.length, 2);
    assert.deepEqual(looks[0], looks[1]);
    assert.equal(looks[0].inside, true);

    await tap(yes(page));
    await gone(question(page));
    const kept = await record(page, "mine.may === 'yes'");
    assert.deepEqual(kept.likes.map(({ id, title, singer }) => ({ id, title, singer })), [{ id: next.id, title: next.name, singer: next.singer }]);
    assert.deepEqual(kept.lately, []); // the link came from outside, so nobody has chosen this song on our page

    // On the next visit the card says so from the start. It has no vote yet, and the like is not lost with one.
    await openPage(page, base);
    const again = cardOf(page, next.row);
    await liked(again).waitFor();
    assert.equal(await again.locator(".reason").innerText() === "More like this next.", false);
    await tap(again.getByRole("button", { name: "Skip" }));
    await again.getByRole("button", { name: "Skipped" }).waitFor();
    assert.deepEqual(numbers((await record(page, "mine.may === 'yes'")).likes), [next.id]);

    // Its own page says so too, and there it can be taken back.
    await door(again).dispatchEvent("click");
    await shows(page, next.name);
    assert.deepEqual(numbers((await record(page, "mine.lately.length === 1")).lately), [next.id]);
    assert.equal(await liked(board(page)).getAttribute("aria-pressed"), "true");
    await page.reload();
    await liked(board(page)).waitFor();
    await dealt(page);
    await kit.covered(page);
    const there = await places(page);
    await tap(liked(board(page)));
    await like(board(page)).waitFor();
    unmoved(there, await places(page));
    await record(page, "mine.likes.length === 0");
    await page.reload();
    await dealt(page);
    assert.equal(await like(board(page)).getAttribute("aria-pressed"), "false");

    // The song on screen: no question any more.
    await page.goBack();
    await shows(page, here.name);
    await tap(like(board(page)));
    await liked(board(page)).waitFor();
    assert.deepEqual(numbers((await record(page, "mine.likes.length === 1")).likes), [TUM_HI_HO]);
    assert.equal(await question(page).count(), 0);
  }, { sites: BOTH });

  await test("35c", "after a no, and without an answer, nothing is stored: it all works until the page is closed, and nobody is asked twice", async ({ page, tap, base }) => {
    await openPage(page, base);
    await tap(like(board(page)));
    await question(page).waitFor();
    // Without an answer the page goes on as before.
    await tap(like(cards(page).nth(0)));
    await liked(cards(page).nth(0)).waitFor();
    assert.deepEqual(await stored(page), {});
    await page.reload();
    await dealt(page);
    assert.equal(await question(page).count(), 0);
    await like(board(page)).waitFor();
    assert.equal(await liked(page).count(), 0);

    await tap(like(board(page)));
    await tap(no(page));
    await gone(question(page));
    const [, song] = await songsHere(page);
    await tap(like(cards(page).nth(0)));
    await liked(cards(page).nth(0)).waitFor();
    await door(cards(page).nth(0)).dispatchEvent("click");
    await shows(page, song.name);
    await liked(board(page)).waitFor();
    await sleep(300);
    assert.equal(await question(page).count(), 0);
    assert.deepEqual(await stored(page), {});
    await page.reload();
    await dealt(page);
    assert.equal(await liked(page).count(), 0);
    assert.deepEqual(await stored(page), {});
  });

  await test("35d", "two tabs: what one of them keeps shows in the other, neither overwrites the other, and what is deleted stays deleted", async ({ page, tap, base, context }) => {
    const other = await context.newPage();
    await openPage(page, base);
    await other.goto(base + kit.songPages.get(KESARIYA));
    await dealt(other);
    // Both ask. The answer in one of them is enough.
    await page.bringToFront();
    await tap(like(board(page)));
    await question(page).waitFor();
    await other.bringToFront();
    await tap(like(board(other)));
    await question(other).waitFor();
    await page.bringToFront();
    await tap(yes(page));
    await gone(question(page));
    await gone(question(other));
    assert.deepEqual(numbers((await record(other, "mine.likes?.length === 2")).likes).sort(), [TUM_HI_HO, KESARIYA].sort());
    // A change here shows there, without a tap.
    await tap(liked(board(page)));
    await record(page, "mine.likes.length === 1");
    await other.bringToFront();
    await door(cards(other).nth(0)).dispatchEvent("click");
    await other.waitForFunction((id) => !location.pathname.endsWith(`-${id}`), KESARIYA);
    await tap(like(board(other)));
    const both = await record(page, "mine.likes.length === 2");
    assert.equal(numbers(both.likes).includes(TUM_HI_HO), false);
    assert.equal(numbers(both.likes).includes(KESARIYA), true);
    assert.equal(both.lately.length, 1);
    // Deleted in one tab, with the browser's own means: the other one does not bring it back, not even with its next like.
    await page.evaluate(() => localStorage.clear());
    await like(board(other)).waitFor();
    assert.deepEqual(await stored(other), {});
    await tap(like(board(other)));
    await question(other).waitFor();
    assert.deepEqual(await stored(other), {});
    await other.close();
  });

  // A browser may give out no store at all, which the page knows before it could ask. Or the store is full, which shows only when we write.
  for (const [number, what, spoil] of [
    ["35e", "without a store", () => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("Not allowed", "SecurityError"); } })],
    ["35i", "with a full store", () => { Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); }; }],
  ]) await test(number, `in a browser ${what} the page says so once, and everything works`, async ({ page, tap, base }) => {
    await page.addInitScript(spoil);
    await openPage(page, base);
    await tap(like(board(page)));
    await liked(board(page)).waitFor();
    const sorry = page.getByRole("region", { name: "Your browser does not let us keep this" });
    if (number === "35i") await tap(yes(page));
    await sorry.waitFor();
    assert.equal(await question(page).count(), 0);
    await tap(sorry.getByRole("button", { name: "OK" }));
    await gone(sorry);
    await liked(board(page)).waitFor();
    await tap(like(cards(page).nth(2)));
    await liked(cards(page).nth(2)).waitFor();
    await sleep(200);
    assert.equal(await page.locator(".keep").count(), 0);
  }, { sites: BOTH });

  await test("35f", "with the keyboard the question is one Tab away from the like, and the answer leads back; without an accessibility fault, in light and in dark", async (v) => {
    const { page, base } = v;
    await openPage(page, base);
    await like(board(page)).focus();
    await page.keyboard.press("Enter");
    await question(page).waitFor();
    const at = () => page.evaluate(() => document.activeElement.textContent);
    assert.equal(await at(), "Liked");
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `the question, ${colorScheme}`);
    }
    await page.keyboard.press("Tab");
    assert.equal(await at(), "Yes, keep it");
    await page.keyboard.press("Tab");
    assert.equal(await at(), "No, only for now");
    // On from there: the button after the like. The question stays, and Tab does not lead to it again and again.
    await page.keyboard.press("Tab");
    assert.equal(await at(), "Share");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Enter"); // takes the like back
    await like(board(page)).waitFor();
    assert.equal(await question(page).count(), 1);
    await yes(page).focus();
    await page.keyboard.press("Enter");
    await gone(question(page));
    assert.equal(await at(), "Like");
    assert.deepEqual((await record(page, "mine.may === 'yes'")).likes, []);
  });

  await test("35g", "the question lies over no part of the player and waits while a panel is open, and a no keeps only the settings of the player", async ({ page, tap, base }) => {
    await openSong({ page, base });
    const [song] = await songsHere(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, song);
    await like(board(page)).dispatchEvent("click");
    await question(page).waitFor();
    await inSight(page, "with the question");
    const [row] = await playable(page);
    await more(cardOf(page, row)).dispatchEvent("click");
    await panel(page).waitFor();
    assert.equal(await yes(page).isVisible(), false);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await yes(page).waitFor();
    await tap(no(page));
    await gone(question(page));
    assert.equal(await dock(page).locator("iframe").count(), 1);
    assert.deepEqual(await stored(page), { "song-next-door": { agreed: 1, keep: true, small: false } });
  }, { sites: [FULL] });

  await test("35h", "a song that plays to its end goes into the songs lately played, and one that only begins does not", async ({ page, tap, base }) => {
    await openSong({ page, base });
    const [song] = await songsHere(page);
    await tap(like(board(page)));
    await tap(yes(page));
    await gone(question(page));
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, song);
    // The settings of the player and the songs stand in one record, and neither takes the other away.
    const begun = await record(page, "mine.agreed === 1");
    assert.deepEqual([begun.may, numbers(begun.likes), begun.lately], ["yes", [TUM_HI_HO], []]);
    await page.evaluate(() => window.tube.end());
    const heard = await record(page, "mine.lately.length > 0");
    assert.deepEqual([numbers(heard.lately), numbers(heard.likes), heard.keep], [[TUM_HI_HO], [TUM_HI_HO], true]);
  }, { sites: [FULL] });

  async function openPage(page, base) {
    await page.goto(base + kit.songPages.get(TUM_HI_HO));
    await dealt(page);
  }

  await test("35k", "whoever reads our privacy page before the answer, or after a no, does not lose the likes", async ({ page, tap, base }) => {
    await openPage(page, base);
    const privacy = page.locator(".foot a", { hasText: "Privacy" });
    assert.equal(await privacy.getAttribute("target"), null);
    const read = async () => {
      const [tab] = await Promise.all([page.waitForEvent("popup", { timeout: 5000 }), tap(privacy)]);
      await shows(tab, "Privacy");
      await tab.close();
    };
    await tap(like(board(page)));
    await question(page).waitFor();
    await read();
    await tap(no(page));
    await gone(question(page));
    await read();
    await liked(board(page)).waitFor();
  });
};
