// Browser tests 46 and 46 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, asBuilt, sleep, PLAIN, FULL, BOTH, TUM_HI_HO, search, results, title, says, ready, shows, dealt, cards, board, full, more, dock, upNext, openSong, agree, plays, songAt, playable, panel, here } = kit;

  const help = (page) => page.getByRole("dialog", { name: "Keyboard" });
  const link = (page) => page.locator(".foot").getByRole("button", { name: "Keyboard" });
  /** Until this panel has left the page. A role would not do: a dialog that has just closed has none any more, but the page hears of it only a moment later. */
  const gone = (page, which) => page.locator(`dialog.${which}`).waitFor({ state: "detached" });
  /** Until the page has drawn, and a dialog has told that it closed */
  const settled = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 30))));
  /** The help as it can be read: the keys, and what each does */
  const written = (page) => help(page).locator("dl > div").evaluateAll((all) => all.map((row) => [[...row.querySelectorAll("kbd")].map((key) => (key.querySelector("[aria-hidden]") ?? key).textContent).join(" "), row.querySelector("dd").textContent]));
  const EVERYWHERE = [["/", "Search"], ["L", "Like the song on screen, or undo that"], ["F", "Five more songs"], ["?", "Open or close this list"]];
  const IN_DOCK = [["K Space", "Pause the full song, or go on"], ["N", "Next full song"], ["P", "Back to the start, or to the song before"], ["Q", "Open or close “Up next”"]];
  const KEPT = "song-next-door";
  /** A visitor who has said yes to keeping things. Not again after a reload, or what the page has kept since would be lost. */
  const yes = (page, more = {}) => page.addInitScript(([key, text]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, text); }, [KEPT, JSON.stringify({ may: "yes", ...more })]);
  const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), KEPT);
  const likes = async (page) => (await kept(page)).likes?.map(({ id }) => id) ?? [];
  const focused = (page) => page.evaluate(() => (document.activeElement.labels?.[0] ?? document.activeElement).textContent.trim());
  /** 1: the song plays, 2: it waits */
  const state = (page) => page.evaluate(() => window.tube.state);

  await test(46, "every key does what the help says, and the help names them all", async ({ page, tap, base }) => {
    await yes(page);
    await openSong({ page, base });
    const { keyboard } = page;

    await keyboard.press("?");
    await help(page).waitFor();
    assert.deepEqual(await written(page), [...EVERYWHERE.slice(0, 3), ...IN_DOCK, EVERYWHERE[3]]);
    await keyboard.press("?");
    await gone(page, "keys");

    await keyboard.press("/");
    assert.equal(await search(page).evaluate((box) => box === document.activeElement), true, "/ does not go to the search box");
    assert.equal(await search(page).inputValue(), "", "the / was typed into the box");
    await search(page).blur();

    // L also counts as a capital letter: with Shift, or with Caps Lock
    await keyboard.press("l");
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).likes?.length === 1, KEPT);
    assert.deepEqual(await likes(page), [TUM_HI_HO]);
    const told = page.locator(".foot [role=status]");
    assert.deepEqual([await told.textContent(), await board(page).getByRole("button", { name: "Liked" }).getAttribute("aria-pressed")], ["Liked", "true"]);
    await keyboard.press("L");
    await page.waitForFunction((key) => !JSON.parse(localStorage.getItem(key)).likes?.length, KEPT);
    assert.equal(await told.textContent(), "Not liked any more");

    const before = await dealt(page);
    await keyboard.press("f");
    await dealt(page, before);
    assert.equal(await title(page).textContent(), "Tum Hi Ho");

    // Before a full song plays its keys do nothing, and the space bar scrolls. Nor do they while the visitor reads the notice.
    await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); });
    for (const key of ["k", "n", "p", "q"]) await keyboard.press(key);
    assert.equal(await panel(page).count() + await dock(page).count(), 0);
    await keyboard.press("Space");
    await page.waitForFunction(() => scrollY > 100);
    await tap(full(board(page)));
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    for (const key of ["k", "n", "p", "q"]) await keyboard.press(key);
    await settled(page);
    assert.equal(await upNext(page).count(), 0);
    await agree(page, tap);
    const first = { id: TUM_HI_HO };
    await plays(page, first);
    await page.evaluate(() => { window.tube.at = 40; });

    await keyboard.press("k");
    assert.equal(await state(page), 2, "K does not pause");
    await keyboard.press("k");
    assert.equal(await state(page), 1, "K does not go on");
    // The focus is on the button that was clicked. The space bar must not press it once more.
    await dock(page).getByRole("button", { name: "Up next" }).click();
    await upNext(page).locator("li").first().waitFor();
    await dock(page).getByRole("button", { name: "Up next" }).click();
    await gone(page, "queue");
    await page.evaluate(() => document.activeElement.blur());
    await keyboard.press("Space");
    assert.equal(await state(page), 2, "the space bar does not pause");
    await keyboard.press("Space");
    assert.equal(await state(page), 1, "the space bar does not go on");
    assert.equal(await page.evaluate(() => window.played.length), 1, "a pause began the song again");

    await keyboard.press("q");
    await upNext(page).locator("li").first().waitFor();
    const { name } = (await kit.coming(page))[0];
    // In "Up next" the keys of the dock go on working. Those about the page behind it do not.
    const seen = await dealt(page);
    await keyboard.press("l");
    await keyboard.press("f");
    await keyboard.press("k");
    assert.equal(await state(page), 2);
    await keyboard.press("k");
    await settled(page);
    assert.deepEqual([await likes(page), await dealt(page)], [[], seen]);
    await keyboard.press("q");
    await gone(page, "queue");

    await keyboard.press("n");
    await page.waitForFunction(() => window.played.length === 2);
    assert.equal(await dock(page).locator(".name").textContent(), name, "N does not play the next song");
    await keyboard.press("p");
    await plays(page, first);
    await page.evaluate(() => { window.tube.at = 40; });
    await keyboard.press("p");
    await page.waitForFunction(() => window.tube.at === 0);
    await plays(page, first);
    assert.equal(await page.evaluate(() => window.tubes), 1);

    // The help makes room for "Up next", and the other way round.
    await keyboard.press("?");
    await help(page).waitFor();
    await kit.inSight(page, "the help");
    const [above, under, button] = await Promise.all([help(page).boundingBox(), dock(page).boundingBox(), help(page).getByRole("switch").boundingBox()]);
    assert(above.y >= 0 && above.y + above.height <= under.y && button.y + button.height <= above.y + above.height, "the help does not end above the dock, or its switch is out of sight");
    await keyboard.press("q");
    await upNext(page).waitFor();
    await gone(page, "keys");
    await keyboard.press("?");
    await help(page).waitFor();
    await gone(page, "queue");
    await keyboard.press("/");
    await gone(page, "keys");
    assert.equal(await search(page).evaluate((box) => box === document.activeElement), true, "/ does not lead out of the help");
  }, { sites: [FULL] });

  await test("46b", "no key does anything while somebody types, with Ctrl, Alt or Meta, in a panel that locks the page, or in YouTube's player", async ({ page, tap, base }) => {
    await yes(page);
    await openSong({ page, base });
    const { keyboard } = page;
    const seen = await dealt(page);
    const still = async (what) => {
      await settled(page);
      assert.deepEqual([await help(page).count() + await upNext(page).count(), await likes(page), await dealt(page), await title(page).textContent()], [0, [], seen, "Tum Hi Ho"], what);
    };

    const ALL = "/lfknpq? LFKNPQ";
    await search(page).click();
    await keyboard.type(ALL);
    assert.equal(await search(page).inputValue(), ALL);
    await still("in the search box");
    await search(page).fill("arijit");
    await results(page).first().waitFor();
    await search(page).press("ArrowDown"); // to the first result, where letters may count, but a held key counts only once
    await keyboard.press("Escape");
    await search(page).fill("");
    // A field for a name, wherever a part of the site has one
    for (const field of ["input", "textarea"]) {
      await page.evaluate((tag) => { const e = document.createElement(tag); e.id = "name"; e.setAttribute("aria-label", "Name"); document.querySelector("main").prepend(e); e.focus(); }, field);
      await keyboard.type(ALL);
      assert.equal(await page.locator("#name").inputValue(), ALL);
      await page.evaluate(() => document.getElementById("name").remove());
      await still(field);
    }

    for (const held of ["Control", "Alt", "Meta"]) for (const key of ["KeyL", "KeyF", "KeyQ", "Slash"]) {
      // Sent into the page and not pressed: the browser itself has other plans with some of them.
      const spent = await page.evaluate(([mod, code]) => !document.body.dispatchEvent(new KeyboardEvent("keydown", { key: code === "Slash" ? "/" : code.at(-1).toLowerCase(), code, [mod]: true, bubbles: true, cancelable: true })), [{ Control: "ctrlKey", Alt: "altKey", Meta: "metaKey" }[held], key]);
      assert.equal(spent, false, `${held} and ${key}`);
    }
    await still("with a second key");

    await tap(more(board(page)));
    await panel(page).waitFor();
    for (const key of ["l", "f", "?", "/"]) await keyboard.press(key);
    await settled(page);
    assert.equal(await panel(page).count(), 1);
    assert.equal(await help(page).count(), 0);
    await keyboard.press("Escape");
    await gone(page, "panel");
    await still("behind a panel");

    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    await page.locator(".dock iframe").focus();
    for (const key of ["k", "n", "q", "?"]) await keyboard.press(key);
    await still("in YouTube's player");
    assert.deepEqual([await state(page), await page.evaluate(() => window.played.length)], [1, 1]);

    // Held down, a key counts once.
    await page.evaluate(() => document.activeElement.blur());
    await keyboard.down("k");
    await keyboard.down("k");
    await keyboard.down("k");
    await keyboard.up("k");
    assert.equal(await state(page), 2, "K counted more than once");
    await keyboard.press("k");
    // Whoever goes to a button with the keyboard presses it with the space bar, as everywhere.
    await dock(page).getByRole("button", { name: "Up next" }).focus();
    await keyboard.press("Shift+Tab");
    await keyboard.press("Tab");
    await keyboard.press("Space");
    await upNext(page).waitFor();
    assert.equal(await state(page), 1, "the space bar paused the song instead");
  }, { sites: [FULL] });

  await test("46c", "the help: how it opens, its order with Tab, what it leaves out without full songs, and nothing that a screen reader would miss", async (v) => {
    const { page, tap, base, size } = v;
    const { keyboard } = page;
    await page.goto(base);
    await ready(page);
    // The link is only for people with a mouse or a touchpad, who have a keyboard too. The key works for everybody.
    const wide = size.width > 600;
    assert.equal(await link(page).isVisible(), wide);
    assert.equal(await page.locator(".to-keys").count(), 1, "the build draws the link for everybody");
    if (wide) await link(page).focus();
    await keyboard.press(wide ? "Enter" : "?");
    await help(page).waitFor();
    assert.equal(await focused(page), "Keyboard", "the reading position is not on the heading");
    const text = await help(page).innerText();
    if (base === PLAIN.base) {
      assert.deepEqual(await written(page), EVERYWHERE);
      assert.doesNotMatch(text, /YouTube|full song|Up next|queue|pause/i);
    } else assert.match(text, /Pause the full song/);
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `help, ${colorScheme}`);
    }
    // What a screen reader says for the signs, which it would pass over
    assert.match(await help(page).ariaSnapshot(), /Slash[\s\S]*Question mark/);
    await keyboard.press("Tab");
    assert.equal(await focused(page), "Close");
    await keyboard.press("Tab");
    assert.equal(await focused(page), "Use these keys");
    const button = help(page).getByRole("switch", { name: "Use these keys", checked: true });
    assert.equal(await button.evaluate((b) => document.getElementById(b.getAttribute("aria-describedby")).textContent), "They do nothing while you type.");
    await keyboard.press("Escape");
    await gone(page, "keys");
    if (wide) assert.equal(await link(page).evaluate((b) => b === document.activeElement), true, "the reading position was lost");

    // Every way out: its own button, its own key, and a tap beside it.
    for (const out of ["button", "key", "beside"]) {
      await keyboard.press("?");
      await help(page).waitFor();
      if (out === "button") await tap(help(page).getByRole("button", { name: "Close" }));
      else if (out === "key") await keyboard.press("?");
      else await (wide ? page.mouse.click(4, 4) : page.touchscreen.tap(4, 4));
      await gone(page, "keys");
    }
  }, { sites: BOTH });

  await test("46d", "switched off means off: no key does anything, and after a yes that stays so", async ({ page, tap, base }) => {
    const { keyboard } = page;
    const address = `${base}/?song=${TUM_HI_HO}`;
    const off = async () => {
      await keyboard.press("?");
      const button = help(page).getByRole("switch", { name: "Use these keys" });
      await tap(button);
      assert.equal(await button.getAttribute("aria-checked"), "false");
      await says(page, "They are off. “Keyboard” at the end of the page opens this list.");
      await keyboard.press("?"); // off at once, here too
      await settled(page);
      assert.equal(await help(page).count(), 1);
      await tap(help(page).getByRole("button", { name: "Close" }));
      await gone(page, "keys");
    };
    const dead = async () => {
      const seen = await dealt(page);
      await page.evaluate(() => document.activeElement.blur());
      for (const key of ["/", "l", "f", "?"]) await keyboard.press(key);
      await settled(page);
      assert.deepEqual([await help(page).count(), await search(page).evaluate((box) => box === document.activeElement), await dealt(page)], [0, false, seen]);
      assert.equal(await link(page).isVisible(), true, "no way back to the switch");
    };

    // Without an answer to the question nothing is kept: a new page has the keys again.
    await page.goto(address);
    await dealt(page);
    await off();
    await dead();
    assert.equal(await kept(page), null);
    await page.reload();
    await dealt(page);
    await keyboard.press("?");
    await help(page).waitFor();

    await keyboard.press("?");
    await gone(page, "keys");
    await off();
    // The question comes when the help has gone.
    await tap(page.getByRole("button", { name: "Yes, keep it" }));
    await dead();
    assert.equal((await kept(page)).keys, false);
    await page.reload();
    await dealt(page);
    await dead();
    assert.deepEqual(await likes(page), []);
    // The page begins as the build has drawn it, also with the keys off.
    await asBuilt(page, base);
    await page.goto(address);
    await dealt(page);

    await tap(link(page));
    await tap(help(page).getByRole("switch", { name: "Use these keys", checked: false }));
    await help(page).getByRole("switch", { checked: true }).waitFor();
    await keyboard.press("?");
    await gone(page, "keys");
    await keyboard.press("?");
    await help(page).waitFor();
  });

  await test("46e", "on large screens everything on the page can be brought out from under the dock, and lines are not too long to read", async ({ page, tap, base, size }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length);
    const free = async (what) => {
      await page.keyboard.press("Tab"); // somebody who uses the keys: for them a row that scrolls sideways shows all of a tile
      const hidden = await page.evaluate(() => {
        const out = [];
        for (const e of document.querySelectorAll("main :is(a, button, input), .foot :is(a, button)")) {
          if (!e.checkVisibility()) continue;
          e.focus(); // the browser scrolls to it as it does for Tab
          const { x, y, width, height } = e.getClientRects()[0];
          // Its four corners, a little inside: nothing may lie over them, and they are in the window.
          for (const [i, j] of [[0.1, 0.15], [0.9, 0.15], [0.1, 0.85], [0.9, 0.85]]) {
            const at = document.elementFromPoint(x + width * i, y + height * j);
            if (!at || at.closest(".dock, .top")) { out.push(`${e.textContent.slice(0, 40)}: ${at?.closest(".dock, .top").className ?? "outside the window"}`); break; }
          }
        }
        return out;
      });
      assert.deepEqual(hidden, [], what);
      const long = await page.evaluate(() => [...document.querySelectorAll("main p, .foot p")].filter((e) => {
        const text = document.createRange();
        text.selectNodeContents(e);
        const rem = parseFloat(getComputedStyle(e).fontSize);
        return Math.max(0, ...[...text.getClientRects()].map(({ width }) => width)) > 48 * rem; // about 100 letters
      }).map((e) => e.textContent.slice(0, 60)));
      assert.deepEqual(long, [], `${what}: lines of more than about 100 letters`);
    };
    await free("song");
    await page.locator(".board .facts a").last().click(); // its film
    await page.locator(".list").waitFor();
    await free("film");
    await page.locator(".brand").click();
    await ready(page);
    await free("start");
    await page.getByRole("link", { name: "Marathi" }).click();
    await shows(page, "Marathi songs");
    await free("list");
    await page.locator(".yours").click();
    await page.locator('.yours[aria-current="page"]').waitFor();
    await settled(page);
    await free("your songs");
    assert.equal(await page.evaluate(() => window.tubes), 1);
  }, { sizes: [{ width: 1280, height: 800 }, { width: 1920, height: 1080 }, { width: 2560, height: 1300 }], sites: [FULL] });
};
