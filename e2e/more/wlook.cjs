// Browser tests 61 to 63 and those with a letter behind them: the covers of the start page, its shelves, the menu, and the switch for light colours.
// kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { CHART, feed } = require("../fake-apple.cjs");

module.exports = async (kit) => {
  const { test, fine, asBuilt, inSight, sleep, FULL, BOTH, TUM_HI_HO, APPLE, KESARIYA, file, ready, shows, says, title, places, unmoved, lookups, clips, hear, stop, dealt, board, dock, full, openSong, agree, plays, search } = kit;
  const KEPT = "song-next-door";
  const tunes = (page) => page.locator(".tune");
  const covered = (page) => page.waitForFunction(() => { const all = [...document.querySelectorAll(".tune")]; return all.length > 12 && all.every((e) => e.querySelector(".badge")); });
  const idOf = (tune) => tune.locator("a").first().evaluate((a) => Number(/(\d+)$/.exec(a.pathname)[1]));

  await test(61, "every cover on the start page has Apple's badge with the right link and the words on its card, and one call brings them all", async (v) => {
    const { page, calls, tap, base } = v;
    await page.goto(base);
    await ready(page);
    await covered(page);
    const all = await tunes(page).evaluateAll((all) => all.map((tune) => {
      const [picture, badge] = [tune.querySelector(".cover img"), tune.querySelector("a.badge")];
      const [box, small] = [picture.getBoundingClientRect(), badge.querySelector("img").getBoundingClientRect()];
      let changed = "";
      for (let e = picture; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.filter !== "none" || s.opacity !== "1") changed += `${e.className} `; }
      return {
        id: Number(/(\d+)$/.exec(tune.querySelector("a").pathname)[1]), whole: box.width >= 88 && Math.abs(box.width - box.height) < 1, changed,
        link: badge.href, src: badge.querySelector("img").getAttribute("src"), alt: badge.querySelector("img").alt, high: small.height >= 12, shape: Math.abs(small.width / small.height - 140.62 / 41) < 0.02,
        words: tune.innerText.includes("provided courtesy of iTunes"), clip: tune.querySelector(".clip").textContent,
      };
    }));
    for (const { id, ...rest } of all) assert.deepEqual(rest, {
      whole: true, changed: "", link: `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`, src: "/apple-music-badge.svg", alt: "Listen on Apple Music", high: true, shape: true, words: true, clip: "Hear a clip",
    });
    assert.deepEqual(lookups(calls).map((ids) => ids.length), [all.length], "one call for all covers");
    assert.deepEqual(new Set(lookups(calls)[0]), new Set(all.map(({ id }) => id)));
    assert.equal(await page.locator('img[src*="mzstatic"]').count(), all.length, "a cover outside of its card");
    // Nothing lies over a cover.
    const over = await page.evaluate(() => { const e = document.querySelector(".tune .cover img"); e.scrollIntoView({ block: "center" }); const { x, y, width } = e.getBoundingClientRect(); return [0.1, 0.5, 0.9].flatMap((i) => [0.1, 0.5, 0.9].map((j) => document.elementFromPoint(x + width * i, y + width * j) === e)); });
    assert(over.every(Boolean));
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `the start page with covers, ${colorScheme}`);
    }
    // A clip only after a tap, one at a time, and it stops when the visitor goes on.
    assert.deepEqual(clips(calls), []);
    const [first, second] = [tunes(page).nth(0), tunes(page).nth(1)];
    await tap(hear(first));
    await stop(first).waitFor();
    await tap(hear(second));
    await stop(second).waitFor();
    assert.equal(await page.locator(".clip.on").count(), 1);
    const soon = Date.now() + 5000; // the button changes at the tap, the call for the clip can be noted a moment later
    while (clips(calls).length < 2 && Date.now() < soon) await sleep(50);
    assert.deepEqual(clips(calls), [await idOf(first), await idOf(second)]);
    await tap(second.locator("a").first());
    await dealt(page);
    assert.equal(await page.evaluate(() => document.querySelector("audio")?.paused ?? true), true);
    // Back asks for nothing again.
    await page.goBack();
    await covered(page);
    assert.equal(lookups(calls).filter((ids) => ids.length > 6).length, 1);
  });

  for (const [number, mode, what] of [["61b", "down", "Apple does not answer"], ["61c", "busy", "Apple answers 403"]]) {
    await test(number, `${what}: our own tiles stand on the start page, nothing is missing and nothing moves`, async (v) => {
      const { page, calls, base } = v;
      await page.goto(base);
      await ready(page);
      await page.locator("#lately").waitFor();
      const before = await places(page);
      const till = Date.now() + 5000;
      while (!lookups(calls).length && Date.now() < till) await sleep(50);
      await sleep(300);
      unmoved(before, await places(page));
      assert.equal(lookups(calls).length, 1);
      assert.equal(await page.locator(APPLE).count(), 0);
      assert.equal(await page.locator("[role=alert]").count(), 0);
      assert(await tunes(page).evaluateAll((all) => all.length > 12 && all.every((e) => e.querySelector(".art") && e.innerText.includes("Next songs"))));
      await fine(v, what);
    }, { mode });
  }

  await test("61d", "nothing moves when the covers come, and while a full song plays they are gone and Apple is not asked", async ({ page, calls, tap, base }) => {
    let come;
    const wait = new Promise((done) => { come = done; });
    await page.route("https://itunes.apple.com/lookup*", async (route) => { await wait; await route.fallback(); });
    await page.goto(base);
    await ready(page);
    await page.locator("#lately").waitFor();
    await page.evaluate(() => document.fonts.ready);
    const parts = "header *, main > *, .row > li, .head *, .houses *, .times *, .foot *";
    const before = await places(page, parts);
    come();
    await covered(page);
    unmoved(before, await places(page, parts));

    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    const asked = lookups(calls).length;
    await tap(page.locator(".top .brand"));
    await ready(page);
    await page.locator("#lately").waitFor();
    await sleep(1500);
    assert.deepEqual([await page.locator(APPLE).count(), lookups(calls).length], [0, asked]);
    await tap(dock(page).getByRole("button", { name: "Close" }));
    await covered(page);
  }, { sites: [FULL] });

  await test("61f", "the chart of a language waits too while a full song plays, and so does a link to a song that only Apple knows: it opens when the player is closed", async ({ page, calls, tap, base }) => {
    const id = 1_999_999_997;
    const charts = () => calls.flatMap(({ url }) => CHART.exec(url)?.[1] ?? []);
    const chart = feed([{ id, title: "Hosa Haadu Namma", credit: "Somebody", album: "", year: 2026, genre: "Kannada" }]);
    await page.route(CHART, (route) => { calls.push({ url: route.request().url(), known: true }); return route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: route.request().url().includes("100036") ? chart : feed([{ id: id - 1, title: "Another One", credit: "Somebody", album: "", year: 2026, genre: "Bollywood" }]) }); });
    await openSong({ page, base });
    await page.waitForLoadState("networkidle");
    await tap(full(board(page)));
    await agree(page, tap);
    const [asked, before] = [lookups(calls).length, charts()];
    assert.deepEqual(before, ["1263"], "the chart of the song on screen came before the player");
    const goTo = (address) => page.evaluate((address) => { history.pushState(null, "", address); dispatchEvent(new PopStateEvent("popstate")); }, address);
    const tamil = file.songs.find((song) => song[5] === "ta");
    await goTo(`/?song=${tamil[0]}`);
    await shows(page, tamil[1]);
    await dealt(page);
    await sleep(500);
    await goTo(`/?song=${id}&chart=kn`);
    await says(page, "We can only look for this song when the player is closed.");
    assert.deepEqual([lookups(calls).length, charts()], [asked, before], "Apple was asked while the dock was open");
    await tap(dock(page).getByRole("button", { name: "Close" }));
    await page.waitForFunction((id) => document.querySelector("h1#title")?.textContent && location.search.includes(id) && document.querySelectorAll(".card").length === 5, String(id));
    assert.deepEqual(charts(), [...before, "100036"]);
  }, { sites: [FULL] });

  await test("61e", "“Why use this” shows a real song, the first of its next songs, and the reason that stands on its card", async ({ page, tap, base }) => {
    await page.goto(base);
    await ready(page);
    const how = page.getByRole("region", { name: "Why use this beside your music app?" });
    const [[from, to], reason] = [await how.locator(".name").allInnerTexts(), await how.locator(".why").innerText()];
    await tap(how.getByRole("link").first());
    await shows(page, from);
    await dealt(page);
    const card = page.locator(".card.large");
    assert.deepEqual([await card.locator("h3").innerText(), await card.locator(".reason").innerText()], [to, reason]);
    // Somebody who begins at another page finds it too.
    await page.goto(`${base}/?language=Tamil`);
    await shows(page, "Tamil songs");
    await tap(page.locator(".top .brand"));
    await how.locator(".why").waitFor();
    assert.deepEqual([await how.locator(".example .name").allInnerTexts(), await how.locator(".why").innerText()], [[from, to], reason]);
  });

  await test(65, "a first visit: the page says what it is for, and three taps lead from a language to five next songs, where one line says how it goes on", async ({ page, tap, base }) => {
    await page.goto(base);
    await ready(page);
    for (const words of ["Stuck on the same playlist?", "Free. No login."]) assert.equal(await page.locator(".start").getByText(words).isVisible(), true, words);
    const why = page.getByRole("region", { name: "Why use this beside your music app?" });
    assert.equal(await why.getByRole("heading", { level: 3 }).count(), 4);
    assert.equal(await page.locator(".times").getByText("1950s").count(), 1, "from the 1950s on");
    // Apple's covers stand on this page, and may not promote another service
    assert.doesNotMatch(await page.locator("body").innerText(), /spotify|youtube|jiosaavn|amazon/i);
    await tap(page.locator(".languages a", { hasText: "Tamil" }));
    await shows(page, "Tamil songs");
    const song = page.locator(".lines a").first();
    const name = await song.locator(".name").innerText();
    await tap(song);
    await shows(page, name);
    assert.equal((await dealt(page)).length, 5);
    const tell = page.getByText("Tap one to go on from there.");
    assert.equal(await tell.isVisible(), true);
    const next = await page.locator(".card.large h3 a").innerText();
    await tap(page.locator(".card.large h3 a"));
    await shows(page, next);
    await dealt(page);
    assert.equal(await tell.count(), 0, "it is said once");
  });

  await test("65b", "who comes back sees first where they stopped and their last songs, the explanation is one line, and nothing moves when it comes", async ({ page, base }) => {
    const songs = [0, 1, 2].map((row) => ({ id: kit.songAt(row).id, title: kit.songAt(row).name, singer: kit.songAt(row).singer, at: Date.now() - 1000 }));
    await page.addInitScript((songs) => localStorage.setItem("song-next-door", JSON.stringify({ may: "yes", likes: songs, lately: songs, going: { visit: { at: Date.now(), songs, quiet: false } } })), songs);
    let come;
    await page.route("**/songs.json", async (route) => { await new Promise((done) => { come = done; }); await route.continue(); });
    await page.goto(base);
    await page.waitForFunction(() => document.querySelector(".quick"));
    const tops = () => page.evaluate(() => ["#languages", ".languages", "#examples", ".quick", ".short"].map((s) => document.querySelector(s).getBoundingClientRect().top + scrollY));
    for (let i = 0; !come && i < 500; i++) await kit.sleep(20);
    assert(come, "the page asks for the list of songs");
    await page.evaluate(() => document.fonts.ready);
    const was = await tops();
    come();
    await page.getByRole("region", { name: "Where you stopped" }).waitFor();
    assert.deepEqual(await tops(), was);
    for (const what of [".pitch", ".free", ".purpose"]) assert.equal(await page.locator(what).isVisible(), false, what);
    assert.equal(await page.locator(".short a").isVisible(), true);
    await page.getByRole("heading", { name: "Your last songs, and more" }).waitFor();
    assert.deepEqual(await page.locator(".quick .name").evaluateAll((all) => all.slice(0, 3).map((e) => e.textContent)), songs.map(({ title }) => title));
  });

  await test(62, "a shelf is a list with a heading: the keyboard brings every tile into sight, the arrows are for all who need them, and the page never scrolls sideways", async ({ page, size, base }) => {
    await page.goto(base);
    await ready(page);
    const shelf = page.getByRole("region", { name: "Singers" });
    await shelf.getByRole("list").waitFor();
    const tiles = shelf.getByRole("list").getByRole("link");
    const count = await tiles.count();
    assert(count > 8);
    await tiles.first().focus();
    // Shown for the keyboard, also where there is no mouse.
    const [back, on] = [shelf.getByRole("button", { name: "Back" }), shelf.getByRole("button", { name: "Further" })];
    assert(await on.isVisible());
    assert.deepEqual([await back.getAttribute("aria-disabled"), await on.getAttribute("aria-disabled")], ["true", null]);
    for (let i = 1; i < count; i++) {
      await page.keyboard.press("Tab");
      const { at, left, right } = await page.evaluate(() => { const e = document.activeElement; const { left, right } = e.getBoundingClientRect(); return { at: [...e.closest("ul").querySelectorAll("a")].indexOf(e), left, right }; });
      assert.equal(at, i);
      assert(left >= -1 && right <= size.width + 1, `tile ${i} is out of sight: ${left} to ${right}`);
    }
    await page.waitForFunction(() => document.querySelector("#singers").closest("section").querySelector(".arrows button:last-child").getAttribute("aria-disabled") === "true");
    await back.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => { const row = document.querySelector("#singers").closest("section").querySelector(".row"); return row.scrollLeft + row.clientWidth < row.scrollWidth - 4; });
    assert.equal(await page.evaluate(() => { scrollTo(500, scrollY); return scrollX; }), 0);
  }, { sites: BOTH });

  await test(63, "dark for everybody, and “Light” is a switch: for this visit, for the next ones after a yes, and never a moment in the wrong colours", async ({ page, tap, base }) => {
    const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const bar = () => page.locator('meta[name="theme-color"]').getAttribute("content");
    const light = page.getByRole("button", { name: "Light", exact: true });
    await page.goto(base);
    await ready(page);
    const [dark, darkBar] = [await paper(), await bar()];
    assert.equal(await light.getAttribute("aria-pressed"), "false");
    await tap(light);
    assert.equal(await light.getAttribute("aria-pressed"), "true");
    const day = await paper();
    assert.notEqual(day, dark);
    assert.notEqual(await bar(), darkBar);
    assert.equal(await page.evaluate(() => localStorage.length), 0, "kept before the yes");
    await tap(page.getByRole("button", { name: /^Yes/ }));
    assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).light, KEPT), true);

    // The next visit: the colours are there before anything is drawn, also when our script never comes.
    await page.route("**/assets/*.js", () => {});
    for (const address of ["/", kit.songPages.get(KESARIYA), "/about"]) {
      await page.goto(base + address, { waitUntil: "commit" });
      await page.locator(".nav").waitFor();
      assert.equal(await paper(), day, address);
      assert.equal(await page.evaluate(() => document.querySelector('script[src$="theme.js"]').compareDocumentPosition(document.body) & Node.DOCUMENT_POSITION_FOLLOWING), 4, "the switch must run before the page is drawn");
    }
    await page.unroute("**/assets/*.js");
    await page.goto(base);
    await ready(page);
    await tap(light);
    assert.equal(await paper(), dark);
    await page.reload();
    assert.equal(await paper(), dark);
  });

  await test("63b", "the menu leads everywhere, and never lies over YouTube's player or over a button in sight", async (v) => {
    const { page, tap, size, base } = v;
    const menu = page.getByRole("navigation", { name: "Song Next Door" });
    const to = (name) => menu.getByRole("link", { name, exact: true });
    await openSong({ page, base });
    await tap(to("Mixes"));
    await page.waitForURL(/my=mixes/);
    await title(page).waitFor();
    assert.equal(await to("Mixes").getAttribute("aria-current"), "page");
    await fine(v, "Mixes without a like");
    await tap(to("Your songs"));
    await shows(page, "Your songs");
    await tap(to("Search"));
    assert.equal(await search(page).evaluate((e) => e === document.activeElement), true);
    await tap(to("Home"));
    await ready(page);
    assert.equal(await to("Home").getAttribute("aria-current"), "page");

    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    for (const { width, height } of [size, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 768, height: 1024 }]) {
      await page.setViewportSize({ width, height });
      await sleep(100);
      await inSight(page, `${width} by ${height} with the menu`);
      const apart = await page.evaluate(() => { const [a, b] = [".nav ul", ".dock"].map((s) => document.querySelector(s).getBoundingClientRect()); return a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top; });
      assert(apart, `the menu lies over the dock at ${width} by ${height}`);
      assert(await to("Your songs").isVisible());
    }
    await page.setViewportSize(size);
    await tap(to("Your songs"));
    await shows(page, "Your songs");
  }, { sites: [FULL] });

  await test("63c", "a tapped tile grows into the stage, and whoever taps again at once loses no tap", async ({ page, base }) => {
    await page.goto(base);
    await ready(page);
    await page.evaluate(() => {
      window.grown = 0;
      const start = document.startViewTransition?.bind(document);
      if (start) document.startViewTransition = (change) => { window.grown++; return start(change); };
    });
    const [first, second] = [await page.locator(".quick .name").nth(0).innerText(), page.locator(".card.large h3 a")];
    await page.locator(".quick a").first().click();
    await shows(page, first);
    const next = await second.innerText();
    await second.click();
    await shows(page, next);
    assert.equal(await page.evaluate(() => window.grown), 2);
    // Two taps, the second one in the middle of the movement of the first
    await page.goBack();
    await shows(page, first);
    const there = page.locator(".nav .yours"); // in the same place on every page
    const { x, y, width, height } = await there.boundingBox();
    await page.evaluate(() => {
      const start = document.startViewTransition?.bind(document);
      if (start) document.startViewTransition = (change) => { const moving = start(change); void moving.ready.then(() => { window.moves = true; }); return moving; };
    });
    await page.locator(".card.large h3 a").evaluate((a) => a.click());
    await page.waitForFunction(() => window.moves || !document.startViewTransition);
    await page.mouse.click(x + width / 2, y + height / 2);
    await shows(page, "Your songs");
    await page.goBack();
    await page.goBack();
    await shows(page, first);
    // Not for people who want no movement.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".card.large h3 a").click();
    await page.waitForFunction((was) => document.querySelector("h1").textContent !== was, first);
    assert.equal(await page.evaluate(() => window.grown), 3);
  });
};
