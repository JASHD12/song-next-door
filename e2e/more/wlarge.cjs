// Browser tests 57 to 57e: letters twice as large on a phone, and the reading position after buttons that go. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, sleep, file, FULL, board, dock, full, agree, playable, upNext, coming } = kit;
  const NOON = Date.UTC(2026, 11, 24, 12);
  const keptOf = (rows) => rows.map((row, i) => {
    const [id, title, , singers] = file.songs[row];
    return { id, title, singer: file.singers[singers[0]] ?? "", at: NOON - i * 60_000 };
  });
  const some = (count, step = 7) => keptOf(Array.from({ length: count }, (_, i) => i * step));
  const visitor = () => ({ agreed: 1, keep: true, small: false, may: "yes", likes: some(30), lately: some(12, 11), lists: [{ id: 7, name: "Road trip", made: 1, songs: some(6) }] });
  /** Fills the record as another visit has left it, and opens a page. */
  const visit = async (page, base, record, address) => {
    await page.goto(`${base}/terms`);
    await page.evaluate((text) => (text ? localStorage.setItem("song-next-door", text) : localStorage.clear()), record && JSON.stringify(record));
    await page.goto(base + address);
    await page.locator('[data-songs="open"]').waitFor();
  };
  /** The visitor's own setting in the browser, not one of the page */
  const letters = async (page, percent) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", { fontSizes: { standard: 0.16 * percent } });
    await page.waitForFunction((size) => parseFloat(getComputedStyle(document.documentElement).fontSize) === size, 0.16 * percent);
  };
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  const focused = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
  const PHONES = [{ width: 320, height: 640 }, { width: 360, height: 740 }, { width: 412, height: 780 }];
  const ON_THEIR_SIDE = [{ width: 640, height: 360 }, { width: 740, height: 360 }, { width: 915, height: 412 }];

  /** What can be tapped but is not whole in the width of the window or of its box, and names of songs that are cut off or too narrow to read */
  const faults = (page) => page.evaluate((wide) => {
    const seen = (e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest(".unseen");
    const says = (e) => `${e.tagName} "${(e.ariaLabel || e.textContent || e.placeholder || "").trim().slice(0, 30)}"`;
    const out = [];
    // A phone makes its window wider when something on the page is, so innerWidth would not tell
    if (document.documentElement.scrollWidth > wide) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of [...document.querySelectorAll("a, button, input, textarea")].filter(seen)) {
      let { left, right } = e.getBoundingClientRect();
      if (e.closest(".row, .times ul")) [left, right] = [0, right - left]; // a row that scrolls brings it into the window, if it is not too wide
      if (left < -1 || right > wide + 1) out.push(`${says(e)} from ${Math.round(left)} to ${Math.round(right)}`);
    }
    for (const e of [...document.querySelectorAll("li .line .name")].filter(seen)) {
      const width = e.parentElement.getBoundingClientRect().width;
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") out.push(`${says(e)} is cut off`);
      if (e.closest(".line").clientWidth < 200) out.push(`${says(e)} has a line of ${Math.round(width)}`);
    }
    for (const e of [...document.querySelectorAll("li .line .explicit")].filter(seen)) {
      // The margin with the dots is cut off: see .facts in the style sheet
      const facts = e.closest(".facts");
      if (e.getBoundingClientRect().left < facts.getBoundingClientRect().left + parseFloat(getComputedStyle(facts).fontSize) * 0.9) out.push(`"Explicit" of ${says(facts.previousElementSibling)} is cut off`);
    }
    for (const e of [...document.querySelectorAll(".play-all button")].filter(seen)) {
      const words = document.createRange();
      words.selectNodeContents(e.lastChild);
      const mark = e.querySelector(".mark")?.getBoundingClientRect().left ?? wide;
      if (words.getClientRects().length > 1 || mark < e.getBoundingClientRect().left + 2) out.push(`${says(e)} does not fit into its button`);
    }
    for (const e of [...document.querySelectorAll(".house .facts, .song .sign, .song .facts, .card .sign, .card .facts, .quick .name, .example .name, .thing .name")].filter(seen)) {
      const { offsetWidth } = e.closest(":is(.quick, .example) span:has(> .name)") ?? e; // the room for the words, not the words
      if (offsetWidth < 100) out.push(`${says(e)} has ${offsetWidth}`);
    }
    return out.slice(0, 6);
  }, page.viewportSize().width);

  await test(57, "with letters twice as large everything on a phone can be reached, and every name of a song read", async ({ page, base, tap }) => {
    await letters(page, 200);
    for (const address of ["/", "/?my=songs", "/?my=likes", "/?my=lately", "/?my=list-7", "/?my=mix-1", "/?my=taste", "/?my=bring", "/?my=numbers", "/?singer=Arijit%20Singh", "/?best=hi-1990", "/song/tum-hi-ho-1073359419"]) {
      await visit(page, base, visitor(), address);
      if (address.includes("mix")) await page.locator(".mix .lines").waitFor();
      if (address.includes("list")) await page.locator(".fits li").first().waitFor();
      assert.deepEqual(await faults(page), [], address);
      assert((await page.getByRole("searchbox").first().evaluate((e) => e.clientWidth)) > 200, `${address}: the search box is too narrow`);
      if (address.includes("list")) {
        await tap(button(page, "Edit"));
        assert.deepEqual(await faults(page), [], `${address}, while sorting`);
      }
    }
    for (const address of ["/about", "/privacy", "/terms"]) {
      await page.goto(base + address);
      assert.deepEqual(await faults(page), [], address);
    }
    await visit(page, base, visitor(), "/?my=likes");
    await tap(button(page, "Play all"));
    await page.waitForFunction(() => window.played?.length === 1);
    assert.deepEqual(await faults(page), [], "with the dock");
    assert(await dock(page).evaluate((e) => e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth), "a part of the dock is cut off");
    const [top, player] = await dock(page).evaluate((e) => [e.getBoundingClientRect().top, e.querySelector("iframe").getBoundingClientRect()].map((r) => r.top ?? r));
    assert(top >= 0 && player >= top, "the player is not whole in the window");
    // In a window as low as this the dock has no "Up next". With letters a little smaller it has.
    await letters(page, 125);
    await visit(page, base, visitor(), "/?my=likes");
    await tap(button(page, "Play all"));
    await page.waitForFunction(() => window.played?.length === 1);
    assert.deepEqual(await faults(page), [], "with the dock, letters a quarter larger");
    await tap(button(dock(page), "Up next"));
    await upNext(page).locator("li").first().waitFor();
    assert.deepEqual(await faults(page), [], "with Up next");
  }, { sites: [FULL], sizes: PHONES });

  await test("57b", "the question about keeping, and the way on in the singers' questions, never hide what the keyboard stands on, however large the letters are", async ({ page, base, size }) => {
    /** What has the focus, if nothing of it can be seen: it lies under the question, the dock, the top row or the way on, or outside the window */
    const hidden = () => page.evaluate(() => {
      const e = document.activeElement;
      if (e === document.body || e.closest(".keep, .dock, .onward")) return "";
      const r = e.getBoundingClientRect();
      const free = [0.02, 0.25, 0.5, 0.75, 0.98].some((x) => [0.1, 0.5, 0.9].some((y) => {
        const top = document.elementFromPoint(r.left + r.width * x, r.top + r.height * y);
        return top && (e.contains(top) || top.contains(e));
      }));
      return free ? "" : `${e.tagName} "${(e.ariaLabel || e.textContent).slice(0, 30)}"`;
    });
    for (const percent of [100, 125, 150, 200]) {
      await letters(page, percent);
      for (const playing of [false, true]) {
        await visit(page, base, null, "/song/tum-hi-ho-1073359419");
        if (playing) {
          await playable(page);
          await board(page).locator("button:not([aria-haspopup])", { hasText: "Full song" }).waitFor(); // until the list of videos is here, it leads to the other apps
          await full(board(page)).click();
          await agree(page, (one) => one.click());
        }
        await button(board(page), "Like").press("Enter");
        const keep = page.locator(".keep");
        await keep.waitFor();
        const free = await keep.evaluate((e) => e.getBoundingClientRect().top);
        const heading = await keep.locator("h2").evaluate((e) => {
          const { left, top, height } = e.getBoundingClientRect();
          return e.contains(document.elementFromPoint(left + 5, top + height / 4));
        });
        assert(heading, `${percent} percent${playing ? ", with the dock" : ""}: the question itself cannot be read`);
        if (percent === 100) {
          await keep.locator(".answers").evaluate((e) => Promise.all(e.getAnimations().map((one) => one.finished))); // until then they take no tap
          const answers = await keep.getByRole("button").evaluateAll((all) => all.map((e) => {
            const { left, top, width, height } = e.getBoundingClientRect();
            return [0.1, 0.9].every((y) => e.contains(document.elementFromPoint(left + width / 2, top + height * y)));
          }));
          assert.deepEqual(answers, [true, true], `${playing ? "with the dock " : ""}the answers are not in sight`);
        }
        if (!playing) assert(free > 0.4 * size.height, `${percent} percent: the question leaves only ${free} pixels`);
        const under = [];
        for (let i = 0; i < 28; i++) {
          await page.keyboard.press("Tab");
          await sleep(20);
          const what = await hidden();
          if (what) under.push(what);
        }
        assert.deepEqual(under, [], `${percent} percent${playing ? ", with the dock" : ""}`);
      }
      await visit(page, base, visitor(), "/?my=taste");
      const first = page.locator(".choose button").first();
      await first.focus();
      const under = [];
      for (let i = 0; i < 10; i++) {
        const what = await hidden();
        if (what) under.push(what);
        await page.keyboard.press("Tab");
        await sleep(20);
      }
      assert.deepEqual(under, [], `${percent} percent, languages`);
      const covers = await page.locator(".onward").evaluate((e) => (getComputedStyle(e).position === "sticky" ? e.getBoundingClientRect().height / innerHeight : 0));
      assert(covers < (size.height < 500 ? 0.4 : 0.25), `${percent} percent: the way on covers ${covers} of the window`);
    }
  }, { sites: [FULL], sizes: [...PHONES, ...ON_THEIR_SIDE] });

  await test("57c", "Keep as a list, Try again, Bring another list and Keep them on this device go, and the reading position does not", async ({ page, base }) => {
    const kept = async (what) => {
      await button(page, "Keep as a list").press("Enter");
      await page.getByRole("link", { name: "Open your list" }).waitFor();
      assert.equal(await focused(page), "kept", what);
    };
    /** The files with the neighbours do not come, until the visitor tries again */
    let broken = false;
    await page.route(/\/next\/\d+\.json/, (route) => (broken ? route.abort() : route.continue()));
    const again = async (what, there, place) => {
      await button(page, "Try again").waitFor();
      broken = false;
      await button(page, "Try again").press("Enter");
      await page.locator(there).first().waitFor();
      assert.equal(await focused(page), place, what);
    };
    broken = true;
    await visit(page, base, visitor(), "/?my=mix-1");
    await again("a mix", ".mix .lines", "title");
    await kept("a mix");

    broken = true;
    await visit(page, base, visitor(), "/?my=list-7");
    await again("songs that fit", ".fits li", "fits");

    await visit(page, base, visitor(), "/?my=taste");
    await button(page, "Skip").press("Enter");
    await page.getByRole("heading", { name: "Whose voices do you love?" }).waitFor();
    broken = true;
    await button(page, "Skip").press("Enter");
    await again("the mix of the singers", ".mix .lines", "title");
    await kept("the mix of the singers");

    await visit(page, base, visitor(), "/?my=bring");
    await page.locator("#paste").fill("Tum Hi Ho - Arijit Singh");
    await button(page, "Find my songs").press("Enter");
    await button(page, "Bring another list").press("Enter");
    await page.locator("#paste").waitFor();
    assert.equal(await focused(page), "paste");

    await visit(page, base, null, "/song/tum-hi-ho-1073359419");
    await button(board(page), "Like").click();
    await button(page, "No, only for now").click();
    await page.locator(".yours").click();
    await button(page, "Keep them on this device").press("Enter");
    await button(page, "Keep them on this device").waitFor({ state: "detached" });
    // It stands on the sentence that says where the songs are now, so that it is read aloud.
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Only on this device. Nobody else sees them.");
  }, { sites: [FULL] });

  await test("57d", "in Up next a second press on Up, Down or Remove does the same once more, and never plays another song", async ({ page, base }) => {
    await visit(page, base, visitor(), "/?my=likes");
    await button(page, "Play all").click();
    await page.waitForFunction(() => window.played?.length === 1);
    await button(dock(page), "Up next").click();
    const names = async () => (await coming(page)).map(({ name }) => name);
    const [a, b, c, d] = await names();
    const playing = await dock(page).locator(".name").textContent();
    const at = () => page.evaluate(() => [document.activeElement.ariaLabel, document.activeElement.closest("li")?.querySelector(".name").textContent]);
    const press = () => page.keyboard.press("Enter");
    const now = async (...first) => assert.deepEqual((await names()).slice(0, first.length), first);
    await button(upNext(page).locator("li").nth(3), "Up").focus();
    await press();
    await now(a, b, d, c);
    assert.deepEqual(await at(), ["Up", d]);
    await upNext(page).getByRole("status").filter({ hasText: `${d} is number 3 now.` }).waitFor({ state: "attached" });
    await press();
    await press();
    await now(d, a, b, c);
    // At the top it stays in reach and does nothing more.
    assert.deepEqual(await at(), ["Up", d]);
    await press();
    await now(d, a, b, c);
    await page.keyboard.press("Tab");
    await press();
    await press();
    await now(a, b, d, c);
    assert.deepEqual(await at(), ["Down", d]);
    await page.keyboard.press("Tab");
    await press();
    assert.deepEqual(await at(), ["Remove", c]);
    await upNext(page).getByRole("status").filter({ hasText: `${d} is out of the queue.` }).waitFor({ state: "attached" });
    await press();
    await now(a, b);
    assert(!(await names()).some((name) => name === c || name === d));
    assert.equal(await dock(page).locator(".name").textContent(), playing, "another song plays");
    assert.equal(await page.evaluate(() => window.played.length), 1);
  }, { sites: [FULL] });

  await test("57e", "beside a button neither Explicit nor film, singer and year are cut off: they take a second line", async ({ page, base }) => {
    const rows = file.songs.flatMap(([, name], row) => (/^Dhurandhar - Title Track/.test(name) ? [row] : [])).slice(0, 1);
    assert.equal(rows.length, 1);
    const likes = keptOf(rows);
    await visit(page, base, { ...visitor(), likes, lately: likes }, "/?my=likes");
    for (const address of ["likes", "lately"]) {
      if (address === "lately") await visit(page, base, { ...visitor(), likes, lately: likes }, "/?my=lately");
      const [label, box, cut, height] = await page.locator(".mine .explicit").evaluate((e) => [e.getBoundingClientRect().right, e.closest(".facts").getBoundingClientRect().right,
        [...e.closest(".facts").children].filter((part) => part.scrollWidth > part.clientWidth + 1).map((part) => part.textContent), e.closest(".facts").clientHeight]);
      assert(label <= box + 0.5, `${address}: the label ends at ${label}, its box at ${box}`);
      assert.deepEqual(cut, [], `${address}: cut off`);
      assert(height < 65, `${address}: the facts are ${height} pixels high, more than three lines`);
    }
  }, { sites: [FULL], sizes: PHONES });
};
