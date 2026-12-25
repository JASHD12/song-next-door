// Browser tests 110 to 116: what first-time visitors stumbled over on the page of a song. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, dealt, cards, door, shows, board, openSong, full, agree, plays, ready, fine, sleep, BOTH, FULL, TUM_HI_HO } = kit;
  const KEPT = "song-next-door";
  const open = async (page, base) => { await page.goto(`${base}/?song=${TUM_HI_HO}`); await dealt(page); };
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  /** Everything about the cards that a visitor sees */
  const seen = (page) => cards(page).evaluateAll((all) => all.map((c) => [c.querySelector("h3").id, c.querySelector(".reason").textContent, ...[...c.querySelectorAll(".vote")].map((b) => b.textContent)]));
  const height = (page) => page.evaluate(() => scrollY);
  const reason = (card) => card.locator(".reason button");

  await test(110, "Back, Forward and a reload find the same five songs at the same place; likes and skips stay with them, after a reload only if they may be kept", async ({ page, tap, base }) => {
    await open(page, base);
    const all = await dealt(page);
    await tap(button(cards(page).nth(1), "Like"));
    await tap(button(cards(page).nth(3), "Skip"));
    await cards(page).nth(3).scrollIntoViewIfNeeded();
    const [before, at] = [await seen(page), await height(page)];
    const name = await cards(page).nth(2).locator("h3").innerText();
    await door(cards(page).nth(2)).dispatchEvent("click");
    await shows(page, name);
    const second = await dealt(page, all);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.deepEqual([await seen(page), await height(page)], [before, at]);
    await page.goForward();
    await shows(page, name);
    assert.deepEqual(await dealt(page), second);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    // Nobody has said yes: neither the browser's store nor its history knows of the like and the skip
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length, history.state.cards.map((card) => card[4]).join("")]), [0, 0, ""]);
    await page.reload();
    assert.deepEqual(await dealt(page), all);
    assert.equal(await page.locator(".liked, .skipped").count(), 0);
    // The question has gone, and with it the room that the page kept for it
    await page.waitForFunction((y) => scrollY === Math.min(y, document.documentElement.scrollHeight - innerHeight), at);

    await tap(button(cards(page).nth(1), "Like"));
    await tap(button(page, "Yes, keep it"));
    await tap(button(cards(page).nth(3), "Skip"));
    const kept = await seen(page);
    await page.reload();
    assert.deepEqual(await dealt(page), all);
    assert.deepEqual(await seen(page), kept);
    // "Five more" knows them all, and the like counts
    await tap(button(page, "Five more"));
    const more = await dealt(page, all);
    assert.equal(more.length, 5);
    await page.reload();
    assert.deepEqual(await dealt(page), more);

    // "Delete everything" takes them out of the history too
    await tap(page.locator(".nav").getByRole("link", { name: "Your songs" }));
    await tap(button(page, "Delete everything on this device"));
    await tap(button(page, "Delete everything"));
    await page.waitForFunction((key) => !localStorage.getItem(key), KEPT);
    await page.reload();
    await shows(page, "Your songs");
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.equal((await dealt(page)).length, 5);
    assert.equal(await page.locator(".liked, .skipped").count(), 0);
    assert.notDeepEqual(await dealt(page), more);
  }, { sites: BOTH });

  await test(111, "a tap on a reason explains it and opens no song, with finger, mouse and keyboard; a reason from a like says so", async (v) => {
    const { page, tap, base } = v;
    await open(page, base);
    const first = reason(cards(page).first());
    assert.equal(await first.innerText(), "Often played with Tum Hi Ho");
    assert.deepEqual([await first.getAttribute("aria-expanded"), await cards(page).first().locator(".about").count()], ["false", 0]);
    await tap(first);
    const about = "At least three listeners who share their music history in public played this song and “Tum Hi Ho” close together.";
    assert.equal(await cards(page).first().getByRole("status").locator(".about").innerText(), about);
    assert.equal(await page.locator("h1").innerText(), "Tum Hi Ho");
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `a reason explained, ${colorScheme}`);
    }
    assert.equal(await first.evaluate((b) => b === document.activeElement), true);
    await page.keyboard.press("Enter");
    assert.deepEqual([await first.getAttribute("aria-expanded"), await page.locator(".about").count()], ["false", 0]);
    // Every reason has its words
    for (const one of await cards(page).all()) {
      await reason(one).press("Space");
      assert.match(await one.locator(".about").innerText(), /^[^{}]{30,}\.$/);
      assert.doesNotMatch(await one.locator(".about").innerText(), /undefined|null|“”/);
    }
    // The next five after a like of the first one: at least one comes from there, and says so
    const liked = await cards(page).first().locator("h3").innerText();
    await tap(button(cards(page).first(), "Like"));
    const old = await dealt(page);
    await tap(button(page, "Five more"));
    await dealt(page, old);
    const reasons = await page.locator(".card .reason").allInnerTexts();
    assert(reasons.some((text) => text.startsWith(`You liked ${liked}. `)), `${reasons}`);
  }, { sites: BOTH });

  await test(112, "after a skip and Five more one line says what the skip did", async ({ page, tap, base }) => {
    await open(page, base);
    const all = await dealt(page);
    assert.equal(await page.locator("#told").count(), 0);
    const skipped = await cards(page).first().locator("h3").innerText();
    await tap(button(cards(page).first(), "Skip"));
    await tap(button(page, "Five more"));
    await dealt(page, all);
    const told = await page.locator("#told").innerText();
    assert(told.startsWith(`You skipped “${skipped}”`), told);
    for (const name of await page.locator(".card h3").allInnerTexts()) assert(!told.includes(`“${name}”`), `${name} has come all the same: ${told}`);
    assert.equal(await page.locator("#next").evaluate((h) => h === document.activeElement && h.getAttribute("aria-describedby")), "told");
    const now = await dealt(page);
    await tap(button(page, "Five more"));
    await dealt(page, now);
    assert.equal(await page.locator("#told").count(), 0);
  });

  await test(113, "the question about keeping lets Tab go on to the end of the page and out of it", async ({ page, base }) => {
    await open(page, base);
    await button(board(page), "Like").focus();
    await page.keyboard.press("Enter");
    await button(page, "Yes, keep it").waitFor();
    const at = () => page.evaluate(() => (document.activeElement === document.body ? "out" : document.activeElement.textContent));
    for (const text of ["Yes, keep it", "No, only for now", "Share"]) {
      await page.keyboard.press("Tab");
      assert.equal(await at(), text);
    }
    await button(page, "No, only for now").focus(); // as somebody who has come to the end of the page
    await page.keyboard.press("Tab");
    assert.notEqual(await at(), "Share", "Tab leads back into the page again and again");
    await button(page, "Yes, keep it").focus();
    await page.keyboard.press("Shift+Tab");
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest(".foot, .nav"))), true, "Shift and Tab do not lead to what stands before it");
  });

  await test(114, "the help for the keys leaves the page in sight", async ({ page, base }) => {
    await open(page, base);
    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "Keyboard" });
    await help.waitFor();
    assert.equal(await help.evaluate((d) => getComputedStyle(d, "::backdrop").backgroundColor), "rgba(0, 0, 0, 0)");
    const { x, y } = await help.boundingBox();
    const title = await page.locator("h1").boundingBox();
    assert(title.y + title.height <= y || title.x + title.width <= x, "it lies over the song");
  }, { sizes: [{ width: 1280, height: 800 }] });

  await test(115, "no name of a singer is broken within a word, unless a hyphen shows it", async ({ page, base, tap }) => {
    const broken = () => page.locator(":is(.faces, .voices) .name").evaluateAll((all) => all.flatMap((e) => {
      const node = e.firstChild;
      return [...node.data.matchAll(/[^\s\u00ad]+/g)].filter(({ 0: word, index }) => {
        const range = document.createRange();
        const line = (i) => { range.setStart(node, i); range.setEnd(node, i + 1); return Math.round([...range.getClientRects()].at(-1).top); }; // at(-1): the first one may be the hyphen before it
        return line(index) !== line(index + word.length - 1);
      }).map(([word]) => word);
    }));
    await page.goto(base);
    await ready(page);
    assert.deepEqual(await broken(), []);
    await page.goto(`${base}/?my=taste`);
    await tap(page.getByRole("button", { name: /Tamil/ }));
    await tap(page.locator(".onward").getByRole("button").last());
    await page.locator(".voices .name").first().waitFor();
    for (let i = 0; i < 4 && await button(page, "Show others").count(); i++) await tap(button(page, "Show others"));
    assert((await page.locator(".voices .name").allInnerTexts()).some((name) => /Balasubrah\u00ad?manyam/.test(name)), "the longest name is not here");
    assert.deepEqual(await broken(), []);
  }, { sizes: [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 1280, height: 800 }] });

  await test(116, "“Light” is in sight without scrolling on every page with a script, one switch at a time, also beside the dock", async (v) => {
    const { page, tap, base } = v;
    const light = button(page, "Light");
    for (const address of ["/", `/?song=${TUM_HI_HO}`, "/?my=songs", "/?language=Tamil"]) {
      await page.goto(base + address);
      await page.locator('h1').first().waitFor();
      assert.equal(await light.count(), 1, address);
      const { y, height: high } = await light.boundingBox();
      assert(y >= 0 && y + high <= v.size.height, `${address}: at ${y}`);
    }
    await openSong(v);
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    assert.equal(await light.count(), 1);
    await tap(light);
    assert.equal(await light.getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains("light")), true);
    await sleep(50);
  }, { sites: [FULL] });
};
