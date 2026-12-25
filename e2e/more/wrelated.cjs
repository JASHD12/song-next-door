// Browser tests 49 and 49 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, shows, says, here, places, unmoved, sleep, SIZES, SMALL_PHONE, TUM_HI_HO } = kit;
  const street = (page) => page.locator(".nearby");
  const doors = (page) => street(page).locator("a");
  /** Waits for the houses. Returns what stands on them. */
  const names = async (page) => { await doors(page).first().waitFor(); return doors(page).locator(".name").allInnerTexts(); };
  /** Counts the files of next songs that the page asks for. */
  const watched = (page) => {
    const files = [];
    page.on("request", (r) => { if (r.url().includes("/next/")) files.push(r.url()); });
    return files;
  };
  const high = (page) => page.evaluate(() => document.documentElement.scrollHeight);
  const toEnd = (page) => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  const height = (page) => page.evaluate(() => scrollY);

  await test(49, "a singer leads to eight others and on from there, nothing moves when they come, and Back leads to the same place", async (v) => {
    const { page, base, size, tap } = v;
    const files = watched(page);
    await page.goto(`${base}/?singer=Arijit+Singh`);
    await shows(page, "Songs by Arijit Singh");
    // On a phone the end of the list is far away. On a wide screen it is near from the start.
    if (size.width < 600) {
      await sleep(300);
      assert.deepEqual(files, [], "loaded before anybody comes near");
    }
    const parts = ".list .board, .list .lines > li, .list > .more, .nearby h2, .nearby li, footer";
    const before = await places(page, parts);
    const full = await high(page);
    await toEnd(page);
    const eight = await names(page);
    assert.equal(new Set(eight).size, 8, eight.join());
    assert(!eight.includes("Arijit Singh"));
    assert.equal(new Set(files).size, files.length, "a file was loaded twice");
    assert(files.length <= 8, `${files.length} files`);
    unmoved(before.map(({ at }) => ({ at })), await places(page, parts));
    assert.equal(await high(page), full);
    assert.match(await doors(page).first().innerText(), /\d songs?$/);
    await fine(v, "the end of the list");

    const left = await height(page);
    await tap(doors(page).nth(5));
    await shows(page, `Songs by ${eight[5]}`);
    assert.equal(await height(page), 0);
    await toEnd(page);
    const next = await names(page);
    assert.equal(next.length, 8);
    assert.notDeepEqual(next, eight);
    const second = await height(page);
    await tap(doors(page).nth(7));
    await shows(page, `Songs by ${next[7]}`);

    await page.goBack();
    await shows(page, `Songs by ${eight[5]}`);
    assert.equal(await height(page), second);
    assert.deepEqual(await names(page), next);
    await page.goBack();
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await height(page), left);
    assert.deepEqual(await names(page), eight);
  });

  await test("49b", "a singer with one song has neighbours too, and they come without a connection, from the songs alone", async (v) => {
    const { page, base, tap } = v;
    const { songs, singers } = kit.file;
    const many = new Map();
    for (const [, , , all] of songs) for (const singer of all) many.set(singer, (many.get(singer) ?? 0) + 1);
    const [, , , [one]] = songs.find(([, , , all]) => all.length === 1 && many.get(all[0]) === 1);
    let off = true;
    await page.route("**/next/*.json", (route) => (off ? route.abort() : route.continue()));
    await page.goto(`${base}/?${new URLSearchParams({ singer: singers[one] })}`);
    await says(page, "1 song");
    await toEnd(page);
    const alone = await names(page);
    assert(alone.length > 0 && !alone.includes(singers[one]), alone.join());
    // With a connection the lists count, as soon as the visitor comes again.
    off = false;
    await tap(page.locator(".brand"));
    await page.goBack();
    await shows(page, `Songs by ${singers[one]}`);
    await page.waitForFunction((n) => document.querySelectorAll(".nearby a").length === n, 8);
  }, { sizes: [SIZES[0]] });

  await test("49c", "films lead to films, also in a browser that cannot tell what is in the window, and with the keyboard", async (v) => {
    const { page, base, size } = v;
    const files = watched(page);
    await page.addInitScript(() => { delete window.IntersectionObserver; });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto(`${base}/?${new URLSearchParams({ film: "Aashiqui 2", of: String(TUM_HI_HO) })}`);
    await shows(page, "Songs from Aashiqui 2");
    await page.getByRole("heading", { name: "Films next door" }).waitFor();
    await toEnd(page);
    const films = await names(page);
    assert.equal(new Set(films).size, 8, films.join());
    assert(files.length <= 8);
    await fine(v, `films at ${size.width} pixels in the dark`);
    await doors(page).first().focus();
    await page.keyboard.press("Enter");
    await shows(page, `Songs from ${films[0]}`);
    assert.match(await here(page), /^\/\?film=.+&of=\d+$/);
  }, { sizes: [...SMALL_PHONE, SIZES[1]] });

  await test("49d", "a language, the start view and a song have no such street", async ({ page, base }) => {
    for (const address of ["/?language=Tamil", "/", `/?song=${TUM_HI_HO}`]) {
      await page.goto(base + address);
      await page.locator('[data-songs="open"]').waitFor();
      assert.equal(await street(page).count(), 0, address);
    }
  }, { sizes: [SIZES[0]] });

  await test("49e", "in a long list its name stays in sight, and never lies over the song that the keyboard stands on", async ({ page, base }) => {
    await page.goto(`${base}/?singer=Arijit+Singh`);
    await shows(page, "Songs by Arijit Singh");
    /** What the visitor sees in the row below the search box */
    const there = () => page.evaluate(() => { const top = document.querySelector(".top").getBoundingClientRect().bottom; return Boolean(document.elementFromPoint(innerWidth / 2, top + 10).closest(".stay")); });
    assert.equal(await there(), false, "it lies over the head");
    const lines = page.locator(".lines a");
    await lines.nth(20).focus();
    assert.equal(await there(), true);
    assert.equal(await page.locator(".stay").innerText(), "Songs by Arijit Singh");
    for (let i = 19; i > 10; i--) {
      await page.keyboard.press("Shift+Tab");
      const [bar, line] = [await page.locator(".stay").boundingBox(), await lines.nth(i).boundingBox()];
      assert(line.y >= bar.y + bar.height - 1, `line ${i} at ${line.y} is under the name, which ends at ${bar.y + bar.height}`);
    }
  });
};
