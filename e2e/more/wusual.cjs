// Browser tests 59 to 59e: one usual music app, which "Full song" opens with one tap. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, board, cards, cardOf, dealt, covered, hear, stop, panel, links, searches, songsHere, places, unmoved, more, dock, full, playable, agree, build, otherBuild, says, songPages, APPLE, BOTH, FULL, SIZES, TUM_HI_HO } = kit;
  const KEY = "song-next-door";
  const SERVICE = /youtube|spotify|amazon|saavn|apple music/i;
  const app = (part) => part.getByRole("link", { name: "Open in app (opens in a new tab)", exact: true });
  const which = (page) => page.getByRole("combobox", { name: "Which app do you use?" });
  const record = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const close = (page, tap) => tap(panel(page).getByRole("button", { name: "Close" }));
  const addressOf = (song, name) => searches(song).find(([other]) => other === name)[1];
  /**
   * The other apps are other websites, and a test never opens those. (A new tab may ask for its page before Playwright can answer in the
   * place of that website.) So each link leads to a page of ours at the last moment, with its real address behind the #.
   */
  const elsewhere = (page) => page.addInitScript(() => {
    for (const kind of ["click", "auxclick"]) addEventListener(kind, (e) => {
      const link = e.target.closest?.("a[target=_blank]");
      if (!link) return;
      const { href } = link;
      link.href = `/terms#${encodeURIComponent(href)}`;
      setTimeout(() => { link.href = href; });
    });
  });
  /** Does this, which must open one new tab. Returns the address of its link. */
  const opens = async (page, act) => {
    const [tab] = await Promise.all([page.context().waitForEvent("page"), act()]);
    await tab.waitForURL("**/terms#*");
    const address = decodeURIComponent(new URL(tab.url()).hash.slice(1));
    await tab.close();
    assert.equal(page.context().pages().length, 1, "more than one new tab");
    return address;
  };
  const visit = async (page, address) => {
    await elsewhere(page);
    await page.goto(address);
    await dealt(page);
  };
  /** Another visit has left this record */
  const seed = (page, usual) => page.addInitScript(([key, text]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, text); }, [KEY, JSON.stringify({ agreed: 0, keep: false, small: false, may: "yes", keys: true, likes: [], lately: [], lists: [], usual })]);
  /** What stands or is read aloud beside Apple's covers */
  const words = (page) => page.locator(".board, .card").evaluateAll((all) => all.flatMap((part) => [part.textContent, ...[...part.querySelectorAll("*")].flatMap((e) => ["aria-label", "title", "alt"].map((name) => (e.closest(".badge") ? "" : e.getAttribute(name) ?? "")))]).join(" "));

  await test("59", "a usual app is chosen once, then Full song opens it with one tap on the song and on every card, and no service is named there", async ({ page, tap, base, size }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); });
    await visit(page, base + songPages.get(TUM_HI_HO));
    await covered(page);
    const songs = await songsHere(page);
    const before = await places(page);
    assert.equal(await app(page).count(), 0);
    await tap(full(board(page)));
    await panel(page).waitFor();
    assert.equal(await panel(page).locator(APPLE).count(), 0);
    assert.deepEqual(await which(page).locator("option").allTextContents(), ["Ask me each time", ...searches(songs[0]).map(([name]) => name)]);
    await which(page).selectOption("Spotify");
    assert.equal(await page.locator(".keep").count(), 0, "a question came");
    await close(page, tap);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Open in app (opens in a new tab)");

    // The same words in the same places, and nothing moves.
    unmoved(before, (await places(page)).filter(({ what }) => !/^SPAN " \(opens in a/.test(what)));
    const found = await page.locator(".board a.full, .card a.full").evaluateAll((all) => all.map(({ href, target, rel }) => [href, target, rel]));
    assert.deepEqual(found, songs.map((song) => [addressOf(song, "Spotify"), "_blank", "noopener"]));
    assert.equal(await app(board(page)).evaluate((e) => getComputedStyle(e).textDecorationLine), "none");
    assert.doesNotMatch(await words(page), SERVICE);

    await tap(hear(cards(page).nth(1)));
    await stop(cards(page).nth(1)).waitFor();
    assert.equal(await opens(page, () => tap(app(cards(page).nth(2)))), addressOf(songs[3], "Spotify"));
    assert.equal(await stop(page).count(), 0, "the clip goes on");
    assert.equal(await panel(page).count(), 0);
    assert.equal(await opens(page, () => tap(app(board(page)))), addressOf(songs[0], "Spotify"));
    assert.deepEqual(sent.filter(({ kind }) => kind === "open").map(({ to, card }) => [to, card]), [[songs[3].id, 3]]);

    // ⋯ has all apps, and the choice can be changed and taken back there.
    await tap(more(cards(page).nth(0)));
    assert.deepEqual(await links(page), searches(songs[1]));
    assert.equal(await which(page).inputValue(), "Spotify");
    await which(page).selectOption("JioSaavn");
    await close(page, tap);
    assert.equal(await app(cards(page).nth(0)).getAttribute("href"), addressOf(songs[1], "JioSaavn"));
    await tap(more(board(page)));
    await which(page).selectOption("");
    await close(page, tap);
    assert.equal(await app(page).count(), 0);
    await tap(full(cards(page).nth(3)));
    assert.deepEqual(await links(page), searches(songs[4]));
    if (size.width > 600) assert.equal(await which(page).inputValue(), "");
  });

  await test("59b", "the choice is kept only after a yes, shows under Your songs, works before the songs are loaded, comes with the copy, and goes with Delete everything", async (v) => {
    const { page, tap, base } = v;
    await visit(page, base + songPages.get(TUM_HI_HO));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const LASTS = /Your choice lasts until you close this page\./;
    await tap(full(board(page)));
    await which(page).selectOption("Spotify");
    assert.match(await panel(page).innerText(), LASTS);
    await close(page, tap);
    assert.equal(await record(page), null);
    await page.reload();
    await dealt(page);
    assert.equal(await app(page).count(), 0);

    await tap(more(board(page)));
    await which(page).selectOption("Spotify");
    await close(page, tap);
    await tap(button("Like").first());
    await tap(button("Yes, keep it"));
    assert.equal((await record(page)).usual, "Spotify");
    // Slow songs: the page of the build is there, and one tap is enough already.
    let go;
    await page.route("**/songs.json", async (route) => { await new Promise((done) => { go = done; }); await route.continue(); });
    await page.reload();
    await app(board(page)).waitFor();
    assert.equal(await page.locator('[data-songs="open"]').count(), 0);
    assert.match(await opens(page, () => tap(app(board(page)))), /^https:\/\/open\.spotify\.com\/search\/Tum%20Hi%20Ho%20/);
    go();
    await dealt(page);
    await page.unroute("**/songs.json");

    await page.goto(`${base}/?my=songs`);
    const chosen = page.getByRole("region", { name: "Your music app" });
    await chosen.waitFor();
    assert.match(await chosen.innerText(), /Full songs open in Spotify\./);
    await fine(v, "Your songs");
    assert.equal(await page.locator(APPLE).count(), 0);
    assert.doesNotMatch(await page.locator("main").innerText(), LASTS);
    const [copy] = await Promise.all([page.waitForEvent("download"), tap(button("Save a copy"))]);
    const file = await copy.path();
    await tap(button("Delete everything on this device"));
    await tap(button("Delete everything"));
    await says(page, "Everything is deleted from this device.");
    assert.equal(await chosen.count(), 0);
    assert.equal(await record(page), null);
    await page.locator("input[type=file]").setInputFiles(file);
    await says(page, "Your copy is back: 1 song and your music app.");
    assert.match(await chosen.innerText(), /Full songs open in Spotify\..*Your choice lasts until you close this page\./s);
    await tap(chosen.getByRole("button", { name: "Ask me each time" }));
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "We ask you each time again.");
    assert.equal(await chosen.getByRole("button").count(), 0);
  });

  await test("59c", "the choice and the link work with the keyboard, with a middle click, with large letters, and without faults for a screen reader, in light and in dark", async (v) => {
    const { page, tap, base, size } = v;
    await visit(page, base + songPages.get(TUM_HI_HO));
    const [first, second] = await songsHere(page);
    await full(cards(page).nth(0)).focus();
    await page.keyboard.press("Enter");
    for (let i = 0; i < 20 && !(await which(page).evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
    await page.keyboard.type("Sp");
    assert.equal(await which(page).inputValue(), "Spotify");
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => document.activeElement.matches(".card.large a.full")); // in the place of the button that opened the panel
    assert.equal(await opens(page, () => page.keyboard.press("Enter")), addressOf(second, "Spotify"));
    assert.equal(await opens(page, () => app(board(page)).click({ button: "middle" })), addressOf(first, "Spotify"));

    const session = await page.context().newCDPSession(page);
    for (const percent of [100, 200]) for (const colorScheme of ["light", "dark"]) {
      await session.send("Page.setFontSizes", { fontSizes: { standard: 0.16 * percent } });
      await page.emulateMedia({ colorScheme });
      const what = `${colorScheme}, letters ${percent}%`;
      await fine(v, `song, ${what}`);
      await tap(more(board(page)));
      await fine(v, `panel, ${what}`);
      const { left, right, height, room } = await which(page).evaluate((e) => ({ ...e.getBoundingClientRect().toJSON(), room: innerWidth }));
      assert(left >= 0 && right <= room && room <= size.width && height >= 44, `the choice: ${what}`);
      await close(page, tap);
    }
  });

  await test("59d", "on a site with full songs a song plays here until an app is chosen. Then the app comes first, and the panel says so", async ({ page, tap, base, tubes }) => {
    await visit(page, `${base}/?song=${TUM_HI_HO}`);
    await board(page).locator("button:not([aria-haspopup])", { hasText: "Full song" }).waitFor();
    // The words say what a tap does
    const says = await cards(page).evaluateAll((all) => all.map((c) => [Number(c.querySelector("h3").id.replace("song-", "")), c.querySelector(".full").textContent]));
    for (const [row, words] of says) assert.equal(words, kit.hasVideo(row) ? "Full song" : "Open in app");
    const [row] = await playable(page);
    await tap(more(board(page)));
    assert.equal(await which(page).locator("option").first().textContent(), "Play here, or ask me");
    assert.match(await panel(page).innerText(), /full songs open there with one tap, instead of playing here\./);
    await which(page).selectOption("Spotify");
    await close(page, tap);
    assert.match(await opens(page, () => tap(app(cardOf(page, row)))), /^https:\/\/open\.spotify\.com\/search\//);
    await sleep(300);
    assert.deepEqual([await dock(page).count(), tubes.length], [0, 0]);
    assert.doesNotMatch(await words(page), SERVICE);
    await tap(more(board(page)));
    await which(page).selectOption("");
    await close(page, tap);
    await tap(full(board(page)));
    await agree(page, tap);
    // The dock's own panel has the choice too, and it does not end the song.
    await tap(dock(page).getByRole("button", { name: "More", exact: true }));
    await which(page).selectOption("Spotify");
    await close(page, tap);
    await app(board(page)).waitFor();
    assert.equal(await dock(page).locator("iframe").count(), 1);
  }, { sites: [FULL] });

  await test("59e", "Apple Music can be the usual app only on a site without clips. Elsewhere such a choice leads to the panel", async ({ page, tap, base }) => {
    await seed(page, "Apple Music");
    await visit(page, base + songPages.get(TUM_HI_HO));
    assert.equal(await app(page).count(), 0);
    await tap(more(board(page)));
    assert.equal(await which(page).inputValue(), "");
    assert.doesNotMatch(await panel(page).innerText(), /apple/i);
    await otherBuild(page, build("without-clips-one-app", ["without-clips", { VITE_FULL: "off" }]));
    await page.goto(base + songPages.get(TUM_HI_HO));
    await dealt(page);
    assert.match(await opens(page, () => tap(app(board(page)))), /^https:\/\/music\.apple\.com\/in\/search\?term=Tum%20Hi%20Ho%20/);
    await tap(more(board(page)));
    assert.equal(await which(page).inputValue(), "Apple Music");
  }, { sizes: [SIZES[0]] });
};
