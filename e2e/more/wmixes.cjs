// Browser tests 40 and 40 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, shows, says, here, dealt, cards, BOTH, SIZES } = kit;
  const HOUR = 3_600_000;
  const NOON = new Date(2026, 11, 24, 12).getTime();
  /** Fills the record on this device: these rows were liked, one a day up to yesterday. */
  const likes = (rows) => rows.map((row, i) => { const { id, name, singer } = kit.songAt(row); return { id, title: name, singer, at: NOON - (i + 1) * 24 * HOUR }; });
  const keeps = (page, rows) => page.addInitScript((record) => { localStorage["song-next-door"] ??= record; }, JSON.stringify({ may: "yes", likes: likes(rows), lately: [], lists: [] }));
  /** Five Hindi songs and five Tamil ones, all well known and from the same ten years */
  const ten = () => ["hi", "ta"].flatMap((code) => kit.file.songs.flatMap(([, , , , year, language], row) => (language === code && year >= 2010 && year < 2020 ? [row] : [])).slice(0, 5));
  const lines = (page) => page.locator(".mix .lines a");
  const names = async (page) => { await lines(page).first().waitFor(); return page.locator(".mix .lines .name").allInnerTexts(); };
  /** The mixes of today: their titles and songs */
  async function today(page, base) {
    await page.goto(`${base}/?my=mix-1`);
    const all = [{ title: await page.locator("h1").innerText(), songs: await names(page) }];
    const others = await page.locator(".mixes .houses a").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    for (const address of others) {
      await page.goto(base + address);
      all.push({ title: await page.locator("h1").innerText(), songs: await names(page) });
    }
    return all;
  }

  await test(40, "ten likes give mixes that differ, stay the same after a reload, and are others on the next day; nothing is sent", async (v) => {
    const { page, base } = v;
    const sent = [];
    page.on("request", (r) => { if (r.url().startsWith(base)) sent.push({ url: r.url().slice(base.length), how: r.method(), body: r.postData() }); });
    await page.clock.setFixedTime(NOON);
    await keeps(page, ten());
    const mixes = await today(page, base);
    assert(mixes.length >= 3, `only ${mixes.length} mixes`);
    assert.equal(new Set(mixes.map(({ title }) => title)).size, mixes.length);
    assert.equal(mixes.at(-1).title, "Something new");
    for (const { title, songs } of mixes) assert.equal(songs.length, 30, title);
    assert.deepEqual(await today(page, base), mixes, "not the same after a reload");
    await page.clock.setFixedTime(NOON + 24 * HOUR);
    const tomorrow = await today(page, base);
    for (const { title, songs } of tomorrow) assert.notDeepEqual(songs, mixes.find((mix) => mix.title === title)?.songs, `${title} is the same on the next day`);

    // Our server only hands out files. No address names a liked song, and nothing is written.
    assert.deepEqual(sent.filter(({ how, body }) => how !== "GET" || body), []);
    const ids = ten().map((row) => String(kit.songAt(row).id));
    assert.deepEqual(sent.filter(({ url }) => ids.some((id) => url.includes(id)) || !/^\/(\?my=mix-\d$|assets\/|fonts\/|data\/|api\/new$|(asked|theme)\.js$|[\w-]+\.(svg|png|ico|webmanifest)$)/.test(url)).map(({ url }) => url), []);
    assert.equal(await page.evaluate(() => Object.keys(localStorage).join()), "song-next-door");
  }, { sites: BOTH, sizes: [SIZES[0]] });

  await test("40b", "a mix says where it comes from and why each song is in it, loads at most ten files, and can be kept as a list", async (v) => {
    const { page, base, tap } = v;
    const files = [];
    page.on("request", (r) => { if (r.url().includes("/next/")) files.push(r.url()); });
    await page.clock.setFixedTime(NOON);
    await keeps(page, ten());
    let slow = true;
    await page.route("**/next/*.json", (route) => (slow ? route.abort() : route.continue()));
    await page.goto(`${base}/?my=mix-1`);
    await says(page, "Could not load the songs. Check your connection.");
    slow = false;
    files.length = 0;
    await tap(page.getByRole("button", { name: "Try again" }));
    const songs = await names(page);
    assert(files.length > 0 && files.length <= 10, `${files.length} files`);
    const title = await page.locator("h1").innerText();
    assert.equal(await page.title(), `${title} | Song Next Door`);
    assert.match(await page.locator(".mix .board p").innerText(), /^From songs that you liked: .+, .+ and /);
    const reasons = await page.locator(".mix .lines .why").allInnerTexts();
    assert.equal(reasons.length, 30);
    for (const reason of reasons) assert(reason === "You liked this" || kit.REASON.test(reason), reason);
    assert(reasons.includes("You liked this"));
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `a mix, ${colorScheme}`);
    }

    // On a site with full songs it can be played, and only there.
    const play = page.getByRole("button", { name: "Play all" });
    if (base === kit.FULL.base) await play.waitFor();
    else assert.equal(await play.count(), 0);

    await tap(page.getByRole("button", { name: "Keep as a list" }));
    const open = page.getByRole("link", { name: "Open your list" });
    await open.waitFor();
    const [list] = await page.evaluate(() => JSON.parse(localStorage["song-next-door"]).lists);
    assert.equal(list.name, `${title}, 24 December`);
    assert.deepEqual(list.songs.map((song) => song.title), songs);
    assert.equal(await open.getAttribute("href"), `/?my=list-${list.id}`);

    // To a song and back to the same height, and from house to house.
    const last = lines(page).last();
    await last.scrollIntoViewIfNeeded();
    const [height, name] = [await page.evaluate(() => scrollY), await last.locator(".name").innerText()];
    await tap(last);
    await shows(page, name);
    await page.goBack();
    await shows(page, title);
    assert.equal(await page.evaluate(() => scrollY), height);
    await tap(page.getByRole("link", { name: /^Something new/ }));
    await shows(page, "Something new");
    assert.equal(await here(page), "/?my=mix-3");
    await says(page, "Mixing songs…").catch(() => { /* it was quick */ });
    assert.equal((await names(page)).some((song) => songs.includes(song) && ten().every((row) => kit.songAt(row).name !== song)), false, "a song in two mixes");
  }, { sites: BOTH });

  await test("40c", "a skipped song stays out of the mixes of this visit", async ({ page, base }) => {
    await page.clock.setFixedTime(NOON);
    await keeps(page, ten());
    await page.goto(`${base}/?my=mix-1`);
    const before = await names(page);
    for (const row of ten()) {
      await page.goto(base + kit.songPages.get(kit.songAt(row).id));
      await dealt(page);
      const at = (await cards(page).locator("h3").allInnerTexts()).findIndex((name) => before.includes(name) && !ten().some((liked) => kit.songAt(liked).name === name));
      if (at < 0) continue;
      const card = cards(page).nth(at);
      const skipped = await card.locator("h3").innerText();
      await card.getByRole("button", { name: "Skip" }).dispatchEvent("click");
      // Within the same visit: loading the page anew would forget the skip.
      await page.evaluate(() => { history.pushState(null, "", "/?my=mix-1"); dispatchEvent(new PopStateEvent("popstate")); });
      const after = await names(page);
      assert.equal(after.includes(skipped), false, `${skipped} was skipped`);
      assert(after.filter((name) => before.includes(name)).length >= before.length - 3, "the rest of the mix should stay");
      return;
    }
    assert.fail("no card shows a song of the mix");
  }, { sizes: [SIZES[0]] });

  await test("40e", "a mix plays in the dock from its first song that has a video, and the line of that song says so", async ({ page, base, tap }) => {
    await page.clock.setFixedTime(NOON);
    await keeps(page, ten());
    await page.goto(`${base}/?my=mix-1`);
    const songs = await names(page);
    await tap(page.getByRole("button", { name: "Play all" }));
    await kit.agree(page, tap);
    await page.waitForFunction(() => window.played?.length);
    await page.locator(".mix .lines .now").waitFor();
    const first = await page.locator(".mix .lines li").filter({ has: page.locator(".now") }).locator(".name").innerText();
    assert(songs.slice(0, 5).includes(first), `${first} plays, but the mix begins with ${songs.slice(0, 5)}`);
  }, { sites: [kit.FULL], sizes: [SIZES[0]] });

  await test("40d", "with fewer than five likes the page says how many are missing, and an unknown mix leads to those of today", async (v) => {
    const { page, base, tap } = v;
    await page.clock.setFixedTime(NOON);
    await page.goto(`${base}/?my=mix-1`);
    await shows(page, "Mixes for you");
    await says(page, "They are made from songs that you like. Like five songs, and they are here.");
    await fine(v, "no mixes yet");
    await tap(page.getByRole("link", { name: "Find songs" }));
    await kit.ready(page);
    await page.evaluate((record) => { localStorage["song-next-door"] = record; }, JSON.stringify({ may: "yes", likes: likes(ten().slice(0, 4)) }));
    await page.goto(`${base}/?my=mix-2`);
    await says(page, "They are made from songs that you like. 1 more like, and they are here.");
    await page.evaluate((record) => { localStorage["song-next-door"] = record; }, JSON.stringify({ may: "yes", likes: likes(ten()) }));
    await page.goto(`${base}/?my=mix-9`);
    await shows(page, "No such mix today");
    await fine(v, "an unknown mix");
    assert.equal(await page.locator(".mixes .houses a").count(), 3);
    await tap(page.locator(".mixes .houses a").first());
    assert.equal((await names(page)).length, 30);
  }, { sizes: [{ width: 320, height: 568 }, SIZES[1]] });
};
