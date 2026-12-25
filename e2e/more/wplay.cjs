// Browser tests 39 and 39 with a letter behind it: whole lists, and "Up next" with many songs. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, file, FULL, PLAIN, SIZES, APPLE, REASON, TUM_HI_HO, shows, says, places, unmoved, songAt, hasVideo, videoOf, lookups, covered, dealt, board, dock, upNext, more, full, openSong, playable, cardOf, agree, plays, inSight, coming } = kit;
  const on = { sites: [FULL] };

  /** The rows of every singer's songs, best known first, as on their lists */
  const by = file.singers.map(() => []);
  file.songs.forEach(([, , , singers], row) => singers.forEach((k) => by[k].push(row)));
  /** A singer with a few songs, of which some have no video */
  const one = by.findIndex((rows) => rows.length >= 6 && rows.length <= 8 && rows.filter(hasVideo).length < rows.length - 1);
  const singer = { name: file.singers[one], address: `/?${new URLSearchParams({ singer: file.singers[one] })}`, rows: by[one] };
  const able = singer.rows.filter(hasVideo).map(songAt);
  const film = (row) => file.songs[row][2];

  const button = (page, name) => page.locator(".play-all").getByRole("button", { name, exact: true });
  /** What is there from the start and must stay where it is */
  const LIST = ".board, .board h1, .board .who p, .lines li, .lines .art, .lines .name, .lines .facts, .foot";
  const names = (songs) => songs.map(({ name }) => name);
  const queued = async (page) => names(await coming(page));
  const open = (page) => dock(page).getByRole("button", { name: "Up next" });
  const end = (page) => page.evaluate(() => window.tube.end());
  /** The songs in the list that say "Playing now" */
  const marked = (page) => page.locator(".lines li").filter({ hasText: "Playing now" }).locator(".name").allInnerTexts();
  const focus = (page) => page.evaluate(() => document.activeElement.textContent);
  /** The button in "Up next" that has the reading position, and its song */
  const stands = (page) => page.evaluate(() => [document.activeElement.ariaLabel, document.activeElement.closest("li")?.querySelector(".name").textContent]);

  await test(39, "a whole list plays in its order after the notice, without the songs that have no video, says which song plays, and nothing moves", async ({ page, calls, tubes, tap, base }) => {
    let come;
    await page.route("**/data/videos.json", async (route) => {
      await new Promise((done) => { come = done; });
      await route.continue();
    });
    await page.goto(base + singer.address);
    await shows(page, `Songs by ${singer.name}`);
    await page.evaluate(() => document.fonts.ready);
    while (!come) await sleep(20);
    const before = await places(page, LIST);
    assert.equal(await page.locator(".play-all button").count(), 0, "we cannot know yet if there is something to play");
    come();
    await button(page, "Play all").waitFor();
    await says(page, `Plays ${able.length} of the ${singer.rows.length} songs`);
    unmoved(before, await places(page, LIST));

    // The notice comes first, and speaks of the list. "Not now" leaves everything as it was.
    await tap(button(page, "Play all"));
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    assert.deepEqual(await dock(page).locator(".answers button").allInnerTexts(), ["Play, and keep going", "Play only these songs", "Not now"]);
    assert.deepEqual([tubes, await marked(page)], [[], []]);
    await tap(dock(page).getByRole("button", { name: "Not now" }));
    assert.deepEqual([await dock(page).count(), await focus(page)], [0, "Play all"]);
    await tap(button(page, "Play all"));
    await tap(dock(page).getByRole("button", { name: "Play only these songs" }));
    await plays(page, able[0]);
    await tap(open(page));
    await upNext(page).getByRole("heading", { name: `From: Songs by ${singer.name}`, exact: true }).waitFor();
    assert.deepEqual(await coming(page), names(able.slice(1)).map((name) => ({ name, why: "" })));

    for (const song of able.slice(1)) {
      await end(page);
      await plays(page, song);
      await dock(page).getByRole("status").filter({ hasText: `Now playing: ${song.name}` }).waitFor();
      assert.deepEqual(await marked(page), [song.name]);
      unmoved(before, await places(page, LIST));
    }
    // They wanted only these songs.
    await end(page);
    await dock(page).getByRole("alert").filter({ hasText: "That was the last song." }).waitFor();
    assert.deepEqual([await page.evaluate(() => window.played), await marked(page)], [able.map(({ id }) => videoOf(id)), []]);
    await inSight(page, "after a whole list");
    assert.equal(await page.evaluate(() => window.tubes), 1);
    assert.deepEqual(calls, [], "Apple was asked");
  }, on);

  await test("39b", "Shuffle mixes the list, our picks follow only if they may, and nothing from Apple is there meanwhile", async ({ page, calls, tap, base }) => {
    await page.goto(base + singer.address);
    await button(page, "Shuffle").waitFor();
    await page.evaluate(() => { Math.random = () => 0.99; }); // this draws the last one each time
    await tap(button(page, "Shuffle"));
    await agree(page, tap);
    const drawn = [...able].reverse();
    await plays(page, drawn[0]);
    await tap(open(page));
    assert.deepEqual(await queued(page), names(drawn.slice(1)));
    // Another song on screen while the list plays: no cover, no clip, no badge.
    await page.locator(".lines a").first().dispatchEvent("click");
    await shows(page, songAt(singer.rows[0]).name);
    await dealt(page);
    assert.deepEqual([await page.locator(APPLE).count(), lookups(calls)], [0, []]);
    await page.goBack();
    await shows(page, `Songs by ${singer.name}`);
    assert.deepEqual(await marked(page), [drawn[0].name]);
    for (const song of drawn.slice(1)) {
      await end(page);
      await plays(page, song);
    }
    await tap(open(page));
    await upNext(page).locator("li").first().waitFor();
    const [next, ...others] = await coming(page);
    assert.equal(await upNext(page).getByRole("heading", { name: /^From:/ }).count(), 0);
    for (const { why } of [next, ...others]) assert.match(why, REASON);
    await end(page);
    await page.waitForFunction((n) => window.played.length > n, drawn.length);
    assert.equal(await dock(page).locator(".line .name").innerText(), next.name);
    // Closing the dock brings Apple's parts back.
    await page.keyboard.press("Escape");
    await page.locator(".lines a").first().dispatchEvent("click");
    await dealt(page);
    await dock(page).getByRole("button", { name: "Close" }).dispatchEvent("click");
    await covered(page);
  }, on);

  await test("39c", "what the visitor had added goes on after the list, another list takes the place of the first, and Repeat repeats the list", async ({ page, tap, base }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    const here = file.songs.findIndex(([id]) => id === TUM_HI_HO);
    // In neither of the two lists: a song that is in a list plays with it, not once more after it. Chance may deal five that are.
    const alone = (row) => film(row) !== film(here) && !file.songs[row][3].includes(file.singers.indexOf("Arijit Singh"));
    while (!(await playable(page)).some(alone)) {
      const seen = await dealt(page);
      await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
      await dealt(page, seen);
    }
    const added = songAt((await playable(page)).find(alone));
    await cardOf(page, added.row).getByRole("button", { name: "Add to queue" }).dispatchEvent("click");
    const all = (name) => page.locator(".lines .name", { hasText: name }).first().waitFor();
    // First the long list of the singer, then the short one of the film.
    await board(page).getByRole("link", { name: "Arijit Singh" }).dispatchEvent("click");
    await shows(page, "Songs by Arijit Singh");
    await tap(button(page, "Play all"));
    await tap(open(page));
    assert.deepEqual(await upNext(page).locator("h3").allInnerTexts(), ["From: Songs by Arijit Singh"]);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    await board(page).getByRole("link", { name: "Aashiqui 2" }).dispatchEvent("click");
    await shows(page, "Songs from Aashiqui 2");
    await all("Tum Hi Ho");
    const songs = file.songs.map((_, row) => row).filter((row) => film(row) === film(here) && hasVideo(row)).map(songAt);
    await tap(button(page, "Play all"));
    await plays(page, songs[0]);
    await tap(open(page));
    assert.deepEqual(await upNext(page).locator("h3").allInnerTexts(), ["From: Songs from Aashiqui 2"]);
    assert.deepEqual(await coming(page), [...songs.slice(1).map(({ name }) => ({ name, why: "" })), { name: added.name, why: "Added by you" }]);
    await tap(upNext(page).getByRole("button", { name: "Repeat: off" }));
    for (const song of [...songs.slice(1), added, songs[0]]) {
      await end(page);
      await plays(page, song);
    }
    assert.deepEqual(await queued(page), names([...songs.slice(1), added]));
  }, on);

  await test("39d", "with 200 songs Up next draws 30 and Show more brings others; Down, Clear and Undo", async (v) => {
    const { page, size, tap, base } = v;
    const hindi = file.songs.map((_, row) => row).filter((row) => file.songs[row][5] === "hi");
    const songs = hindi.filter(hasVideo).slice(0, 200).map(songAt);
    await page.goto(`${base}/?language=Hindi`);
    await says(page, `Plays 200 of the ${hindi.length.toLocaleString("en-IN")} songs`);
    await fine(v, "a list that can be played");
    await tap(button(page, "Play all"));
    await agree(page, tap);
    await plays(page, songs[0]);
    await tap(open(page));
    const lines = upNext(page).locator("li");
    const show = upNext(page).getByRole("button", { name: "Show more" });
    await lines.nth(29).waitFor();
    assert.equal(await lines.count(), 30);
    await fine(v, "Up next with a list");
    await tap(show);
    assert.equal(await lines.count(), 60);
    assert.equal(await page.evaluate(() => document.activeElement.querySelector(".name")?.textContent), songs[31].name, "the reading position is not at the first new song");
    assert.deepEqual(await queued(page), names(songs.slice(1, 61)));
    await inSight(page, "Up next with 60 songs");
    const [above, under] = await Promise.all([upNext(page).boundingBox(), dock(page).boundingBox()]);
    assert(above.y >= 0 && above.y + above.height <= under.y, `"Up next" does not end above the dock at ${size.width}`);

    // The last song that is drawn moves down: it stays in sight, and the reading position with it.
    await tap(lines.nth(59).getByRole("button", { name: "Down" }));
    assert.deepEqual(await stands(page), ["Down", songs[60].name]);
    assert.deepEqual((await queued(page)).slice(58), names([songs[59], songs[61], songs[60]]));
    await tap(lines.first().getByRole("button", { name: "Down" }));
    assert.deepEqual(await stands(page), ["Down", songs[1].name]);
    assert.deepEqual((await queued(page)).slice(0, 3), names([songs[2], songs[1], songs[3]]));

    const before = await queued(page);
    await tap(upNext(page).getByRole("button", { name: "Clear" }));
    await upNext(page).locator("li .why").nth(4).waitFor(); // they said "keep going", so ours follow
    assert.deepEqual([await lines.count(), await focus(page)], [5, "Undo"]);
    await tap(upNext(page).getByRole("button", { name: "Undo" }));
    assert.deepEqual([await queued(page), await focus(page)], [before, "Clear"]);
    assert.equal(await upNext(page).locator(".why").count(), 0);
    // One song left: "Remove" is enough.
    await tap(upNext(page).getByRole("button", { name: "Clear" }));
    await page.keyboard.press("Escape");
    await upNext(page).waitFor({ state: "detached" });
    await tap(more(dock(page))); // the panel of the song itself still opens above the dock
    await inSight(page, "the panel after a list");
  }, on);

  await test("39e", "a site without full songs has no button for a whole list, and no empty room for one", async ({ page, base }) => {
    await page.goto(base + singer.address);
    await shows(page, `Songs by ${singer.name}`);
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator(".play-all").count(), 0);
    assert.equal(await page.getByRole("button", { name: /play|shuffle/i }).count(), 0);
    const [head, list] = await Promise.all([page.locator(".board").boundingBox(), page.locator(".lines").boundingBox()]);
    assert.equal(head.y + head.height, list.y);
  }, { sites: [PLAIN], sizes: [SIZES[0]] });
};
