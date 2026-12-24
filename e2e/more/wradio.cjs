// Browser tests 41 and 41 with a letter behind it: the radio. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, file, sleep, FULL, PLAIN, SIZES, REASON, TUM_HI_HO, KESARIYA, shows, songAt, hasVideo, videoOf, dealt, board, dock, upNext, more, panel, full, openSong, playable, cardOf, plays, inSight, coming, lookups } = kit;
  const on = { sites: [FULL] };
  /** The rows of the songs, by their video */
  const rows = new Map(file.songs.map(([id], row) => [videoOf(id), row]));
  const tum = file.songs.findIndex(([id]) => id === TUM_HI_HO);
  /** What a song in songs.json is: its number, title, film, singers, year and language */
  const facts = (row) => { const [, name, film, singers, year, language] = file.songs[row]; return { row, name, film, singers, year, language }; };

  const radio = (part) => part.getByRole("button", { name: "Radio", exact: true });
  const open = (page) => dock(page).getByRole("button", { name: "Up next" });
  const onAir = (page, name) => upNext(page).getByText(`Radio: ${name}`, { exact: true });
  const theSwitch = (page) => upNext(page).getByRole("switch", { name: "Keep playing similar songs" });
  const played = (page) => page.evaluate(() => window.played ?? []);
  /** The song in the dock after so many */
  const nth = async (page, n) => {
    await page.waitForFunction((n) => window.played?.length === n && window.tube.video === window.played.at(-1), n);
    return facts(rows.get((await played(page)).at(-1)));
  };
  /** The song comes to its end. Returns the one that follows by itself. */
  const goesOn = async (page) => {
    const n = (await played(page)).length;
    await page.evaluate(() => window.tube.end());
    return nth(page, n + 1);
  };
  /** A card whose song has a video, and is not this one. Chance may deal five without one. */
  const cardBut = async (page, not) => {
    for (;;) {
      const row = (await playable(page)).find((row) => row !== not);
      if (row !== undefined) return row;
      const seen = await dealt(page);
      await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
      await dealt(page, seen);
    }
  };
  /** Starts the radio of the song on screen, from its sheet */
  const start = async (page, tap) => {
    await tap(more(board(page)));
    await tap(radio(panel(page)));
  };

  await test(41, "a radio asks first, then plays 15 songs by itself, near its song and each with a true reason, and ends when something else plays", async (v) => {
    const { page, calls, tubes, tap, base } = v;
    await openSong(v);
    await tap(more(board(page)));
    await radio(panel(page)).waitFor();
    await fine(v, "the sheet with a radio");
    await tap(radio(panel(page)));
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    assert.deepEqual([await dock(page).locator(".answers button").allInnerTexts(), tubes], [["Play the radio", "Not now"], []]);
    // "Not now" leaves everything as it was, also the reading position.
    await tap(dock(page).getByRole("button", { name: "Not now" }));
    assert.deepEqual([await dock(page).count(), await more(board(page)).evaluate((b) => b === document.activeElement)], [0, true]);
    await dealt(page);
    await start(page, tap);
    const asked = lookups(calls).length;
    await tap(dock(page).getByRole("button", { name: "Play the radio" }));
    await plays(page, songAt(tum));

    // The switch was never touched, and still it goes on.
    assert.equal(await page.evaluate(() => JSON.parse(localStorage["song-next-door"]).keep), false);
    await tap(open(page));
    await onAir(page, "Tum Hi Ho").waitFor();
    assert.equal(await theSwitch(page).count(), 0);
    await fine(v, "Up next with a radio");
    await inSight(page, "Up next with a radio");
    const heard = [facts(tum)];
    while (heard.length < 16) {
      await upNext(page).locator("li").first().waitFor();
      const [next] = await coming(page);
      const song = await goesOn(page);
      assert.equal(song.name, next.name);
      assert.match(next.why, REASON);
      // A reason that names a song names one that was heard here.
      const named = /^Often played with (.+)$/.exec(next.why)?.[1];
      if (named) assert(heard.some(({ name }) => name === named), `"${next.why}", but that was not heard`);
      heard.push(song);
    }
    assert.equal(new Set(heard.map(({ row }) => row)).size, 16);
    for (const { row, name, language, year } of heard) assert(hasVideo(row) && language === "hi" && Math.abs(year - 2013) <= 15, `${name} (${year}, ${language}) is not near Tum Hi Ho`);
    for (let i = 0; i + 5 <= heard.length; i++) {
      const singers = heard.slice(i, i + 5).map((song) => song.singers[0]);
      assert(singers.every((k) => singers.filter((other) => other === k).length < 3), `three of five by one singer: ${heard.slice(i, i + 5).map(({ name }) => name)}`);
    }
    assert.equal(lookups(calls).length, asked, "Apple was asked while the dock was open");

    // The visitor plays something else: then the switch is back, and it is off.
    await page.keyboard.press("Escape");
    const other = await cardBut(page, heard.at(-1).row);
    await tap(full(cardOf(page, other)));
    await plays(page, songAt(other));
    await tap(open(page));
    await theSwitch(page).waitFor();
    assert.deepEqual([await theSwitch(page).getAttribute("aria-checked"), await onAir(page, "Tum Hi Ho").count(), await coming(page)], ["false", 0, []]);
  }, on);

  await test("41b", "a quick Next gives that singer and that film a rest, a like brings songs that go with it, and closing the dock ends the radio", async (v) => {
    const { page, tap } = v;
    await openSong(v);
    await start(page, tap);
    await tap(dock(page).getByRole("button", { name: "Play the radio" }));
    await plays(page, songAt(tum));
    await tap(open(page));
    await upNext(page).locator("li").nth(4).waitFor();
    await goesOn(page);
    // Within 30 seconds: not this one.
    await dock(page).getByRole("status").filter({ hasText: "Now playing:" }).waitFor();
    const no = facts(rows.get((await played(page)).at(-1)));
    await page.evaluate(() => { window.tube.at = 10; });
    await tap(dock(page).getByRole("button", { name: "Next", exact: true }));
    const four = [await nth(page, 3)];
    while (four.length < 4) four.push(await goesOn(page));
    assert.deepEqual(four.filter(({ singers, film }) => singers[0] === no.singers[0] || (film >= 0 && film === no.film)).map(({ name }) => name), [], `after ${no.name}`);

    // A like on a card counts at once.
    await page.keyboard.press("Escape");
    const like = songAt(await cardBut(page, no.row));
    const before = await played(page);
    await cardOf(page, like.row).getByRole("button", { name: "Like" }).dispatchEvent("click");
    await tap(open(page));
    await upNext(page).locator(".why").filter({ hasText: like.name }).first().waitFor();
    assert.deepEqual(await played(page), before, "the song that was on did not play on");

    await tap(dock(page).getByRole("button", { name: "Close" }));
    await dock(page).waitFor({ state: "detached" });
    await tap(full(board(page)));
    await plays(page, songAt(tum));
    await tap(open(page));
    await theSwitch(page).waitFor();
    assert.equal(await onAir(page, "Tum Hi Ho").count(), 0);
  }, on);

  await test("41c", "a radio also begins at the top of a singer's and a film's songs. If one of them is on, it plays on", async (v) => {
    const { page, size, tap, base } = v;
    await page.goto(`${base}/?singer=Arijit+Singh`);
    await shows(page, "Songs by Arijit Singh");
    const top = page.locator(".play-all");
    await radio(top).waitFor();
    await fine(v, "a list with a radio");
    const heights = await top.locator("button").evaluateAll((all) => all.map((b) => b.getBoundingClientRect().y));
    assert.equal(new Set(heights).size, 1, `the three buttons do not stand in one row at ${size.width}`);
    const arijit = file.singers.indexOf("Arijit Singh");
    const his = file.songs.map((_, row) => facts(row)).filter(({ row, singers }) => singers.includes(arijit) && hasVideo(row));
    await tap(radio(top));
    await tap(dock(page).getByRole("button", { name: "Play the radio" }));
    const heard = [await nth(page, 1)];
    assert(his.slice(0, 3).some(({ row }) => row === heard[0].row), `${heard[0].name} is none of the best-known three`);
    await tap(open(page));
    await onAir(page, "Arijit Singh").waitFor();
    while (heard.length < 6) {
      await upNext(page).locator("li").first().waitFor();
      heard.push(await goesOn(page));
    }
    assert.deepEqual(heard.map(({ singers }) => singers.includes(arijit)).filter((_, i) => i % 2 === 0), [true, true, true]);

    // The film: one of its songs plays first, then its radio begins.
    await openSong(v);
    await tap(full(board(page)));
    await plays(page, songAt(tum));
    await board(page).getByRole("link", { name: "Aashiqui 2" }).dispatchEvent("click");
    await shows(page, "Songs from Aashiqui 2");
    const before = await played(page);
    await tap(radio(top));
    await onAir(page, "Aashiqui 2").waitFor(); // it opens by itself: nothing else would show that something has changed
    assert.equal(await page.evaluate(() => document.activeElement.id), "queue");
    await upNext(page).locator("li").nth(4).waitFor();
    assert.deepEqual(await played(page), before);
    const film = file.songs[tum][2];
    const next = [await goesOn(page), await goesOn(page)];
    assert(next.some((song) => song.film === film), "no song from the film among the next two");
  }, on);

  await test("41d", "no radio for a song without a video", async (v) => {
    const { page, tap, base } = v;
    const none = file.songs.findIndex((_, row) => !hasVideo(row));
    await page.goto(`${base}/?song=${file.songs[none][0]}`);
    await shows(page, songAt(none).name);
    await dealt(page);
    await page.locator(".card button:not([aria-haspopup])", { hasText: "Full song" }).first().waitFor(); // the list of videos is there
    await tap(more(board(page)));
    await panel(page).waitFor();
    assert.equal(await radio(page).count(), 0);
  }, { ...on, sizes: [SIZES[0]] });

  await test("41e", "a site without full songs has no radio", async (v) => {
    const { page, tap, base } = v;
    await page.goto(`${base}/?singer=Arijit+Singh`);
    await shows(page, "Songs by Arijit Singh");
    await sleep(200);
    assert.equal(await page.getByRole("button", { name: "Radio" }).count(), 0);
    await page.goto(`${base}/?song=${KESARIYA}`);
    await dealt(page);
    await tap(full(board(page)));
    await panel(page).waitFor();
    await sleep(200);
    assert.equal(await page.getByText("Radio").count(), 0);
  }, { sites: [PLAIN], sizes: [SIZES[0]] });
};
