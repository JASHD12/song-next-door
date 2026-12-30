// Browser tests 35b and 35bb to 35bf: "Your songs", "Liked songs", "History", and the row on the start view.
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync, mkdtempSync } = require("node:fs");
const os = require("node:os");
const path = require("node:path");

module.exports = async (kit) => {
  const { test, fine, title, shows, places, unmoved, ready, here, sleep, file, songPages, SIZES, BOTH, FULL } = kit;
  const KEY = "song-next-door";
  const NOON = Date.UTC(2026, 11, 24, 12);
  /** Songs of ours as they were kept, one a minute, the newest first. The rows are far apart, so that films and singers differ */
  const kept = (count) => Array.from({ length: count }, (_, i) => {
    const [id, name, , singers] = file.songs[i * 7];
    return { id, title: name, singer: file.singers[singers[0]] ?? "", at: NOON - i * 60_000 };
  });
  const STRANGE = { id: 5, title: "<b>Gone</b> Song", singer: "Nobody Known" };
  /** Fills the record as another visit has left it, and opens a page. */
  const visit = async (page, base, record, address) => {
    await page.goto(`${base}/terms`);
    await page.evaluate(([key, text]) => (text ? localStorage.setItem(key, text) : localStorage.clear()), [KEY, record && JSON.stringify({ agreed: 0, keep: true, small: false, may: "yes", likes: [], lately: [], lists: [], ...record })]);
    await page.goto(base + address);
    await page.locator("#title").waitFor();
  };
  const record = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const lines = (page) => page.locator(".mine > li");
  const status = (page) => page.locator(".board [role=status]");
  const waitFor = (page, text) => page.waitForFunction((t) => [...document.querySelectorAll("[role=status], [role=alert]")].some((e) => e.textContent === t), text);
  const say = (count) => (count === 1 ? "1 song" : `${count} songs, newest first`);

  await test("35b", "Liked songs and the history, with 0, 1, 30 and 500 of them; a song goes and comes back, and nothing moves", async (v) => {
    const { page, tap, base } = v;
    for (const [what, name] of [["likes", "Liked songs"], ["history", "History"]]) for (const count of [0, 1, 30, 500]) {
      const all = kept(what === "history" ? Math.min(count, 200) : count);
      // The history is one list, though the record has two. A song that goes must go from both
      const parts = what === "history" ? ["lately", "seen"] : ["likes"];
      const held = async () => {
        const mine = await record(page);
        for (const part of parts) assert.deepEqual(mine[part] ?? [], mine[parts[0]] ?? [], part);
        return mine[parts[0]] ?? [];
      };
      if (count === 30) all[8] = { ...STRANGE, at: all[8].at };
      await visit(page, base, Object.fromEntries(parts.map((part) => [part, all])), `/?my=${what}`);
      assert.equal(await title(page).innerText(), name);
      assert.equal(await page.title(), `${name} | Song Next Door`);
      if (!count) {
        assert.equal(await page.locator(".beginnings a").count() >= 6, true, "no songs to begin with");
        assert.equal(await page.getByRole("heading", { name: "Your songs" }).count(), 0);
        await fine(v, `${what}, empty`);
        continue;
      }
      await waitFor(page, say(all.length));
      assert.equal(await lines(page).count(), Math.min(24, all.length));
      assert.equal(await page.getByLabel("Search in this list").count(), all.length > 20 ? 1 : 0);
      assert.equal(await page.getByRole("button", { name: "Share this list" }).count(), what === "likes" ? 1 : 0);
      if (count === 1) {
        const button = lines(page).getByRole("button");
        await tap(button);
        await waitFor(page, "No song is left here");
        assert.deepEqual(await held(), []);
        assert.equal(await button.getAttribute("aria-label"), `Put back ${all[0].title}`);
        await tap(button);
        await waitFor(page, "1 song");
        assert.deepEqual(await held(), all);
        continue;
      }
      if (count === 30) {
        const strange = lines(page).nth(8);
        await strange.getByText("Not in our list any more").waitFor(); // it shows once the songs of the chart are there
        assert.match(await strange.innerText(), /<b>Gone<\/b> Song\s+Nobody Known\s+Not in our list any more/);
        assert.equal(await strange.locator("a").count(), 0);
        await fine(v, `${what}, light`);
        await page.emulateMedia({ colorScheme: "dark" });
        await fine(v, `${what}, dark`);
        await page.emulateMedia({ colorScheme: "light" });
        // In the middle of the list
        await lines(page).nth(14).scrollIntoViewIfNeeded();
        const [before, height] = [await places(page), await page.evaluate(() => scrollY)];
        const button = lines(page).nth(14).getByRole("button");
        await tap(button);
        await waitFor(page, say(29));
        assert.equal(await button.innerText(), "Put back");
        unmoved(before, await places(page));
        assert.equal(await page.evaluate(() => scrollY), height);
        assert.deepEqual((await held()).map((s) => s.id), all.filter((_, i) => i !== 14).map((s) => s.id));
        await tap(button);
        await waitFor(page, say(30));
        assert.deepEqual(await held(), all, "it did not go back to where it stood");
        unmoved(before, await places(page));
        // Taken out for good: the next visit does not know it any more
        await tap(button);
        await waitFor(page, say(29));
        await page.reload();
        await waitFor(page, say(29));
        assert.equal(await page.getByRole("button", { name: "Put back" }).count(), 0);
        continue;
      }
      // The whole list, 24 at a time, and the reading position goes on with the first new one
      await tap(page.getByRole("button", { name: "More songs" }));
      await page.waitForFunction(() => document.querySelectorAll(".mine > li").length === 48);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll(".mine > li")].findIndex((li) => li.contains(document.activeElement))), 24);
      // The search looks at all of them, also at those that are not on the page
      const [wanted] = all.slice(150);
      const box = page.getByLabel("Search in this list");
      await box.fill(wanted.title);
      await lines(page).filter({ hasText: wanted.title }).first().waitFor();
      await page.waitForFunction(() => / of /.test(document.querySelector(".board [role=status]").textContent));
      await box.fill("xqzxqz");
      await waitFor(page, `0 of ${all.length} songs`);
      await page.getByText("No song here fits. Try another word.").waitFor();
      await box.fill("");
      await waitFor(page, say(all.length));
    }
  });

  await test("35bb", "Back, Forward and a reload find a list of the visitor's as it was left: its songs, its place and the word in its search", async ({ page, tap, base }) => {
    const top = (id) => page.evaluate((mark) => document.getElementById(mark)?.getBoundingClientRect().top, `kept-${id}`);
    const stands = async (id, was, what) => {
      await page.waitForFunction(([mark, was]) => Math.abs((document.getElementById(mark)?.getBoundingClientRect().top ?? 1e6) - was) < 2, [`kept-${id}`, was]).catch(() => {});
      const now = await top(id);
      assert(Math.abs(now - was) < 2, `${what}: the line is at ${now}, and was at ${was}`);
    };
    for (const what of ["likes", "history"]) {
      const all = kept(120);
      await visit(page, base, what === "likes" ? { likes: all } : { lately: all, seen: all }, `/?my=${what}`);
      await lines(page).first().waitFor();
      for (const count of [48, 72]) {
        await tap(page.getByRole("button", { name: "More songs" }));
        await page.waitForFunction((n) => document.querySelectorAll(".mine > li").length === n, count);
      }
      const [song, above] = [lines(page).nth(60), all[57]];
      await song.evaluate((e) => e.scrollIntoView({ block: "center" }));
      await sleep(300); // it comes to rest
      const was = await top(above.id);
      await tap(song.locator("a"));
      await shows(page, all[60].title);
      assert.equal(await page.evaluate(() => scrollY), 0);
      await page.goBack();
      await lines(page).first().waitFor();
      assert.equal(await title(page).innerText(), what === "likes" ? "Liked songs" : "History");
      if (what === "likes") {
        await stands(above.id, was, "Back");
        await page.goForward();
        await shows(page, all[60].title);
        await page.goBack();
        await lines(page).first().waitFor();
        await stands(above.id, was, "Forward and Back");
        await page.reload();
        await lines(page).first().waitFor();
        await stands(above.id, was, "a reload");
      } else {
        // The song that was opened is the first one now. On wide windows the others have moved by one place, to the side
        assert.equal(await lines(page).first().getAttribute("id"), `kept-${all[60].id}`);
        const beside = await lines(page).evaluateAll((all) => all.filter((li) => li.getBoundingClientRect().top === all[0].getBoundingClientRect().top).length);
        if (beside === 1) await stands(above.id, was, "Back");
        else assert(Math.abs((await top(above.id)) - was) < 200, "Back led to another part of the list");
      }
      // A search in the list is still there after Back
      const word = all[80].title;
      await page.getByLabel("Search in this list").fill(word);
      await page.waitForFunction(() => / of /.test(document.querySelector(".board [role=status]").textContent));
      await sleep(300);
      await tap(page.locator(`[id="kept-${all[80].id}"] a`));
      await shows(page, word);
      await page.goBack();
      await lines(page).first().waitFor();
      assert.equal(await page.getByLabel("Search in this list").inputValue(), word);
      assert.equal(await lines(page).first().getAttribute("id"), `kept-${all[80].id}`);
    }
    // From the overview a list begins at its head
    await page.goto(`${base}/?my=songs`);
    await tap(page.locator(".pair a").first());
    await waitFor(page, say(120)).catch(() => {});
    assert.equal(await page.evaluate(() => scrollY), 0);
  });

  await test("35bc", "a copy, everything deleted, the copy brought back: all as before. A broken and a foreign file say so", async (v) => {
    const { page, tap, base, context } = v;
    const likes = kept(30);
    const before = { likes, lately: kept(40).slice(20), lists: [{ id: 7, name: "Monsoon <i>evenings</i>", made: NOON, songs: likes.slice(3, 9) }, { id: 12, name: "Empty", made: NOON + 1, songs: [] }] };
    await visit(page, base, { ...before, agreed: 1 }, "/?my=songs");
    const texts = () => page.locator(".thing").evaluateAll((all) => all.map((a) => a.textContent.trim()));
    const houses = await texts();
    assert.match(houses[0], /^Liked songs 30 songs/);
    assert.match(houses[1], /^History 20 songs/);
    assert(houses.includes("Monsoon <i>evenings</i> 6 songs"), houses.join(" | "));
    assert(houses.includes("Empty No songs yet"));
    await fine(v, "your songs, light");
    await page.emulateMedia({ colorScheme: "dark" });
    await fine(v, "your songs, dark");
    await page.emulateMedia({ colorScheme: "light" });

    const [download] = await Promise.all([page.waitForEvent("download"), tap(page.getByRole("button", { name: "Save a copy" }))]);
    assert.match(download.suggestedFilename(), /^song-next-door-\d{4}-\d\d-\d\d\.json$/);
    const folder = mkdtempSync(path.join(os.tmpdir(), "copy-"));
    const copy = path.join(folder, "copy.json");
    await download.saveAs(copy);

    // The question can be taken back, also with the keyboard
    const remove = page.getByRole("button", { name: "Delete everything on this device" });
    await tap(remove);
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Keep everything");
    await fine(v, "the second question");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Delete everything on this device");
    assert.equal((await record(page)).likes.length, 30);
    await tap(remove);
    const second = await context.newPage();
    await second.goto(`${base}/?my=likes`);
    await lines(second).first().waitFor();
    await tap(page.getByRole("button", { name: "Delete everything", exact: true }));
    await waitFor(page, "Everything is deleted from this device.");
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.equal(await page.evaluate(() => scrollY), 0);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    // The other tab lets go of them too, and does not write them again
    await second.getByText("Nothing is here yet.").waitFor();
    await second.close({ runBeforeUnload: true });
    assert.equal(await page.evaluate(() => localStorage.length), 0, "the other tab has written");
    await page.getByText("Nothing is here yet.").waitFor();
    assert.equal(await page.getByRole("button", { name: /^(Save a copy|Delete everything)/ }).count(), 0);
    await fine(v, "your songs, empty");

    const input = page.locator('input[type="file"]');
    const text = readFileSync(copy, "utf8");
    for (const [name, content] of [["broken", text.slice(0, -40)], ["foreign", '{"likes":[{"id":1,"title":"x"}]}'], ["empty", ""], ["picture", "\u0000\ufffd\u0001"]]) {
      writeFileSync(path.join(folder, name), content);
      await input.setInputFiles(path.join(folder, name));
      await waitFor(page, "This file is not a copy of your songs, or it is broken. Nothing has changed.");
      assert.equal(await page.evaluate(() => localStorage.length), 0, name);
      await page.reload();
      await page.locator("#title").waitFor();
    }

    await input.setInputFiles(copy);
    await waitFor(page, "Your copy is back: 40 songs and 2 lists.");
    assert.equal(await page.evaluate(() => localStorage.length), 0, "kept without a yes");
    await tap(page.getByRole("button", { name: "Keep them on this device" }));
    await page.getByText("Only on this device. Nobody else sees them.").waitFor();
    const { likes: a, lately: b, lists: c } = await record(page);
    assert.deepEqual({ likes: a, lately: b, lists: c }, before);
    assert.deepEqual(await texts(), houses);
    await input.setInputFiles(copy);
    await waitFor(page, "Everything in this copy is here already.");
    assert.deepEqual((await record(page)).lists, before.lists);
  });

  await test("35bd", "the start view begins with the visitor's last songs, in the places of the examples, and nothing moves", async (v) => {
    const { page, tap, base } = v;
    const tiles = (page) => page.locator(".quick .name").allInnerTexts();
    await visit(page, base, null, "/");
    await ready(page);
    const examples = await tiles(page);
    assert.equal(examples.length, 6);

    // The songs come late. Two of the six are the visitor's own then, and all the rest stands where it was.
    let go;
    const wait = new Promise((done) => { go = done; });
    await page.route(/\/data\/\w+\/songs\.json/, async (route) => { await wait; await route.continue(); });
    await visit(page, base, { likes: kept(2) }, "/");
    const parts = "header *, main > *, .quick li, .languages li, .times li";
    await page.evaluate(() => document.fonts.ready);
    const before = await places(page, parts);
    go();
    await ready(page);
    const own = kept(2).map((s) => s.title);
    await page.waitForFunction((name) => document.querySelector(".quick .name").textContent === name, own[0]);
    unmoved(before, await places(page, parts));
    assert.deepEqual(await tiles(page), [...own, ...examples.filter((name) => !own.includes(name))].slice(0, 6));
    await fine(v, "start with two songs of the visitor's own");

    // Six of them: then all are, and the heading says so.
    await visit(page, base, { likes: kept(7) }, "/");
    await page.getByRole("heading", { name: "Your last songs" }).waitFor();
    assert.deepEqual(await tiles(page), kept(6).map((s) => s.title));
    await tap(page.locator(".nav").getByRole("link", { name: "Your songs" }));
    await shows(page, "Your songs");
    assert.equal(await here(page), "/?my=songs");

    // A new list gets a page of its own. Without a name it is called "My list".
    await page.getByLabel("Name of a new list").fill("Rain");
    await tap(page.getByRole("button", { name: "Make it" }));
    await shows(page, "Rain");
    assert.match(await here(page), /^\/\?my=list-\d+$/);
    await page.goBack();
    await shows(page, "Your songs");
    await page.locator(".thing", { hasText: "Rain" }).waitFor();
    assert.equal((await record(page)).lists[0].name, "Rain");
    await page.getByLabel("Name of a new list").fill("Rain");
    await page.keyboard.press("Enter");
    await shows(page, "Rain 2"); // no two lists look the same
  });

  await test("35be", "these pages speak of playing only on a site with full songs", async ({ page, base }) => {
    const on = base === FULL.base;
    for (const songs of [{}, { likes: kept(3), lately: kept(3) }]) for (const what of ["songs", "likes", "lately"]) {
      await visit(page, base, songs, `/?my=${what}`);
      const words = await page.locator("main").innerText();
      if (!on) assert.doesNotMatch(words, /\bplay|YouTube|queue/i);
      if (what === "lately") assert.equal(await title(page).innerText(), "History"); // its old address
    }
  }, { sizes: [SIZES[0]], sites: BOTH });

  await test("35bf", "while a song plays, deleting everything closes the player for good", async (v) => {
    const { page, tap, base } = v;
    await visit(page, base, { likes: kept(3) }, "/?my=likes");
    await kit.openSong(v);
    await tap(kit.full(kit.board(page)));
    await kit.agree(page, tap);
    await kit.dock(page).locator("iframe").waitFor();
    await tap(page.locator(".yours"));
    await shows(page, "Your songs");
    assert.equal(await kit.dock(page).count(), 1);
    await tap(page.getByRole("button", { name: "Delete everything on this device" }));
    await tap(page.getByRole("button", { name: "Delete everything", exact: true }));
    await waitFor(page, "Everything that we kept is deleted from this device. What YouTube has stored you can only delete in the settings of your browser.");
    assert.equal(await kit.dock(page).count(), 0);
    await sleep(500);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await page.reload();
    await page.getByText("Nothing is here yet.").waitFor();
  }, { sites: [FULL] });

  await test("35bg", "deleting everything also forgets the last finds of the search box", async ({ page, base, tap }) => {
    const box = kit.search(page);
    await visit(page, base, { likes: kept(3) }, "/");
    await ready(page);
    await box.fill("kesariya");
    await tap(kit.results(page).first());
    await shows(page, "Kesariya");
    await tap(box);
    await page.locator(".before").getByText("Kesariya").waitFor();
    await tap(page.locator(".yours"));
    await shows(page, "Your songs");
    await tap(page.getByRole("button", { name: "Delete everything on this device" }));
    await tap(page.getByRole("button", { name: "Delete everything", exact: true }));
    await waitFor(page, "Everything is deleted from this device.");
    await tap(box);
    await page.locator(".before").getByText("Ask for a song", { exact: true }).waitFor();
    // Only the ways to the song finder and to the assistant stand there, which are there for everybody.
    assert.equal(await page.locator(".before #found-before").count(), 0);
    assert.deepEqual(await page.locator(".before .name").allInnerTexts(), ["Song finder", "Ask for a song"]);
    await box.fill("kesariya");
    await kit.results(page).first().waitFor(); // it still finds
  }, { sizes: [SIZES[0]] });
};
