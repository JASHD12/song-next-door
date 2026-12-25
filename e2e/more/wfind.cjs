// Browser tests 85 to 89: the song finder and "Ten for today". kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, shows, says, here, ready, search, file, songAt, SMALL_PHONE, BOTH, PLAIN } = kit;
  const DAY = 24 * 3_600_000;
  const NOON = new Date(2026, 11, 24, 12).getTime();
  const NARROW = { width: 320, height: 640 };
  const FINDER = "/?my=finder";
  const TODAY = "/?my=today";
  const fit = (page) => page.locator("#fit");
  const lines = (page) => page.locator(".finder .lines a");
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const counts = (page, text) => page.waitForFunction((t) => document.querySelector("#fit")?.textContent === t, text).catch(async (e) => {
    throw new Error(`expected "${text}", got "${await fit(page).textContent()}"`, { cause: e });
  });
  const songs = (n) => `${n.toLocaleString("en-IN")} ${n === 1 ? "song" : "songs"}, best known first`;
  /** Counted here from the file itself, not by the code of the page */
  const inFile = (ok) => file.songs.filter(([, , , singers, year, language]) => ok({ singers: singers.map((at) => file.singers[at]), year, language })).length;
  const focused = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.textContent);
  /** Letters twice as large: the visitor's own setting in the browser */
  const large = async (page) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
    await page.waitForFunction(() => parseFloat(getComputedStyle(document.documentElement).fontSize) === 32);
  };
  /** What can be tapped or read but is not whole in the width of the window, and words cut off in their button or field */
  const faults = (page) => page.evaluate((wide) => {
    const out = [];
    if (document.documentElement.scrollWidth > wide) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of document.querySelectorAll("main :is(a, button, input, select, p, h1, h2, label, .name)")) {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest(".unseen")) continue;
      const { left, right, height } = e.getBoundingClientRect();
      const what = `${e.tagName} "${(e.ariaLabel || e.textContent).trim().slice(0, 30)}"`;
      if (left < -1 || right > wide + 1) out.push(`${what} from ${Math.round(left)} to ${Math.round(right)}`);
      if (getComputedStyle(e).display !== "inline" && (e.scrollWidth > e.clientWidth + 1 || (e.matches("button, a") && e.scrollHeight > e.clientHeight + 1))) out.push(`${what} is cut off`);
      if (e.matches("button, input, select") && height < 44) out.push(`${what} is ${height} high`);
    }
    return out.slice(0, 6);
  }, page.viewportSize().width);

  const likesOf = (rows) => rows.map((row, i) => { const { id, name, singer } = songAt(row); return { id, title: name, singer, at: NOON - (i + 1) * DAY }; });
  const some = (count = 10) => ["hi", "ta"].flatMap((code) => file.songs.flatMap(([, , , , year, language], row) => (language === code && year >= 2010 && year < 2020 ? [row] : [])).slice(0, 5)).slice(0, count);
  const keeps = (page, record) => page.addInitScript((text) => { localStorage["song-next-door"] ??= text; }, JSON.stringify({ lately: [], lists: [], ...record }));
  const ten = (page) => page.locator(".ten .lines .name");
  const names = async (page) => { await page.waitForFunction(() => document.querySelectorAll(".ten .lines li").length === 10); return ten(page).allInnerTexts(); };
  const kept = (page) => page.evaluate(() => localStorage.getItem("song-next-door"));

  await test(85, "the song finder answers at once, stands in the address, and Back and a shared link find the choice again", async (v) => {
    const { page, base, tap } = v;
    // The list of the decade on this site: a song whose year can't be right is in neither
    await page.goto(`${base}/?best=hi-1990`);
    const listed = await page.getByText(/^\d+ songs, /).first().innerText();
    await page.goto(base);
    await ready(page);
    await tap(search(page));
    await tap(page.locator(".before").getByRole("link", { name: /Song finder/ }));
    await shows(page, "Song finder");
    await counts(page, songs(file.songs.length));
    assert.equal(await lines(page).count(), 24);
    await page.getByLabel("Language").selectOption({ label: "Hindi" });
    await counts(page, songs(inFile(({ language }) => language === "hi")));
    // One decade is one choice. The second field comes with it, and makes it longer
    assert.equal(await page.getByLabel("Up to").count(), 0);
    await page.getByLabel("Years").selectOption("2000");
    assert.equal(await page.getByLabel("Up to").inputValue(), "2000");
    await page.getByLabel("Up to").selectOption({ label: "Today" });
    assert.equal((await here(page)).includes("&to="), false);
    await page.getByLabel("Up to").selectOption({ label: "Only the 2000s" });
    await page.getByLabel("Years").selectOption("1990");
    const nineties = ({ language, year }) => language === "hi" && year >= 1990 && year < 2000;
    await counts(page, songs(parseInt(listed)));
    assert(Math.abs(parseInt(listed) - inFile(nineties)) < 5, listed);
    await page.getByLabel("Singer or composer").fill("kumar san");
    await tap(page.getByRole("button", { name: /^Kumar Sanu/ }));
    const all = inFile((song) => nineties(song) && song.singers.includes("Kumar Sanu"));
    assert(all > 24, `${all}`);
    await counts(page, songs(all));
    assert.equal(await here(page), "/?my=finder&in=hi&from=1990&to=1999&by=Kumar%20Sanu".replace("%20", (await here(page)).includes("+") ? "+" : "%20"));
    await tap(button(page, "More songs"));
    const longer = await lines(page).count();
    assert.equal(longer, Math.min(48, all));

    // A song from far down, and back to the same place
    const last = lines(page).nth(longer - 2);
    await last.scrollIntoViewIfNeeded();
    const name = await last.locator(".name").innerText();
    const top = () => page.locator(".finder .lines a").nth(longer - 2).evaluate((e) => Math.round(e.getBoundingClientRect().top));
    await tap(last);
    await shows(page, name);
    await page.goBack();
    await shows(page, "Song finder");
    await counts(page, songs(all));
    assert.equal(await lines(page).count(), longer);
    const at = await top();
    assert(at >= 0 && at < page.viewportSize().height, `the song is at ${at} after Back`);

    await tap(button(page, "Well known"));
    await tap(page.getByRole("checkbox", { name: "No remixes and other versions" }));
    await page.waitForFunction(() => /best known first/.test(document.querySelector("#fit").textContent));
    const [address, count, first] = [await here(page), await fit(page).textContent(), await lines(page).allInnerTexts()];
    assert(address.includes("known=well") && address.includes("versions=no"), address);
    const words = await lines(page).locator(".name").allInnerTexts();
    assert.deepEqual(words.filter((text) => /\b(remix|lofi|lo-fi|slowed|karaoke|reprise|unplugged)\b/i.test(text)), []);
    await page.goto(base + address); // as somebody else gets it
    await counts(page, count);
    assert.deepEqual(await lines(page).allInnerTexts(), first);
    assert.equal(await button(page, "Well known").getAttribute("aria-pressed"), "true");
    await tap(button(page, "Surprise me"));
    await page.waitForFunction(() => location.pathname.startsWith("/song/"));
    const opened = await page.locator("h1").innerText();
    const fits = file.songs.filter(([, title]) => title === opened);
    assert(fits.some(([, , , singers, year, language]) => language === "hi" && year >= 1990 && year < 2000 && singers.some((s) => file.singers[s] === "Kumar Sanu")), opened);
    // Each choice replaced the last one, so Back leaves the finder in one step
    await page.goBack();
    await counts(page, count);
  });

  await test(86, "the song finder never ends in a dead end: it names what is in the way and takes it away", async (v) => {
    const { page, base, tap } = v;
    await page.goto(`${base}/?my=finder&in=ta&from=1960&to=1969&by=Arijit%20Singh`);
    const without = inFile(({ language, singers }) => language === "ta" && singers.includes("Arijit Singh"));
    await counts(page, `No song fits all of this. What rules out most: the years. Without that, ${without} songs fit.`);
    assert.equal(await button(page, "Surprise me").count(), 0);
    const out = button(page, "Take away the years");
    if (page.viewportSize().width < 600) assert(await out.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.bottom - 4)); }), "the way out is not in sight");
    await fine(v, "nothing fits");
    await tap(out);
    await counts(page, songs(without));
    assert.equal(await focused(page), "fit");
    assert.equal(await page.getByLabel("Years").inputValue(), "0");
    await tap(button(page, "Clear"));
    await counts(page, songs(file.songs.length));
    assert.equal(await here(page), FINDER);
    // An address that somebody has changed by hand
    await page.goto(`${base}/?my=finder&in=xx&from=abc&by=Nobody%20Knows%20Them&known=maybe`);
    await says(page, "We don’t know “Nobody Knows Them”, so any singer fits.");
    await counts(page, songs(file.songs.length));
    await page.getByLabel("Singer or composer").fill("xqxqxqxq");
    await says(page, "We don’t know this name. Try only its beginning.");
  }, { sizes: [NARROW, ...SMALL_PHONE, { width: 1280, height: 800 }] });

  await test(87, "ten for today: the same all day, others tomorrow, each with its reason, and another for one that is not wanted; nothing is sent", async (v) => {
    const { page, base, tap } = v;
    const sent = [];
    page.on("request", (r) => { if (r.url().startsWith(base)) sent.push({ url: r.url().slice(base.length), how: r.method(), body: r.postData() }); });
    await page.clock.setFixedTime(NOON);
    const liked = some();
    await keeps(page, { may: "yes", likes: likesOf(liked) });
    await page.goto(`${base}/?my=mixes`);
    const ways = page.locator(".ways a");
    await ways.first().waitFor();
    assert.deepEqual(await ways.locator(".name").allInnerTexts(), ["Ten for today", "Song finder", "Mix songs", "From song to song"]);
    await tap(ways.first());
    const first = await names(page);
    assert.equal(new Set(first).size, 10);
    for (const row of liked) assert(!first.includes(songAt(row).name), `${songAt(row).name} is liked already`);
    const likedNames = liked.map((row) => songAt(row).name);
    for (const why of await page.locator(".ten .why").allInnerTexts()) {
      assert(kit.REASON.test(why), why);
      const like = /^Often played with (.+)$/.exec(why)?.[1];
      if (like) assert(likedNames.includes(like), `"${why}" is not about a like`);
    }
    assert.equal(await page.locator(".ten .why").count(), 10);

    // Another one in the same place, and only there
    await page.locator("#not-3").scrollIntoViewIfNeeded();
    const top = await page.locator("#not-3").evaluate((e) => e.getBoundingClientRect().top);
    await tap(page.locator("#not-3"));
    await page.waitForFunction((old) => document.querySelectorAll(".ten .lines .name")[3].textContent !== old, first[3]);
    const second = await names(page);
    assert.deepEqual(second.map((name, i) => name === first[i]), first.map((_, i) => i !== 3));
    assert.equal(await focused(page), "not-3");
    assert(Math.abs(await page.locator("#not-3").evaluate((e) => e.getBoundingClientRect().top) - top) < 2, "the buttons have moved under the finger");

    // A like changes nothing today
    await tap(page.getByRole("button", { name: `Like ${second[0]}`, exact: true }));
    await page.getByRole("button", { name: `Liked ${second[0]}`, exact: true }).waitFor();
    await page.clock.setFixedTime(NOON + 8 * 3_600_000);
    await page.reload();
    assert.deepEqual(await names(page), second, "not the same in the evening");
    await page.clock.setFixedTime(NOON + DAY);
    await page.reload();
    const next = await names(page);
    assert.deepEqual(next.filter((name) => second.includes(name) || name === first[3]), [], "songs of yesterday");

    await tap(button(page, "Keep them as a list"));
    await tap(page.getByRole("link", { name: "Open your list" }));
    await shows(page, "Ten for today, 25 December");
    assert.deepEqual(sent.filter(({ how, body }) => how !== "GET" || body), []);
    // The files of next songs hold hundreds of songs each. No address names a liked song
    const ids = liked.map((row) => String(songAt(row).id));
    assert.deepEqual(sent.filter(({ url }) => ids.some((id) => url.includes(id))).map(({ url }) => url), []);
    assert.equal(await page.evaluate(() => Object.keys(localStorage).join()), "song-next-door");
    assert.equal(await page.evaluate(() => [...document.querySelectorAll("audio, iframe")].filter((e) => e.src || e.currentSrc).length), 0, "something plays by itself");
  }, { sites: BOTH });

  await test(88, "ten for today without a yes works for this visit, says what is missing with few likes, and what to do when the net is gone", async (v) => {
    const { page, base, tap } = v;
    await page.clock.setFixedTime(NOON);
    await page.goto(base + TODAY);
    await says(page, "Ten songs a day that go with the ones you like. Like five songs, and they are here.");
    await fine(v, "no likes");
    await page.getByRole("link", { name: "Start with singers you like" }).waitFor();
    // Likes from the song finder, in the same visit and without an answer about keeping
    await tap(page.locator("main").getByRole("link", { name: "Song finder" }));
    await page.getByLabel("Language").selectOption({ label: "Hindi" });
    const back = async () => { await page.goBack(); await shows(page, "Song finder"); };
    for (let i = 0; i < 5; i++) {
      await tap(lines(page).nth(i));
      await page.waitForFunction(() => location.pathname.startsWith("/song/"));
      await tap(page.locator(".board").getByRole("button", { name: "Like", exact: true }));
      if (i === 0) await tap(page.locator(".keep").getByRole("button").last());
      await back();
      if (i === 2) {
        await tap(page.locator(".nav").getByRole("link", { name: "Mixes" }));
        await tap(page.locator(".ways a").first());
        await says(page, "Ten songs a day that go with the ones you like. Like 2 more, and they are here.");
        await page.goBack();
        await back();
      }
    }
    let off = true;
    await page.route("**/next/*.json", (route) => (off ? route.abort() : route.continue()));
    await tap(page.locator(".nav").getByRole("link", { name: "Mixes" }));
    await tap(page.locator(".ways a").first());
    // What the song pages have loaded may be enough. If not, the page says so and goes on
    const again = button(page, "Try again");
    await page.locator(".ten .lines li, .ten .notice button").first().waitFor();
    if (await again.count()) {
      await says(page, "Could not load the songs. Check your connection.");
      off = false;
      await tap(again);
    }
    const all = await names(page);
    assert(!/"ten"/.test(await kept(page) ?? ""), "stored without a yes");
    await tap(page.locator(".nav").getByRole("link", { name: "Home" }));
    await page.goBack();
    assert.deepEqual(await names(page), all, "gone within the visit");
    await page.reload();
    await says(page, "Ten songs a day that go with the ones you like. Like five songs, and they are here.");
  }, { sites: [PLAIN] });

  await test("88b", "with our server and Apple switched off both pages still work with what is loaded, and never without a word", async ({ page, base, tap }) => {
    await page.clock.setFixedTime(NOON);
    await keeps(page, { may: "yes", likes: likesOf(some()) });
    await page.goto(base + TODAY);
    const all = await names(page);
    await page.goto(base + FINDER);
    await counts(page, songs(file.songs.length));
    await page.route("**/*", (route) => route.abort());
    await page.getByLabel("Language").selectOption({ label: "Tamil" });
    await counts(page, songs(inFile(({ language }) => language === "ta")));
    await tap(page.locator(".nav").getByRole("link", { name: "Mixes" }));
    await says(page, "Could not load this page. Check your connection.");
    await page.unroute("**/*");
    await tap(button(page, "Try again"));
    await page.route("**/next/*.json", (route) => route.abort());
    await tap(page.locator(".ways a").first());
    assert.deepEqual(await names(page), all);
    await tap(page.locator("#not-0"));
    await says(page, "Could not load another song. Check your connection.");
    assert.deepEqual(await names(page), all);
    await page.unroute("**/next/*.json");
    await tap(page.locator("#not-0"));
    await page.waitForFunction((old) => document.querySelector(".ten .lines .name").textContent !== old, all[0]);
    assert.equal(await page.getByText("Could not load another song").count(), 0);
  });

  await test(89, "both pages with the keyboard alone, at 320 pixels, with letters twice as large, in dark and light", async (v) => {
    const { page, base, size } = v;
    const { keyboard } = page;
    await page.clock.setFixedTime(NOON);
    await keeps(page, { may: "yes", likes: likesOf(some()) });
    /** Goes on with Tab until the reading position is there */
    const go = async (what) => {
      for (let i = 0; i < 60; i++) {
        await keyboard.press("Tab");
        const on = await page.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(); return { text: e.ariaLabel || e.labels?.[0]?.textContent || e.textContent, sight: r.bottom > 0 && r.top < innerHeight, ring: getComputedStyle(e).outlineStyle !== "none" || getComputedStyle(e).boxShadow !== "none" }; });
        assert(on.sight, `${on.text} is not in the window`);
        if (what.test(on.text)) return assert(on.ring, `nothing shows that the keyboard is on ${on.text}`);
      }
      assert.fail(`Tab does not come to ${what}`);
    };
    await page.goto(base + FINDER);
    await counts(page, songs(file.songs.length));
    await go(/^Language/);
    await keyboard.type("Punjabi");
    await counts(page, songs(inFile(({ language }) => language === "pa")));
    await go(/^Singer or composer/);
    await keyboard.type("diljit dos");
    await page.getByRole("button", { name: /^Diljit Dosanjh/ }).waitFor();
    await keyboard.press("Enter");
    await counts(page, songs(inFile(({ language, singers }) => language === "pa" && singers.includes("Diljit Dosanjh"))));
    assert.equal(await focused(page), "singer");
    await go(/^Less known/);
    await keyboard.press("Enter");
    await go(/No remixes/);
    await keyboard.press("Space");
    await page.waitForFunction(() => /least known first|No song/.test(document.querySelector("#fit").textContent));
    assert((await here(page)).includes("known=less") && (await here(page)).includes("versions=no"));
    await go(/^Clear/);
    await keyboard.press("Enter");
    await counts(page, songs(file.songs.length));
    assert.equal(await focused(page), "fit");

    await page.goto(base + TODAY);
    const all = await names(page);
    await go(/^Not this one/);
    await keyboard.press("Enter");
    await page.waitForFunction((old) => document.querySelector(".ten .lines .name").textContent !== old, all[0]);
    assert.equal(await focused(page), "not-0");

    const VIEWS = [FINDER, "/?my=finder&in=hi&from=1990&to=2009&by=Kumar%20Sanu&known=well", "/?my=finder&in=ta&from=1960&to=1969&by=Taylor%20Swift", TODAY, "/?my=mixes"];
    for (const twice of [false, true]) {
      if (twice) {
        if (size.width > 600) break;
        await large(page);
      }
      for (const address of VIEWS) for (const colorScheme of ["dark", "light"]) {
        await page.emulateMedia({ colorScheme });
        await page.goto(base + address);
        await page.locator("#fit, .ten .lines, .ways").first().waitFor();
        await page.waitForFunction(() => !/One moment/.test(document.querySelector("main").textContent));
        assert.deepEqual(await faults(page), [], `${address}${twice ? " with letters twice as large" : ""}`);
        await fine(v, `${address} in ${colorScheme}`);
      }
    }
  }, { sizes: [NARROW, { width: 1280, height: 800 }] });
};
