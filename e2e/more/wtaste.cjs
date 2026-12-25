// Browser tests 50 to 50e: "Start with singers you like", at /?my=taste.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, title, shows, ready, here, sleep, places, unmoved, file, FULL, SIZES, REASON } = kit;
  const [ONE, TWO, THREE] = ["Which languages do you like to hear?", "Whose voices do you love?", "Sid Sriram and Shreya Ghoshal"];
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const language = (page, name) => page.locator(".choose button").filter({ hasText: name });
  const singer = (page, name) => page.locator(".taste .house").filter({ has: page.getByText(name, { exact: true }) });
  const chosen = (page) => page.locator('.taste [aria-pressed="true"]').evaluateAll((all) => all.map((b) => (b.querySelector(".sign") ?? b.lastElementChild).textContent));
  const status = (page) => page.locator(".onward [role=status]");
  const record = (page) => page.evaluate(() => localStorage.getItem("song-next-door"));
  const songs = (page) => page.locator(".liking > li");
  /** The songs of the mix: Apple's number, and the reason that stands there */
  const mixed = async (page) => {
    await songs(page).first().waitFor();
    return songs(page).evaluateAll((all) => all.map((li) => ({ id: Number(/(\d+)$/.exec(li.querySelector("a").href)[1]), why: li.querySelector(".why").textContent })));
  };
  /** From the first question to the mix, with Tamil and two singers */
  const answer = async (page, tap) => {
    await shows(page, ONE);
    await tap(language(page, "Tamil"));
    await tap(button(page, "Next"));
    await shows(page, TWO);
    for (const name of ["Sid Sriram", "Shreya Ghoshal"]) {
      if (!(await singer(page, name).count())) await tap(button(page, "Show others"));
      await tap(singer(page, name));
    }
    await tap(button(page, "Make my mix"));
    await shows(page, THREE);
    return mixed(page);
  };
  /** Each reason is true: the song is by the singer that it names, or is played with the song that it names, or is in that language. */
  const honest = async (page, all) => {
    const { version, songs: list, singers, languages } = file;
    const byId = new Map(list.map((song) => [song[0], song]));
    for (const { id, why } of all) {
      const [, name, , voices, , code] = byId.get(id);
      if (why.startsWith("You chose ")) assert(voices.map((k) => `You chose ${singers[k]}`).includes(why), `${name}: ${why}`);
      else assert.match(why, REASON);
      if (why.startsWith("Popular in ")) assert.equal(why, `Popular in ${languages[code]}`);
      if (why.startsWith("Often played with ")) {
        const from = list.filter((song) => `Often played with ${song[1]}` === why);
        const lists = await Promise.all(from.map(([number]) => page.evaluate(([v, n]) => fetch(`/data/${v}/next/${n % 256}.json`).then((r) => r.json()).then((f) => (f[n] ?? []).map(([row]) => row)), [version, number])));
        assert(lists.flat().some((row) => list[row]?.[0] === id), `${name}: ${why}`);
      }
    }
  };

  await test(50, "Tamil and two singers lead to a mix of 30 songs with true reasons, and nothing is kept before a yes", async (v) => {
    const { page, tap, base } = v;
    await page.goto(base);
    await ready(page);
    await tap(page.getByRole("link", { name: "Or start with singers you like" }));
    await shows(page, ONE);
    assert.equal(await here(page), "/?my=taste");
    assert.equal(await page.title(), `${ONE} | Song Next Door`);
    await fine(v, "languages, light");

    // A choice moves nothing, and is said in words too
    const before = await places(page, ".board, .choose li, .onward");
    await tap(language(page, "Tamil"));
    unmoved(before, await places(page, ".board, .choose li, .onward"));
    assert.deepEqual(await chosen(page), ["Tamil"]);
    assert.equal(await status(page).innerText(), "1 chosen");
    await tap(button(page, "Next"));

    await shows(page, TWO);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.locator(".taste .house").count(), 24);
    const names = await page.locator(".taste .house .sign").allInnerTexts();
    const street = await places(page, ".board, .houses li");
    await tap(singer(page, names[2]));
    unmoved(street, await places(page, ".board, .houses li"));
    await fine(v, "singers, light");
    await page.emulateMedia({ colorScheme: "dark" });
    await fine(v, "singers, dark");
    await page.emulateMedia({ colorScheme: "light" });
    await tap(singer(page, names[2]));
    assert.deepEqual(await chosen(page), []);

    // 24 more below, the first ones stay, and the reading position goes on with the first new one
    await tap(button(page, "Show others"));
    await page.waitForFunction(() => document.querySelectorAll(".taste .house").length === 48);
    assert.deepEqual((await page.locator(".taste .house .sign").allInnerTexts()).slice(0, 24), names);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".taste .house")].indexOf(document.activeElement)), 24);

    // Five at the most
    for (const i of [0, 1, 2, 3, 4, 5]) await tap(page.locator(".taste .house").nth(i));
    assert.deepEqual(await chosen(page), names.slice(0, 5));
    assert.equal(await status(page).innerText(), "Five is the most");
    for (const name of names.slice(0, 5)) await tap(singer(page, name));
    await tap(singer(page, "Sid Sriram"));
    await tap(singer(page, "Shreya Ghoshal"));
    assert.equal(await status(page).innerText(), "2 of 5 chosen");
    await tap(button(page, "Make my mix"));

    await shows(page, THREE);
    const all = await mixed(page);
    assert.equal(all.length, 30);
    assert.equal(new Set(all.map(({ id }) => id)).size, 30);
    const tamil = all.filter(({ id }) => file.songs.find(([number]) => number === id)[5] === "ta").length;
    assert(tamil >= 24, `only ${tamil} of the songs are Tamil`);
    for (const name of ["Sid Sriram", "Shreya Ghoshal"]) assert(all.filter(({ why }) => why === `You chose ${name}`).length >= 5, name);
    await honest(page, all);
    await fine(v, "mix, light");
    await page.emulateMedia({ colorScheme: "dark" });
    await fine(v, "mix, dark");
    await page.emulateMedia({ colorScheme: "light" });
    assert.equal(await record(page), null, "something was stored before the visitor said yes");
    assert.equal(await page.locator(".keep").count(), 0, "nobody asked for anything to be kept yet");

    // Likes and the list last until the page is closed. Only a yes keeps them
    const second = songs(page).nth(1).getByRole("button");
    await tap(second);
    await page.getByRole("heading", { name: /^Keep this on your / }).waitFor();
    assert.equal(await second.innerText(), "Liked");
    assert.equal(await second.getAttribute("aria-pressed"), "true");
    await tap(button(page, "Keep as a list"));
    await page.getByRole("link", { name: "Open your list" }).waitFor();
    assert.equal(await record(page), null, "something was stored before the visitor said yes");
    await tap(button(page, "Yes, keep it"));
    await page.waitForFunction(() => localStorage.getItem("song-next-door"));
    const { likes, lists } = JSON.parse(await record(page));
    assert.deepEqual(likes.map(({ id }) => id), [all[1].id]);
    assert.deepEqual(lists.map(({ name, songs }) => [name, songs.map(({ id }) => id)]), [[THREE, all.map(({ id }) => id)]]);
    await tap(second);
    assert.equal(await second.innerText(), "Like");
    assert.deepEqual(JSON.parse(await record(page)).likes, []);

    // A song and back: the same mix at the same height, and the list is still known
    await songs(page).nth(20).scrollIntoViewIfNeeded();
    await sleep(300);
    const height = await page.evaluate(() => scrollY);
    await tap(songs(page).nth(20).locator("a"));
    await page.waitForFunction(() => location.pathname.startsWith("/song/"));
    await page.goBack();
    await shows(page, THREE);
    assert.deepEqual(await mixed(page), all);
    await page.waitForFunction((was) => Math.abs(scrollY - was) < 2, height);
    await tap(page.getByRole("link", { name: "Open your list" }));
    await page.waitForFunction(() => location.search.startsWith("?my=list-"));
    await shows(page, THREE);
  });

  await test("50b", "with the keyboard alone: from the start view to the mix, a like, and the keys never lead under the row with Next", async ({ page, base }) => {
    await page.goto(base);
    await ready(page);
    /** Tab until this is reached. What has the reading position is in sight each time, and nothing lies over it. */
    const reach = async (locator, most = 90) => {
      for (let i = 0; i < most; i++) {
        await page.keyboard.press("Tab");
        const hidden = await page.evaluate(() => {
          const at = document.activeElement;
          if (!at || at === document.body || !at.closest("main")) return "";
          const { x, y, width, height } = at.getBoundingClientRect();
          const over = document.elementFromPoint(x + width / 2, Math.min(y + height, innerHeight) - 3);
          return at.contains(over) || over?.contains(at) ? "" : `${at.textContent} is under ${over?.outerHTML.slice(0, 80)}`;
        });
        assert.equal(hidden, "");
        if (await locator.evaluateAll((all) => all.includes(document.activeElement))) return;
      }
      assert.fail(`the keyboard does not reach ${locator}`);
    };
    const narrow = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "the page is too wide");
    await reach(page.getByRole("link", { name: "Or start with singers you like" }));
    await page.keyboard.press("Enter");
    await shows(page, ONE);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    await reach(language(page, "Tamil"));
    await page.keyboard.press("Space");
    assert.deepEqual(await chosen(page), ["Tamil"]);
    await reach(button(page, "Next"));
    await narrow();
    await page.keyboard.press("Enter");
    await shows(page, TWO);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    await reach(singer(page, "Sid Sriram"));
    await page.keyboard.press("Space");
    assert.deepEqual(await chosen(page), ["Sid Sriram"]);
    await reach(button(page, "Make my mix"));
    await narrow();
    await page.keyboard.press("Enter");
    await shows(page, "Sid Sriram");
    assert.equal((await mixed(page)).length, 30);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    const like = songs(page).nth(1).getByRole("button");
    await reach(like);
    await page.keyboard.press("Enter");
    assert.equal(await like.innerText(), "Liked");
    assert.equal(await like.evaluate((e) => e === document.activeElement), true);
  }, { sizes: [...SIZES, { width: 320, height: 640 }, { width: 1440, height: 900 }] });

  await test("50c", "Back leads one question back, a reload in the middle begins anew, and every question can be skipped", async ({ page, tap, base }) => {
    await page.goto(base);
    await ready(page);
    await tap(page.getByRole("link", { name: "Or start with singers you like" }));
    const all = await answer(page, tap);
    // Back finds the answers, Forward the same mix
    await page.goBack();
    await shows(page, TWO);
    assert.deepEqual((await chosen(page)).sort(), ["Shreya Ghoshal", "Sid Sriram"]);
    await page.goForward();
    await shows(page, THREE);
    assert.deepEqual(await mixed(page), all);
    await tap(button(page, "Choose again"));
    await shows(page, TWO);
    await tap(button(page, "Back"));
    await shows(page, ONE);
    assert.deepEqual(await chosen(page), ["Tamil"]);
    // Another language: only singers whose house is still there stay chosen
    await tap(language(page, "Tamil"));
    await tap(language(page, "Punjabi"));
    await tap(button(page, "Next"));
    await shows(page, TWO);
    assert.deepEqual(await chosen(page), []);
    assert(await singer(page, "Diljit Dosanjh").count());

    // A reload forgets the answers, and Back then leaves this page at once
    await tap(singer(page, "Diljit Dosanjh"));
    await page.reload();
    await shows(page, ONE);
    await page.waitForFunction(() => !(history.state?.taste > 1));
    assert.deepEqual(await chosen(page), []);
    await page.goBack();
    await ready(page);
    assert.equal(await here(page), "/");
    await page.goForward();
    await shows(page, ONE);
    // Without any answer
    await tap(button(page, "Skip"));
    await shows(page, TWO);
    assert.equal(await page.locator(".taste .house").count(), 24);
    await tap(button(page, "Skip"));
    await shows(page, "Well-known songs");
    assert.equal((await mixed(page)).length, 30);
    // With one language and nobody
    await page.goBack();
    await shows(page, TWO);
    await page.goBack();
    await shows(page, ONE);
    await tap(language(page, "Marathi"));
    await tap(button(page, "Next"));
    await shows(page, TWO);
    await tap(button(page, "Skip"));
    await shows(page, "Marathi songs");
    const marathi = await mixed(page);
    assert.equal(marathi.length, 30);
    await honest(page, marathi);
    assert.equal(await record(page), null);
  });

  await test("50d", "without a connection the mix can be tried again, and the whole mix plays in the dock", async ({ page, tap, base }) => {
    let broken = true;
    await page.route("**/next/*.json", (route) => (broken ? route.abort() : route.fallback()));
    await page.goto(`${base}/?my=taste`);
    await shows(page, ONE);
    await tap(button(page, "Skip"));
    await shows(page, TWO);
    await tap(button(page, "Skip"));
    await page.getByText("Could not load the songs. Check your connection.").waitFor();
    broken = false;
    await tap(button(page, "Try again"));
    assert.equal((await mixed(page)).length, 30);
    await tap(button(page, "Play all"));
    await tap(button(page, "Play, and keep going"));
    await page.waitForFunction(() => window.played?.length === 1);
    await page.locator(".liking .number.now").waitFor();
    // While the dock is open the way on stands at the end of the page, not over the player
    await page.goBack();
    await shows(page, TWO);
    assert.equal(await page.locator(".onward").evaluate((e) => getComputedStyle(e).position), "static");
  }, { sites: [FULL] });

  await test("50e", "Delete everything also takes back the languages and singers that were chosen", async ({ page, tap, base }) => {
    await page.goto(base);
    await page.evaluate(() => localStorage.setItem("song-next-door", JSON.stringify({ may: "yes" })));
    await page.goto(`${base}/?my=taste`);
    await answer(page, tap);
    await tap(page.locator('header a[href="/?my=songs"]'));
    await tap(button(page, "Delete everything on this device"));
    await tap(button(page, "Delete everything"));
    await page.getByText("deleted from this device").waitFor();
    await tap(page.locator('header a[href="/"]').first());
    await tap(page.getByRole("link", { name: "Or start with singers you like" }));
    await shows(page, ONE);
    assert.deepEqual(await chosen(page), []);
    await tap(button(page, "Skip"));
    await shows(page, TWO);
    assert.deepEqual(await chosen(page), []);
  }, { sizes: [SIZES[0]] });
};
