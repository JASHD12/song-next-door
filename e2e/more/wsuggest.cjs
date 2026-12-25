// Browser tests 42 and 42 with a letter behind it: songs that fit an own list. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

/** The record on the device, as mine.ts writes it. Only if there is none. */
const kept = (context, record) => context.addInitScript((text) => {
  if (!localStorage.getItem("song-next-door")) localStorage.setItem("song-next-door", text);
}, JSON.stringify({ may: "yes", ...record }));

module.exports = async (kit) => {
  const { test, shows, songAt, fine, unmoved, places, sleep, REASON } = kit;
  const saved = (row) => ({ id: songAt(row).id, title: songAt(row).name, singer: songAt(row).singer ?? "", at: 1000 + row });
  const list = (rows, id = 7) => ({ id, name: "Mine", made: 1, songs: rows.map(saved) });
  const add = (page) => page.locator(".fits").getByRole("button", { name: "Add", exact: true });
  /** The suggestions on the page: Apple's number, reason */
  const five = async (page, count = 5) => {
    await page.waitForFunction((n) => document.querySelectorAll(".fits li").length === n, count);
    return page.locator(".fits li").evaluateAll((all) => all.map((li) => ({ id: Number(/(\d+)$/.exec(li.querySelector("a").getAttribute("href"))[1]), why: li.querySelector(".why").textContent })));
  };
  const listed = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("song-next-door")).lists[0].songs.map(({ id }) => id));
  const rowOf = (id) => kit.file.songs.findIndex((song) => song[0] === id);

  /** A reason is true if it can be read in songs.json, and names a song or singer of the list. */
  const isTrue = ({ id, why }, rows) => {
    assert.match(why, REASON);
    const { songs, films, singers, languages } = kit.file;
    const [, , film, by, , language] = songs[rowOf(id)];
    const those = rows.map((row) => songs[row]);
    const same = /^Same (?:film|album): (.*)$/.exec(why)?.[1], played = /^Often played with (.*)$/.exec(why)?.[1], also = /^Also by (.*)$/.exec(why)?.[1];
    const fans = /^Fans of (.*) also play (.*)$/.exec(why), popular = /^Popular in (.*)$/.exec(why)?.[1];
    if (same) return films[film][0] === same && those.some((song) => song[2] === film);
    if (played) return those.some((song) => song[1] === played);
    if (also) return by.some((k) => singers[k] === also) && those.some((song) => song[3].some((k) => singers[k] === also));
    if (fans) return singers[by[0]] === fans[2] && those.some((song) => singers[song[3][0]] === fans[1]);
    const guess = /^Also (?:in ([^,]+))?(?:, also )?(?:from the (\d+)s)?$/.exec(why);
    if (guess) return those.some((song) => (!guess[1] || (languages[language] === guess[1] && song[5] === language)) && (!guess[2] || [song[4], songs[rowOf(id)][4]].every((year) => year - (year % 10) === Number(guess[2]))));
    if (why === "Popular international song") return language === "wo";
    return popular ? languages[language] === popular : ["Popular", "Only our guess"].includes(why);
  };

  await test(42, "three songs of one film get five that fit, for true reasons; Add works five times in a row with the keyboard, and nothing else moves", async (v) => {
    const { page, base, context, tap } = v;
    const films = new Map();
    kit.file.songs.forEach(([, , film], row) => { if (film >= 0) films.set(film, [...(films.get(film) ?? []), row]); });
    let rows = [...films.values()].find((all) => all.length > 4).slice(0, 3);
    await kept(context, { lists: [list(rows)] });
    await page.goto(`${base}/?my=list-7`);
    await shows(page, "Mine");
    // Chrome holds the page still by itself when something above grows. Browsers that do not are tried too.
    if (v.size.width < 360) await page.evaluate(() => { document.documentElement.style.overflowAnchor = "none"; });
    let now = await five(page);
    const seen = new Set([...rows.map((row) => songAt(row).id)]);
    const good = (all) => all.forEach((one) => {
      assert(isTrue(one, rows), `"${one.why}" is not true for ${songAt(rowOf(one.id)).name}`);
    });
    good(now);
    for (const { id } of now) { assert(!seen.has(id)); seen.add(id); }
    for (const colorScheme of ["dark", "light"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, "a list with songs that fit");
    }

    // With the keyboard: Enter five times on the same place.
    const at = 1;
    await add(page).nth(at).focus();
    const tops = () => page.locator(".fits li").evaluateAll((all) => all.map((li) => li.getBoundingClientRect().top));
    const before = await tops();
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press("Enter");
      rows = [...rows, rowOf(now[at].id)];
      await page.waitForFunction((n) => document.querySelectorAll(".own .lines li").length === n, rows.length);
      assert.equal(await page.evaluate(() => document.activeElement?.id), `add-${at}`);
      const next = await five(page);
      assert.deepEqual(next.filter((_, k) => k !== at), now.filter((_, k) => k !== at), "the others stay in their places");
      assert(!seen.has(next[at].id), "a new song comes in its place");
      seen.add(next[at].id);
      now = next;
      const moved = (await tops()).map((top, k) => top - before[k]).filter((by) => Math.abs(by) >= 1);
      assert.deepEqual(moved, [], "nothing moves in the window");
    }
    good(now);
    assert.deepEqual(await listed(page), rows.map((row) => songAt(row).id));

    // Five others, and those that were there do not come back.
    const others = page.getByRole("button", { name: "Five others" });
    for (let i = 0; i < 4; i++) {
      const was = await places(page, ".fits, .fits li, .fits .more");
      await tap(others);
      now = await five(page);
      for (const { id } of now) { assert(!seen.has(id), "it was there before"); seen.add(id); }
      good(now);
      const is = await places(page, ".fits, .fits li, .fits .more");
      unmoved(was, is);
    }
    // Whoever goes to a song and comes back finds the same five.
    await tap(page.locator(".fits li a").first());
    await shows(page, songAt(rowOf(now[0].id)).name);
    await page.goBack();
    await shows(page, "Mine");
    assert.deepEqual(await five(page), now);

    await page.reload();
    await shows(page, "Mine");
    assert.equal(await page.locator(".own .lines li").count(), 8);
    const again = await five(page);
    for (const { id } of again) assert(!rows.includes(rowOf(id)));
  }, { sizes: [...kit.SIZES, { width: 320, height: 640 }] });

  await test("42b", "the room for them is there before they are, and when they cannot be loaded the page says so and tries again", async ({ page, base, context, tap }) => {
    await kept(context, { lists: [list([3, 30, 60])] });
    let how = "abort";
    await page.route(/\/data\/\w+\/next\//, async (route) => {
      if (how === "abort") return route.abort();
      await sleep(400);
      return route.continue();
    });
    await page.goto(`${base}/?my=list-7`);
    await page.getByText("Could not load songs that fit.").waitFor();
    const room = await places(page, ".fits, .fits .room");
    how = "slow";
    await tap(page.locator(".fits").getByRole("button", { name: "Try again" }));
    await page.getByText("Looking for songs that fit…").waitFor();
    const [, waiting] = await places(page, ".fits, .fits .room");
    await five(page);
    const [, there] = await places(page, ".fits, .fits .room");
    unmoved([room[1]], [waiting]);
    unmoved([waiting], [there]);
  });

  await test("42c", "an empty list begins with songs that fit the likes, or with well-known ones in the languages of the visitor", async ({ page, base, context, tap }) => {
    const [first] = [kit.file.songs.findIndex((song) => song[5] === "ta")];
    await kept(context, { lists: [list([])], lately: [saved(first)] });
    await page.goto(`${base}/?my=list-7`);
    await page.getByRole("heading", { name: "Songs to begin with" }).waitFor();
    const songs = await five(page);
    for (const { id, why } of songs) {
      assert.equal(kit.file.songs[rowOf(id)][5], "ta");
      assert.equal(why, "Popular in Tamil");
    }
    await tap(add(page).nth(2));
    await page.getByRole("heading", { name: "Songs that fit this list" }).waitFor();
    assert.equal(await page.locator(".own .lines li").count(), 1);
    assert.deepEqual(await listed(page), [songs[2].id]);
    const now = await five(page);
    assert.deepEqual(now.filter((_, i) => i !== 2), songs.filter((_, i) => i !== 2));

    await page.evaluate((likes) => localStorage.setItem("song-next-door", JSON.stringify({ may: "yes", likes, lists: [{ id: 8, name: "Next", made: 1, songs: [] }] })), [saved(1), saved(2)]);
    await page.goto(`${base}/?my=list-8`);
    for (const one of await five(page)) assert(isTrue(one, [1, 2]) && !/^Popular/.test(one.why), one.why);
  });
};
