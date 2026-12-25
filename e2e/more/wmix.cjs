// Browser tests 80 to 84: "Mix songs" and "From song to song". kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, shows, says, songAt, hasVideo, SIZES, FULL, BOTH } = kit;
  const NARROW = { width: 320, height: 568 };
  const names = (page) => page.locator(".mixed .name").allInnerTexts();
  const reasons = (page) => page.locator(".why").allInnerTexts();
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const field = (page, label) => page.getByRole("searchbox", { name: label, exact: true });
  const focused = (page, id) => page.waitForFunction((at) => document.activeElement?.id === at, id);
  const link = (what, ...rows) => `/?my=${what}#${rows.map((row) => songAt(row).id).join("-")}`;
  /** Two songs with a way between them, and the reasons that may stand on it */
  const [A, B, C] = [12, 700, 1500];
  const TRUE = /^(Often played with |Same (film|album): |Also by |Fans of .+ also play |Popular in )/;
  const once = (page) => page.addInitScript(() => { localStorage["song-next-door"] ??= JSON.stringify({ may: "yes", likes: [], lately: [], lists: [] }); });

  await test(80, "a mix is chosen with the keyboard alone, each song has its reason, songs go and come, and our server hears of none", async (v) => {
    const { page, base } = v;
    const [a, b, c] = [A, B, C].map(songAt);
    const asked = [];
    page.on("request", (r) => { if (r.url().startsWith(base)) asked.push(`${r.url()} ${r.postData() ?? ""} ${r.headers().referer ?? ""}`); });
    await page.goto(`${base}/?my=mixes`);
    await page.getByRole("link", { name: "Mix songs" }).focus();
    await page.keyboard.press("Enter");
    await shows(page, "Mix songs");
    await says(page, "Choose two to five songs. You get 30 that go with them.");
    await says(page, "Or take one of these:");
    assert.equal(await page.locator(".pick .line").count(), 5);
    await fine(v, "nothing chosen");
    const choose = async (label, song) => {
      await field(page, label).focus();
      await page.keyboard.type(`${song.name} ${song.singer}`.slice(0, 60));
      await page.getByRole("list", { name: "Songs", exact: true }).waitFor();
      await page.keyboard.press("Enter");
      await page.locator(".mine .name", { hasText: song.name }).first().waitFor();
      await focused(page, "one-more");
    };
    await choose("First song", a);
    assert.equal(await page.locator(".mixed").count(), 0);
    await choose("One more song", b);
    await page.locator(".mixed li").nth(29).waitFor();
    const two = await names(page);
    assert.equal(two.length, 30);
    const why = await reasons(page);
    assert.equal(why.length, 30);
    assert.deepEqual(why.filter((text) => !TRUE.test(text)), []);
    await choose("Add another song", c);
    await page.waitForFunction((before) => { const now = [...document.querySelectorAll(".mixed .name")].map((e) => e.textContent); return now.length === 30 && now.join() !== before; }, two.join());
    assert.equal(new URL(page.url()).hash, `#${[a, b, c].map(({ id }) => id).join("-")}`);
    await button(page, `Take out ${c.name}`).focus();
    await page.keyboard.press("Enter");
    await focused(page, "one-more");
    await page.waitForFunction((before) => [...document.querySelectorAll(".mixed .name")].map((e) => e.innerText).join() === before, two.join());
    assert.deepEqual(asked.filter((text) => [a, b, c].some(({ id }) => text.includes(String(id)))), [], "our server heard of a song");
    // Back leads to the page before, not through the choices
    await page.goBack();
    await shows(page, "Mixes");
    await page.goForward();
    await page.locator(".mixed li").nth(29).waitFor();
    assert.deepEqual(await names(page), two);
  }, { sizes: [NARROW, SIZES[1]] });

  await test(81, "the link of a mix opens on another device, can be kept as a list, and says what is wrong with it", async (v) => {
    const { page, base, tap } = v;
    await once(page);
    await page.goto(base + link("blend", A, B, C));
    await page.locator(".mixed li").nth(29).waitFor();
    const mix = await names(page);
    for (const colorScheme of ["light", "dark"]) { await page.emulateMedia({ colorScheme }); await fine(v, `a mix, ${colorScheme}`); }
    await tap(button(page, "Keep as a list"));
    await focused(page, "kept");
    await tap(page.locator("#kept"));
    await page.locator(".own").waitFor();
    assert.deepEqual(await page.locator(".own .lines .name").allInnerTexts(), mix);
    // Back finds it at once
    await page.goBack();
    await page.locator(".mixed li").nth(29).waitFor();

    await page.goto(`${base}/?my=mixes`);
    await page.goto(`${base}/?my=blend#${songAt(A).id}-9000000001`);
    await says(page, "One song of this link is not on this site now.");
    await field(page, "One more song").fill("xqzt");
    await page.getByText("We don't have this song yet").first().waitFor();
    await page.goto(`${base}/?my=mixes`);
    await page.goto(`${base}/?my=blend%23${songAt(A).id}-${songAt(B).id}`);
    await page.locator(".mixed li").nth(29).waitFor();
    // Five are all there is room for
    await page.goto(`${base}/?my=mixes`);
    await page.goto(base + link("blend", 3, 40, 300, 900, 1900));
    await says(page, "That is all there is room for. Take one out to add another.");
    await tap(page.locator(".mine li button").first());
    await focused(page, "one-more");
    await field(page, "Add another song").waitFor();
  }, { sizes: [NARROW, SIZES[1]] });

  await test(82, "from song to song: chosen with the keyboard, 3 to 7 steps from the first to the last, each with its reason", async (v) => {
    const { page, base } = v;
    const [a, b] = [A, B].map(songAt);
    await page.goto(`${base}/?my=way`);
    await shows(page, "From song to song");
    for (const [label, song] of [["First song", a], ["Last song", b]]) {
      await field(page, label).focus();
      await page.keyboard.type(`${song.name} ${song.singer}`.slice(0, 60));
      await page.getByRole("list", { name: "Songs", exact: true }).waitFor();
      await page.keyboard.press("Enter");
      await focused(page, label === "First song" ? "last-song" : "change-last");
    }
    await page.locator(".steps-on li").nth(3).waitFor();
    const way = await page.locator(".steps-on .name").allInnerTexts();
    assert(way.length >= 4 && way.length <= 8, `${way.length} songs`);
    assert.equal(way[0], a.name);
    assert.equal(way.at(-1), b.name);
    const why = await page.locator(".steps-on .why").allInnerTexts();
    assert.equal(why[0], "Here it begins");
    why.slice(1).forEach((text, i) => assert(text === `Often played with ${way[i]}` || /^(Same|Also by)/.test(text), `${text} after ${way[i]}`));
    await says(page, `${way.length - 1} steps from one to the other`);
    for (const colorScheme of ["light", "dark"]) { await page.emulateMedia({ colorScheme }); await fine(v, `a way, ${colorScheme}`); }
    await button(page, `Change ${b.name}`).focus();
    await page.keyboard.press("Enter");
    await focused(page, "last-song");
    assert.equal(await page.locator(".steps-on").count(), 0);
    // No way: the mix of both instead
    const twice = kit.file.songs.findIndex(([, title], i) => i > 0 && kit.file.songs.slice(0, i).some(([, other]) => other === title));
    const first = kit.file.songs.findIndex(([, title]) => title === kit.file.songs[twice][1]);
    await page.goto(`${base}/?my=mixes`);
    await page.goto(base + link("way", first, twice));
    await page.getByRole("link", { name: "Mix both songs" }).click();
    await page.locator(".mixed li").nth(29).waitFor();
  }, { sizes: [NARROW, SIZES[1]] });

  await test(83, "both begin in the panel of a song, work without Apple and our server, and a lost connection has a way on", async (v) => {
    const { page, base, tap } = v;
    await page.route("**/api/**", (route) => route.abort());
    for (const [entry, title, label] of [["Mix with another song", "Mix songs", "One more song"], ["Go from this song to another", "From song to song", "Last song"]]) {
      await page.goto(base + kit.songPages.get(songAt(A).id));
      await page.locator('[data-songs="open"]').waitFor();
      await tap(page.locator(".song .choices").getByRole("button", { name: /^More/ }).first());
      const { id } = songAt(A);
      await page.locator("dialog .on-to").waitFor(); // the file with the panel may still be on its way
      assert.deepEqual(await page.locator("dialog .on-to a").evaluateAll((all) => all.map((e) => [e.textContent, e.getAttribute("href"), e.target])), [["Mix with another song", `/?my=blend#${id}`, ""], ["Go from this song to another", `/?my=way#${id}`, ""]]);
      await tap(page.getByRole("link", { name: entry }));
      await shows(page, title);
      assert.equal(await page.locator("dialog").count(), 0);
      await page.locator(".mine .name", { hasText: songAt(A).name }).first().waitFor();
      await field(page, label).waitFor();
    }
    let off = true;
    await page.route("**/next/*.json", (route) => (off ? route.abort() : route.continue()));
    for (const [what, done] of [["blend", ".mixed li"], ["way", ".steps-on li"]]) {
      off = true;
      await page.goto(`${base}/?my=mixes`);
      await page.goto(base + link(what, B, C));
      await says(page, "Could not load the songs. Check your connection.");
      off = false;
      await tap(button(page, "Try again"));
      await page.locator(done).nth(3).waitFor();
    }
  }, { sizes: [SIZES[0], SIZES[1]], mode: "down" });

  await test(84, "with letters twice as large nothing of either page is lost, and where there are full songs all of them play in order", async (v) => {
    const { page, base, size, tap } = v;
    for (const address of [link("blend", A, B), link("way", A, B)]) {
      await page.goto(`${base}/?my=mixes`);
      await page.goto(base + address);
      await page.locator(".lines .why").nth(3).waitFor();
      await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
      await fine(v, `${address} with large letters`);
      const cut = await page.evaluate(() => [...document.querySelectorAll(".list :is(.name, .why, button, .button, h1, h2)")].filter((e) => e.checkVisibility() && (e.getBoundingClientRect().right > innerWidth + 1 || (e.matches("button, .button") && e.scrollWidth > e.clientWidth + 1))).map((e) => e.textContent));
      assert.deepEqual(cut, [], "cut off");
    }
    const all = button(page, "Play all");
    if (base !== FULL.base) return assert.equal(await all.count(), 0);
    await page.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await tap(all);
    await kit.agree(page, tap);
    await kit.plays(page, [A, B].map(songAt).find(({ row }) => hasVideo(row)));
  }, { sizes: [SIZES[0]], sites: BOTH });
};
