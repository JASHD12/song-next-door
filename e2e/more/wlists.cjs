// Browser tests 36 and 36 with a letter behind it: the visitor's own lists. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

/** The record on the device as if the visitor had kept these lists before: see mine.ts. It is only written if there is none. */
const kept = (context, lists, more = {}) => context.addInitScript((record) => {
  if (!localStorage.getItem("song-next-door")) localStorage.setItem("song-next-door", record);
}, JSON.stringify({ may: "yes", ...more, lists: lists.map(({ id, name, songs }, i) => ({ id, name, made: 1000 + i, songs: songs.map((song, k) => ({ singer: "", at: 1000 + k, ...song })) })) }));
const names = (page) => page.locator(".own .lines .name").allTextContents();
const button = (part, name) => part.getByRole("button", { name, exact: true });
/** The button with this word for the song in this place, from 0 */
const move = (page, word, at) => button(page.locator(".sorting li").nth(at), word);
/** The button or text that has the reading position */
const focused = (page) => page.evaluate(() => document.activeElement?.id);
const topOf = (locator) => locator.evaluate((e) => e.getBoundingClientRect().top);
const said = (page) => page.locator(".own > .unseen[role=status]").textContent();

module.exports = async (kit) => {
  const { test, title, says, dealt, cards, panel, more, shows, here, fine, songAt, TUM_HI_HO, BOTH, SIZES } = kit;

  await test(36, "a list made from a card gets three songs, is sorted and renamed, and is the same after the page was loaded again", async (v) => {
    const { page, tap, base } = v;
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const card = (at) => cards(page).nth(at);
    const songs = await cards(page).locator("h3").allTextContents();
    const sheet = panel(page);
    const row = (name) => sheet.getByRole("checkbox", { name });

    // The first list: its name is asked for, and the song is in it at once.
    await tap(more(card(0)));
    await tap(button(sheet, "New list"));
    const field = sheet.getByRole("textbox", { name: "Name of the new list" });
    assert(await field.evaluate((e) => e === document.activeElement), "the reading position is in the field");
    await field.fill("  Road \t trip ");
    await field.press("Enter");
    assert.equal(await row("Road trip").getAttribute("aria-checked"), "true");
    assert.match(await row("Road trip").textContent(), /Added$/);
    // Not by the colour alone: there is a tick in the box.
    const tick = await row("Road trip").locator(".box").evaluate((e) => getComputedStyle(e, "::after").width);
    assert(parseFloat(tick) > 15, `the tick is ${tick} wide`);
    await sheet.locator("[role=status]", { hasText: "Added to the new list Road trip." }).waitFor({ state: "attached" });
    const id = Number((await focused(page)).replace("into-", ""));
    assert(id > 0, "the reading position is at the new list");
    await tap(button(sheet, "Close"));
    // What was tapped counts at once, whatever the answer to the question is. It comes with the first thing worth keeping.
    const yes = button(page, "Yes, keep it");
    await tap(yes);
    assert.equal(await yes.count(), 0);

    for (const at of [1, 2]) {
      await tap(more(card(at)));
      assert.equal(await row("Road trip").getAttribute("aria-checked"), "false");
      await tap(row("Road trip"));
      await tap(button(sheet, "Close"));
    }
    // A second tap takes the song out, a third one adds it again.
    await tap(more(card(1)));
    for (const [checked, word] of [["false", "Taken out"], ["true", "Added"]]) {
      await tap(row("Road trip"));
      assert.equal(await row("Road trip").getAttribute("aria-checked"), checked);
      assert.match(await row("Road trip").textContent(), new RegExp(`${word}$`));
    }
    await row("Road trip").getByText("3 songs").waitFor(); // a moment later the number is back
    await tap(button(sheet, "Close"));

    await page.goto(`${base}/?my=list-${id}`);
    await shows(page, "Road trip");
    const [a, b, c] = [songs[0], songs[2], songs[1]];
    assert.deepEqual(await names(page), [a, b, c]);
    await says(page, "3 songs");

    if (v.size.width < 600) await page.evaluate(() => { document.documentElement.style.overflowAnchor = "none"; }); // as in browsers that do not hold the page still by themselves
    // Two taps on the same button move one song by two places. The button stays under the finger, and is off at the end.
    await tap(button(page, "Edit"));
    assert.equal(await move(page, "Up", 0).getAttribute("aria-disabled"), "true");
    await move(page, "Down", 0).scrollIntoViewIfNeeded();
    const top = await topOf(move(page, "Down", 0));
    const button0 = await move(page, "Down", 0).getAttribute("id");
    for (const [at, order] of [[1, [b, a, c]], [2, [b, c, a]]]) {
      await tap(page.locator(`[id="${button0}"]`));
      assert.deepEqual(await names(page), order);
      assert.equal(await focused(page), button0);
      const now = await topOf(page.locator(`[id="${button0}"]`));
      const stuck = await page.evaluate(() => scrollY === 0 || Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight);
      assert(Math.abs(now - top) < 1 || stuck, `the button was at ${top} and is at ${now}`);
      assert.equal(await said(page), `${a} is number ${at + 1} now.`);
    }
    assert.equal(await page.locator(`[id="${button0}"]`).getAttribute("aria-disabled"), "true");
    await tap(move(page, "Up", 1));
    assert.deepEqual(await names(page), [c, b, a]);

    await tap(button(page, "Rename"));
    const name = page.getByRole("textbox", { name: "Name of the list" });
    assert.equal(await name.inputValue(), "Road trip");
    await name.fill("Slow songs");
    await tap(button(page, "Save"));
    await shows(page, "Slow songs");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Rename");
    await tap(button(page, "Done"));
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Edit");
    assert.match(await page.title(), /^Slow songs \| /);

    await page.reload();
    await shows(page, "Slow songs");
    assert.deepEqual(await names(page), [c, b, a]);
    // A song of the list leads to its page, and Back leads to the list.
    await tap(page.locator(".own .lines a").first());
    await shows(page, c);
    await page.goBack();
    await shows(page, "Slow songs");
  }, { sites: BOTH });

  await test("36b", "Remove and Delete keep the reading position, the list asks before it goes, and a list that is not here says so", async ({ page, tap, base, context }) => {
    const songs = [0, 5, 9, 14].map(songAt).map(({ id, name, singer }) => ({ id, title: name, singer }));
    // This one is not on the site (any more). Its name is that of the day when it was kept.
    songs.splice(2, 0, { id: 12345, title: "Gone <i>song</i>", singer: "Somebody" });
    await kept(context, [{ id: 7, name: "Five", songs }]);
    await page.goto(`${base}/?my=songs`);
    await page.goto(`${base}/?my=list-7`);
    await shows(page, "Five");
    const all = songs.map((song) => song.title);
    assert.deepEqual(await names(page), all);
    await page.getByText("not on this site now").waitFor();
    assert.equal(await page.locator(".own .lines a").count(), 4);

    await tap(button(page, "Edit"));
    await tap(move(page, "Up", 2)); // the one that is gone can be moved too
    assert.deepEqual(await names(page), [all[0], all[2], all[1], all[3], all[4]]);
    await tap(move(page, "Remove", 1));
    assert.deepEqual(await names(page), [all[0], all[1], all[3], all[4]]);
    assert.equal(await focused(page), `Remove-${songs[1].id}`); // the song that is now in this place
    assert.equal(await said(page), `${all[2]} is out of this list.`);
    await tap(move(page, "Remove", 3));
    assert.equal(await focused(page), `Remove-${songs[3].id}`); // it was the last one: the one before
    for (let left = 3; left; left--) await page.keyboard.press("Enter");
    assert.equal(await focused(page), "empty");
    await page.getByText("This list is empty.").waitFor();
    await tap(button(page, "Find a song"));
    assert.equal(await focused(page), "q");

    for (const no of [() => tap(button(page, "Keep it")), () => page.keyboard.press("Escape")]) {
      await tap(button(page, "Delete this list"));
      assert.equal(await focused(page), "sure");
      await page.getByText("Delete Five from this device? There is no way back.").waitFor();
      await no();
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Delete this list");
      assert.equal(await page.locator("#sure").count(), 0);
    }
    await tap(button(page, "Delete this list"));
    await tap(button(page, "Delete"));
    await page.waitForFunction(() => location.search === "?my=songs");
    await page.goBack(); // not to the list that is gone
    assert.equal(await here(page), "/?my=songs");
    await page.goto(`${base}/?my=list-7`);
    await shows(page, "This list is not here");
    await tap(page.locator(".notice a"));
    await page.waitForFunction(() => location.search === "?my=songs");
  });

  await test("36c", "every name is shown as text and fits, also on the narrowest phone, in light and in dark", async (v) => {
    const { page, tap, base, context } = v;
    const loud = "<b>Loud</b> & <img src=x onerror=alert(1)>";
    const tamil = "நெஞ்சுக்குள் பெய்திடும் மாமழை பாடல்கள்";
    const long = "W".repeat(80);
    const songs = [{ id: songAt(3).id, title: songAt(3).name }];
    await kept(context, [{ id: 1, name: tamil, songs }, { id: 2, name: long, songs }]);
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const sheet = panel(page);
    await tap(more(cards(page).first()));
    for (const [typed, name] of [[loud, loud], ["", "My list"], ["My  list", "My list 2"]]) {
      await tap(button(sheet, "New list"));
      await sheet.getByRole("textbox").fill(typed);
      await tap(button(sheet, "Make list"));
      await sheet.getByRole("checkbox", { name, checked: true }).first().waitFor();
    }
    const shown = await sheet.locator(".into bdi").allTextContents();
    assert.deepEqual([...shown].sort(), [loud, "My list", "My list 2", tamil, long].sort());
    assert.equal(await page.locator(".into :is(b, img)").count(), 0);
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, "the panel with lists");
    }
    const id = (await sheet.getByRole("checkbox", { name: loud }).getAttribute("id")).replace("into-", "");
    for (const [list, name] of [[id, loud], [1, tamil], [2, long]]) {
      await page.goto(`${base}/?my=list-${list}`);
      await shows(page, name);
      assert.equal(await title(page).locator(":not(bdi)").count(), 0);
      assert.equal(await page.title(), `${name} | Song Next Door`);
      await tap(button(page, "Edit"));
      await tap(button(page, "Delete this list"));
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await fine(v, `the list ${name}`);
      }
      const out = await title(page).evaluate((h) => h.getBoundingClientRect().right > h.closest(".wall").getBoundingClientRect().right);
      assert(!out, `${name} leaves its wall`);
    }
  }, { sizes: [{ width: 320, height: 640 }, SIZES[1]] });

  await test("36d", "a list with 500 songs opens at once, and takes no more", async ({ page, tap, base, context }) => {
    const song = (row) => ({ id: songAt(row).id, title: songAt(row).name });
    await kept(context, [{ id: 5, name: "All of them", songs: Array.from({ length: 500 }, (_, i) => song(i * 2)) }, { id: 6, name: "One", songs: [song(1)] }]);
    await page.goto(`${base}/?my=list-6`);
    await shows(page, "One");
    // As the way there on "Your songs" does it. Measured in the page, up to the moment when the lines can be seen
    const took = await page.evaluate(async () => {
      const start = performance.now();
      history.pushState(null, "", "/?my=list-5");
      dispatchEvent(new PopStateEvent("popstate"));
      while (document.querySelectorAll(".own .lines li").length < 500) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now() - start;
    });
    assert(took < 1000, `it took ${took} milliseconds`);
    await page.getByText("This list is full. It has room for 500 songs.").waitFor();
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    const free = await cards(page).locator("h3").evaluateAll((all) => all.map((h) => Number(h.id.replace("song-", ""))).findIndex((row) => row % 2 || row >= 1000));
    if (free < 0) return; // each of the five songs is in the list
    await tap(more(cards(page).nth(free)));
    const list = panel(page).getByRole("checkbox", { name: "All of them" });
    await tap(list);
    assert.equal(await list.getAttribute("aria-checked"), "false");
    assert.match(await list.textContent(), /Full$/);
  });

  await test("36e", "an own list plays in its order, Up next says its name, the song that plays is marked, and sorting goes on beside the player", async (v) => {
    const { page, tap, base, context } = v;
    const rows = kit.file.songs.map((_, row) => row).filter(kit.hasVideo).slice(4, 7);
    const songs = rows.map(songAt);
    await kept(context, [{ id: 7, name: "Evening & <i>tea</i>", songs: [...songs.map(({ id, name }) => ({ id, title: name })), { id: 12345, title: "Gone" }] }]);
    await page.goto(`${base}/?my=list-7`);
    await tap(button(page, "Play all"));
    await tap(kit.dock(page).getByRole("button", { name: "Play only these songs" }));
    await kit.plays(page, songs[0]);
    const marked = () => page.locator(".own .lines li").filter({ hasText: "Playing now" }).locator(".name").allTextContents();
    assert.deepEqual(await marked(), [songs[0].name]);
    await page.evaluate(() => window.tube.end());
    await kit.plays(page, songs[1]);
    assert.deepEqual(await marked(), [songs[1].name]);
    await tap(kit.dock(page).getByRole("button", { name: "Up next" }));
    await kit.upNext(page).getByRole("heading", { name: "From: Evening & <i>tea</i>", exact: true }).waitFor();
    assert.deepEqual((await kit.coming(page)).map(({ name }) => name), [songs[2].name]);
    await tap(button(kit.upNext(page), "Close"));

    await tap(button(page, "Edit"));
    await tap(move(page, "Up", 1));
    assert.deepEqual(await names(page), [songs[1].name, songs[0].name, songs[2].name, "Gone"]);
    assert.deepEqual(await marked(), [songs[1].name]);
    await fine(v, "a list while a song plays");
  }, { sites: [kit.FULL] });
};
