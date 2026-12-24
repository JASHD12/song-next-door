// Browser tests 44 and 44b: the sleep timer, and the rules of YouTube's player that no other test covers. kit has everything that the tests in ../run.cjs use: see the list there.
//
// YouTube's rules for a player in a page (docs/WHOLE-SONGS.md, rule 12 of HANDOVER.md), and the test that keeps each one:
//   at least 200 by 200 pixels, whole, nothing in front of it, in every form of the dock       28, 34b, and 44b with all that is new
//   one player, and none before the visitor has agreed and it is in sight                      27, 29b, 54b
//   no new song while nobody looks at the page                                                 34, site/test/dock.spec.ts, and the timer: site/test/timer.spec.ts
//   closing the dock ends the song: no sound without the picture                               29
//   only what the documents of the player name: functions, settings, and who we are (Referer)  44b
//   nothing touches the sound or the advert: no mute, no volume, no cover of theirs            44b: those functions are never called
//   YouTube's name and the way to the video beside the player, links to its terms              27, 44b in the small form
//   errors are told, and lead to other ways to hear the song                                   30, 30b, 31
//   what its data service said is never older than 30 days                                     31b, site/test/videos.spec.ts
//   the site is of use without it                                                              26, 31
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, FULL, SIZES, dealt, door, board, dock, upNext, panel, more, full, openSong, playable, cardOf, agree, plays, inSight, songAt, shows, file } = kit;
  const on = { sites: [FULL] };
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  const facts = (page) => dock(page).locator(".line .facts");
  const row = (page) => upNext(page).locator(".sleep .check");
  const begun = (page) => page.evaluate(() => window.played.length);
  const state = (page) => page.evaluate(() => window.tube.state);
  const night = (page) => dock(page).getByRole("status").filter({ hasText: "Good night. The timer has ended." });
  /** Opens "Up next" and sets the timer there. */
  const set = async (page, tap, choice, says) => {
    if (!(await upNext(page).count())) await tap(button(dock(page), "Up next"));
    await tap(row(page));
    assert.equal(await row(page).getAttribute("aria-expanded"), "true");
    await tap(button(upNext(page), choice));
    assert.equal(await row(page).innerText(), `Sleep timer: ${says}`);
    assert.equal(await row(page).evaluate((b) => b === document.activeElement), true, "the reading position was lost");
  };
  const minutes = (page, n) => page.clock.fastForward(n * 60_000);

  await test(44, "the sleep timer goes on from page to page, pauses the song or lets it end, nothing follows by itself, and it goes with the dock", async ({ page, tap, base }) => {
    await page.clock.install();
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    const height = (await dock(page).boundingBox()).height;
    await set(page, tap, "15 min", "15 min left");
    assert.match(await facts(page).innerText(), /^Sleep timer:\s*15 min · /);
    assert.equal((await dock(page).boundingBox()).height, height, "the dock has moved");
    await tap(button(upNext(page), "Close"));

    // To another song and to the start: it counts on.
    const [next] = await playable(page);
    await tap(door(cardOf(page, next)));
    await shows(page, songAt(next).name);
    await minutes(page, 5);
    await page.waitForFunction(() => /\b10 min/.test(document.querySelector(".dock .facts").textContent));
    await tap(page.locator(".brand"));
    await page.locator(".houses").first().waitFor();

    // In the middle of a song: it pauses, and goes on where it was.
    await page.evaluate(() => { window.tube.at = 100; });
    await minutes(page, 9);
    assert.deepEqual([await state(page), await night(page).count()], [1, 0]);
    await minutes(page, 1);
    await night(page).waitFor();
    assert.equal(await dock(page).getByRole("alert").count(), 0, "it must not wake anybody up");
    await minutes(page, 60);
    assert.deepEqual([await state(page), await begun(page)], [2, 1]);
    await button(dock(page), "Go on").press("Enter");
    assert.deepEqual([await state(page), await begun(page), await page.evaluate(() => window.tube.at), await night(page).count()], [1, 1, 100, 0]);
    assert.equal(await dock(page).locator(".line").evaluate((a) => a === document.activeElement), true, "the reading position was lost");

    // At the end of the song.
    await set(page, tap, "End of this song", "end of this song");
    assert.match(await facts(page).innerText(), /This song · /);
    await minutes(page, 4);
    await page.evaluate(() => window.tube.end());
    await night(page).waitFor();
    await minutes(page, 60);
    assert.equal(await begun(page), 1);
    await tap(button(dock(page), "Go on"));
    await page.waitForFunction(() => window.played.length === 2);

    // "Off", and closing the dock. Nothing about it is kept.
    await set(page, tap, "30 min", "30 min left");
    await set(page, tap, "Off", "off");
    await set(page, tap, "60 min", "60 min left");
    await tap(button(dock(page), "Close"));
    assert.deepEqual(await page.evaluate(() => Object.keys(JSON.parse(localStorage["song-next-door"])).filter((key) => !["agreed", "keep", "small"].includes(key))), []);
    await page.goto(`${base}/?song=${file.songs[next][0]}`);
    await dealt(page);
    await board(page).locator("button:not([aria-haspopup])", { hasText: "Full song" }).waitFor();
    await tap(full(board(page)));
    await page.waitForFunction(() => window.played?.length === 1);
    assert.doesNotMatch(await facts(page).innerText(), /min|timer/i);
    await minutes(page, 61);
    assert.deepEqual([await state(page), await night(page).count()], [1, 0]);
  }, on);

  await test("44b", "the player stays whole and free beside the timer, a like and the place in a list, and we steer it only by what its documents name", async ({ page, size, tap, base }) => {
    // Notes every function of the player that we use.
    await page.addInitScript(() => {
      let api;
      window.used = [];
      Object.defineProperty(window, "YT", {
        get: () => api,
        set: (made) => {
          api = made && { ...made, Player: class {
            constructor(...how) {
              return new Proxy(new made.Player(...how), { get: (player, name) => {
                window.used.push(name);
                return typeof player[name] === "function" ? player[name].bind(player) : player[name];
              } });
            }
          } };
        },
      });
    });
    const frames = [];
    page.on("request", (request) => { if (request.url().includes("/embed/")) frames.push(request); });
    // A whole list: the dock says which of its songs plays.
    await page.goto(`${base}/?language=Hindi`);
    await tap(page.locator(".play-all").getByRole("button", { name: "Play all", exact: true }));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    assert.match(await facts(page).innerText(), /^1 of \d+ · /);
    await tap(button(dock(page), "Next"));
    await page.waitForFunction(() => window.played.length === 2);
    assert.match(await facts(page).innerText(), /^2 of \d+ · /);

    // Like the song that plays, though the page shows another one.
    const like = panel(page).getByRole("checkbox", { name: "In your liked songs" });
    await tap(more(dock(page)));
    assert.equal(await like.getAttribute("aria-checked"), "false");
    await tap(like);
    assert.equal(await like.getAttribute("aria-checked"), "true");
    await inSight(page, "a like behind More");
    await tap(button(panel(page), "Close"));
    await inSight(page, "the question whether we may keep it");
    await tap(page.getByRole("button", { name: "Yes, keep it" }));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage["song-next-door"]).likes.map(({ title }) => title)), [await dock(page).locator(".line .name").innerText()]);
    await button(dock(page), "Back").press("Enter");
    await button(dock(page), "Next").press("Enter");

    // Every window: with the choices of the timer open, and with its last words.
    await tap(button(dock(page), "Up next"));
    await tap(row(page));
    const windows = [[size.width, size.height], [320, 568], [740, 360], [1280, 640], [size.width, size.height]];
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height });
      await sleep(100);
      await inSight(page, `the choices of the timer, ${width} by ${height}`);
      const { x, y, width: wide, height: high } = await upNext(page).boundingBox();
      assert(x >= 0 && y >= 0 && x + wide <= width && y + high <= height && high >= 150, `"Up next" at ${width} by ${height}: ${wide} by ${high} pixels at ${x}, ${y}`);
    }
    await fine({ page, size }, "the choices of the timer");
    await tap(button(upNext(page), "End of this song"));
    await tap(button(upNext(page), "Close"));
    await page.evaluate(() => window.tube.end());
    await night(page).waitFor();
    for (const [width, height] of windows) {
      await page.setViewportSize({ width, height });
      await sleep(100);
      await inSight(page, `the last words of the timer, ${width} by ${height}`);
    }
    await fine({ page, size }, "the last words of the timer");
    if (size.width < 600) await tap(button(dock(page), "Smaller"));
    await inSight(page, "the last words of the timer, small");
    assert.equal(await dock(page).getByRole("link", { name: "YouTube", exact: true }).count(), 1);
    await tap(button(dock(page), "Go on"));
    await page.waitForFunction(() => window.tube.state === 1);

    const named = ["loadVideoById", "seekTo", "playVideo", "pauseVideo", "getCurrentTime", "getPlayerState", "destroy"];
    assert.deepEqual([...new Set(await page.evaluate(() => window.used))].filter((name) => !named.includes(name)), []);
    assert.equal(frames.length, 1);
    assert.deepEqual([...new URL(frames[0].url()).searchParams.entries()].sort(), [["autoplay", "1"], ["enablejsapi", "1"], ["forigin", `${base}/`], ["origin", base], ["playsinline", "1"]]);
    assert.equal((await frames[0].allHeaders()).referer, `${base}/`);
  }, on);
};
