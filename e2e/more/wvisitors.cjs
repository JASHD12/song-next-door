// Browser tests 120 to 128: what two first-time visitors stumbled over. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

const KEY = "song-next-door";

module.exports = async (kit) => {
  const { test, fine, says, shows, here, ready, search, songAt, SIZES, SMALL_PHONE, KESARIYA } = kit;
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const keeps = (page, record) => page.addInitScript(([key, text]) => { localStorage[key] ??= text; }, [KEY, JSON.stringify({ may: "yes", likes: [], lately: [], lists: [], ...record })]);
  const saved = (rows, now = Date.now()) => rows.map((row, i) => { const { id, name, singer } = songAt(row); return { id, title: name, singer, at: now - i * 60_000 }; });
  const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const looks = async (v, what) => {
    for (const colorScheme of ["light", "dark"]) {
      await v.page.emulateMedia({ colorScheme });
      await fine(v, `${what}, ${colorScheme}`);
    }
    assert(await wide(v.page), `${what} is wider than the window`);
  };

  await test(120, "ten for today: with too few likes there are songs to like right there with a count, and it says when the ten are ready", async (v) => {
    const { page, base, tap } = v;
    await page.goto(`${base}/?my=today`);
    await says(page, "0 of 5 liked");
    const likes = page.locator(".liking button");
    assert.equal(await likes.count(), 10);
    await looks(v, "songs to like");
    for (let i = 0; i < 5; i++) {
      await says(page, `${i} of 5 liked`);
      assert.equal(await button(page, "Open my ten").count(), 0);
      await tap(likes.nth(i));
      if (!i) await tap(button(page, "Yes, keep it"));
    }
    await says(page, "Your ten are ready");
    const liked = await page.locator(".liking .name").allInnerTexts();
    await tap(button(page, "Open my ten"));
    await page.waitForFunction(() => document.querySelectorAll(".ten .lines li").length === 10);
    const ten = await page.locator(".ten .lines .name").allInnerTexts();
    assert.deepEqual(ten.filter((name) => liked.slice(0, 5).includes(name)), []);
    assert.equal((await stored(page)).ten.songs.length, 10);
  });

  await test(121, "ten for today: whoever has chosen singers gets them from these singers, with a true reason, also tomorrow", async (v) => {
    const { page, base, tap } = v;
    await page.clock.setFixedTime(new Date(2026, 11, 24, 12).getTime());
    await keeps(page, {});
    await page.goto(`${base}/?my=today`);
    await tap(page.getByRole("link", { name: "Start with singers you like" }));
    await tap(button(page, "Skip"));
    const singers = page.locator(".face");
    const chosen = await singers.locator(".name").nth(1).innerText();
    await tap(singers.nth(1));
    await tap(button(page, "Make my mix"));
    await tap(page.getByRole("link", { name: "Ten for today" }));
    const ten = async () => { await page.waitForFunction(() => document.querySelectorAll(".ten .lines li").length === 10); return page.locator(".ten .lines .name").allInnerTexts(); };
    const first = await ten();
    await says(page, /^Songs by the singers you chose, and songs that go with them\./);
    assert(await page.getByText(`You chose ${chosen}`, { exact: true }).count() >= 1);
    await looks(v, "ten from singers");
    await tap(page.locator("#not-0"));
    await page.waitForFunction((old) => document.querySelector(".ten .lines .name").textContent !== old, first[0]);
    await page.clock.setFixedTime(new Date(2026, 11, 25, 12).getTime());
    await page.reload(); // nobody tells it the singers now
    const next = await ten();
    assert.deepEqual(next.filter((name) => first.includes(name)), []);
    assert.deepEqual((await stored(page)).ten.from, { singers: [chosen], languages: [] });
  });

  await test(122, "bring: songs in one line are read as several, the numbers say so, and a single choice is a question for yes or no", async (v) => {
    const { page, base, tap } = v;
    const bring = async (text) => {
      await page.goto(`${base}/?my=bring`);
      await page.getByLabel("Your list, one song in each line").fill(text);
      await tap(button(page, "Find my songs"));
      await page.locator("#came").waitFor();
    };
    await bring('"Tum Hi Ho - Arijit Singh", "Kesariya - Arijit Singh", "Vaathi Coming"');
    await says(page, "We read 3 songs in your list, and found all 3.");
    assert.deepEqual(await page.locator(".lines .name").allTextContents(), ["Tum Hi Ho", "Kesariya", "Vaathi Coming"]);
    await bring("Tum Hi Ho - Arijit Singh, Vaathi Coming, Xqzt Wvvk, Tum Hi Ho - Arijit Singh");
    await says(page, "We read 4 songs in your list. 3 found, 1 not here yet. Some stand there more than once. Your new list has each song once.");
    assert.deepEqual(await page.locator(".missing li").allInnerTexts(), ["Xqzt Wvvk"]);

    await bring("Tum Hi Ho - Arijit Singh\nVaathi Coming (Remix) - Anirudh Ravichander");
    const one = page.getByRole("group", { name: "Vaathi Coming (Remix) · Anirudh Ravichander" });
    await one.waitFor();
    if (await one.getByRole("button", { name: "Yes" }).count()) {
      await page.getByRole("heading", { name: "Is this the song you mean?" }).waitFor();
      await looks(v, "yes or no");
      await tap(one.getByRole("button", { name: "No" }));
      await button(page, "Make a list of 1 song").waitFor();
      await tap(one.getByRole("button", { name: "Yes" }));
      await button(page, "Make a list of 2 songs").waitFor();
      assert.equal(await one.getByRole("button", { name: "Yes" }).getAttribute("aria-pressed"), "true");
    } else assert.fail("this test needs a line with a single choice");
  });

  await test(123, "a search for a kind of song says what the box can do, and leads to the song finder with the language and the years", async (v) => {
    const { page, base, tap } = v;
    for (const [text, name, address] of [["sad song 1990s film", "Song finder: 1990s", "/?my=finder&from=1990&to=1999"], ["90s hindi gaane", "Song finder: Hindi, 1990s", "/?my=finder&in=hi&from=1990&to=1999"], ["purane gaane", "Song finder", "/?my=finder"]]) {
      await page.goto(base);
      await ready(page);
      await search(page).fill(text);
      const way = page.locator(".found .other a").first();
      await way.waitFor();
      assert.equal(await way.innerText(), name);
      await page.locator(".found .other").getByRole("link", { name: "Ask for a song", exact: true }).waitFor();
      assert.equal(await page.locator(".found .other a").count(), 2);
      assert.equal(await page.getByText("We don't have this song yet").count(), 0);
      if (text.startsWith("sad")) {
        await says(page, "This box finds songs, films and singers, but no moods. The song finder has more like this.");
        await looks(v, "a kind of song");
      }
      await tap(way);
      await shows(page, "Song finder");
      assert.equal(await here(page), address);
      if (address.includes("from")) assert.equal(await page.getByLabel("Years").inputValue(), "1990");
    }
    // A song with such a name stands first
    await page.goto(base);
    await ready(page);
    await search(page).fill("tum hi ho");
    await page.locator(".found button.line").first().waitFor();
    assert.equal(await page.locator(".found .other").count(), 0);
  });

  await test(124, "a song that leaves the history leaves it everywhere, and comes back everywhere", async (v) => {
    const { page, base, tap } = v;
    const rows = [12, 700, 1900];
    const [a, b, c] = saved(rows);
    await keeps(page, { lately: [a, c], seen: [a, b, c], going: { queue: null, visit: { at: Date.now(), songs: [c, b, a].map(({ at, ...song }) => song), quiet: false } } });
    await page.goto(`${base}/?my=lately`); // the old address
    await shows(page, "History");
    assert.deepEqual(await page.locator(".mine .name").allInnerTexts(), [a, b, c].map(({ title }) => title));
    await tap(button(page, `Remove ${a.title}`));
    const ids = (songs = []) => songs.map(({ id }) => id);
    const has = async () => { const { lately, seen, going } = await stored(page); return [ids(lately), ids(seen), ids(going?.visit?.songs)]; };
    assert.deepEqual(await has(), [[c.id], [b.id, c.id], [c.id, b.id]]);
    await tap(page.locator(".top a").first());
    await ready(page);
    assert.equal(await page.locator("main").getByText(a.title, { exact: true }).count(), 0, "the start page still names it");
    await tap(search(page));
    await page.locator(".before").waitFor();
    assert.equal((await page.locator(".before .name").allInnerTexts()).includes(a.title), false, "the search box still names it");
    await page.goto(`${base}/?my=history`);
    await tap(button(page, `Remove ${c.title}`));
    await tap(button(page, "Clear history"));
    assert.deepEqual(await has(), [[], [], []]);
    await tap(button(page, "Put everything back"));
    assert.deepEqual(await has(), [[c.id], [b.id, c.id], [c.id, b.id]]);
    await looks(v, "the history");
  });

  await test(125, "songs go into a list from the results of a search, and the results stay", async (v) => {
    const { page, base, tap } = v;
    await keeps(page, { lists: [{ id: 7, name: "Road trip", made: 1, songs: [] }] });
    await page.goto(base);
    await ready(page);
    await search(page).fill("kesariya");
    const plus = page.locator(".found .put").first();
    await plus.waitFor();
    const { width, height } = await plus.boundingBox();
    assert(width >= 44 && height >= 44, `${width} x ${height}`);
    const name = await plus.getAttribute("aria-label");
    assert.match(name, /^Add to list: ./);
    await looks(v, "results with a plus");
    await tap(plus);
    const sheet = page.getByRole("dialog");
    await tap(sheet.getByRole("checkbox", { name: /Road trip/ }));
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "detached" });
    assert.equal((await stored(page)).lists[0].songs.length, 1);
    assert.equal(await page.locator(".found .put").first().isVisible(), true, "the results are gone");
    // The arrow keys go from song to song
    await search(page).press("ArrowDown");
    assert.equal(await page.evaluate(() => document.activeElement.matches(".line")), true);
    await page.goto(`${base}/?find=kesariya`);
    await tap(page.getByRole("button", { name: /^Add to list: ./ }).nth(1));
    await sheet.getByRole("checkbox", { name: /Road trip/ }).waitFor();
  });

  await test(126, "on a phone the question about keeping hides no tapped button, and gets small when the visitor goes on", async (v) => {
    const { page, base, tap } = v;
    await page.goto(`${base}/?my=today`);
    const likes = page.locator(".liking button");
    await likes.first().waitFor();
    // One that stands low in the window
    await likes.nth(4).evaluate((e) => scrollBy({ top: e.getBoundingClientRect().bottom - innerHeight + 130, behavior: "instant" }));
    await tap(likes.nth(4));
    const keep = page.locator(".keep");
    await keep.waitFor();
    const [top, bottom] = [await keep.evaluate((e) => e.getBoundingClientRect().top), await likes.nth(4).evaluate((e) => e.getBoundingClientRect().bottom)];
    assert(bottom <= top, `the tapped button ends at ${bottom}, the question begins at ${top}`);
    const high = await keep.evaluate((e) => e.offsetHeight);
    await looks(v, "the question");
    await tap(likes.nth(3));
    await page.waitForFunction((was) => document.querySelector(".keep").offsetHeight < was, high);
    await looks(v, "the small question");
    for (const name of ["Yes, keep it", "No, only for now"]) assert((await button(page, name).boundingBox()).height >= 44, name);
    assert.equal(await stored(page), null);
    await tap(button(page, "Yes, keep it"));
    assert.equal((await stored(page)).likes.length, 2);
  }, { sizes: SMALL_PHONE });

  await test(127, "a friend who opens a shared list reads what this site is and how to hear the songs", async (v) => {
    const { page, base, tap } = v;
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.copied = text; } } });
      delete Navigator.prototype.share;
    });
    await keeps(page, { likes: saved([12, 700, 1900]) });
    await page.goto(`${base}/?my=likes`);
    await tap(button(page, "Share this list"));
    await page.waitForFunction(() => window.copied);
    await page.goto(await page.evaluate(() => window.copied));
    await says(page, /^Song Next Door finds songs that go well together, without a login\. Open a song to /);
    await looks(v, "a shared list");
  });

  await test(128, "a mix of a Hindi and a Tamil song says that each language has its half, and so it is", async ({ page, base }) => {
    const row = kit.file.songs.findIndex(([, title]) => title.startsWith("Munbe Vaa"));
    await page.goto(`${base}/?my=blend#${KESARIYA}-${songAt(row).id}`);
    await says(page, "15 Hindi and 15 Tamil songs, in turns.");
    assert.equal(await page.locator(".mixed li").count(), 30);
  }, { sizes: [SIZES[0]] });
};
