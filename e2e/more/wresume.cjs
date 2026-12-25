// Browser tests 51 and 51 with a letter behind it: going on where the visitor stopped. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, file, FULL, BOTH, TUM_HI_HO, shows, ready, places, unmoved, songAt, hasVideo, cards, dealt, board, dock, upNext, full, openSong, agree, plays, coming, REASON } = kit;
  const on = { sites: [FULL] };
  const KEPT = "song-next-door";
  const DAY = 86_400_000;

  /** A singer of whose songs five have a video */
  const by = file.singers.map(() => []);
  file.songs.forEach(([, , , singers], row) => singers.forEach((k) => by[k].push(row)));
  const singer = file.singers[by.findIndex((rows) => rows.filter(hasVideo).length === 5 && rows.length > 5)];
  const five = by[file.singers.indexOf(singer)].filter(hasVideo).map(songAt);
  const LIST = `Songs by ${singer}`;
  const names = (songs) => songs.map(({ name }) => name);

  const going = (page) => page.getByRole("region", { name: "Where you stopped" });
  const play = (page) => going(page).getByRole("button", { name: /^Play/ });
  const notNow = (page) => going(page).getByRole("button", { name: "Not now" });
  const line = (page) => going(page).locator("a .name").innerText();
  const notice = (page) => page.getByRole("heading", { name: "Full songs play in YouTube's player" });
  const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}"), KEPT);
  const focus = (page) => page.evaluate(() => document.activeElement.textContent);
  /** What an earlier visit has left. Once only, or what the page has kept or deleted since would be lost. */
  const left = (page, record) => page.addInitScript(([key, text]) => { if (!sessionStorage.getItem("left")) localStorage.setItem(key, text); sessionStorage.setItem("left", "yes"); }, [KEPT, JSON.stringify({ may: "yes", ...record })]);
  const words = ({ id, name, singer }) => ({ id, title: name, singer });
  const queue = (at = Date.now(), place = 2) => ({ at, place, repeat: "off", lists: [LIST], songs: five.map((song) => ({ ...words(song), list: 0 })) });
  const visit = (songs, at = Date.now()) => ({ at, songs: songs.map(words), quiet: false });
  /** Not the row of the songs lately played below it: that one changes with every song that ends */
  const HERE = ".houses a, .languages a, .going, .going *";
  const open = (page) => dock(page).getByRole("button", { name: "Up next" });

  await test(51, "the third of five songs plays, the page is left, and one tap on the next visit goes on with it, in the same order; YouTube hears nothing before", async ({ page, tubes, tap, base }) => {
    await left(page, {});
    await page.goto(`${base}/?${new URLSearchParams({ singer })}`);
    await tap(page.getByRole("button", { name: "Play all" }));
    await agree(page, tap);
    for (const song of five.slice(0, 2)) {
      await plays(page, song);
      await page.evaluate(() => window.tube.end());
    }
    await plays(page, five[2]);
    await tap(open(page));
    await tap(upNext(page).getByRole("button", { name: "Repeat: off" }));

    // The next visit. The list of videos takes its time, and nothing moves when it is there.
    let come;
    await page.route("**/data/videos.json", async (route) => {
      await new Promise((done) => { come = done; });
      await route.continue();
    });
    await page.goto(base);
    await ready(page);
    const before = tubes.length;
    await going(page).waitFor();
    assert.equal(await line(page), `Go on with ${five[2].name}`);
    assert.equal(await play(page).count(), 0, "we cannot know yet if there is something to play");
    await page.evaluate(() => document.fonts.ready);
    while (!come) await sleep(20);
    await page.waitForFunction(() => document.querySelector(".tune .badge") && !document.querySelector(".tune .next")); // the covers are there. That they move nothing is test 61d
    const was = await places(page);
    come();
    await play(page).waitFor();
    assert.equal(await play(page).innerText(), "Play it, and 2 more songs");
    unmoved(was, await places(page));
    await fine({ page, size: page.viewportSize() }, "the start view with something to go on with");
    assert.deepEqual([tubes.length, await dock(page).count()], [before, 0], "YouTube was called before the tap");

    const TILES = "main > *, main h2, main li, .quick *, .languages *, .going, .going *, .times *, footer";
    const tiles = await places(page, TILES);
    await tap(play(page));
    await plays(page, five[2]);
    assert.equal(await notice(page).count(), 0, "it was answered on the visit before");
    // The covers of the shelves are gone now, because nothing from Apple stands beside the player. Their tiles stay where they are.
    unmoved(tiles, await places(page, TILES));
    const here = await places(page, HERE);
    await tap(open(page));
    await upNext(page).getByRole("heading", { name: `From: ${LIST}`, exact: true }).waitFor();
    assert.deepEqual((await coming(page)).slice(0, 2).map(({ name }) => name), names(five.slice(3)));
    assert.equal(await upNext(page).getByRole("button", { name: "Repeat: all songs" }).count(), 1);
    await tap(open(page));
    await tap(dock(page).getByRole("button", { name: "Back" }));
    await plays(page, five[1]);
    for (const song of [five[2], five[3], five[4], five[0]]) { // and round again: "Repeat: all songs"
      await page.evaluate(() => window.tube.end());
      await plays(page, song);
    }
    // Close: the reading position is back on the button, which still stands where it stood. The next visit finds no queue.
    await tap(dock(page).getByRole("button", { name: "Close" }));
    assert.equal(await focus(page), "Play it, and 2 more songs");
    unmoved(here, await places(page, HERE));
    await page.goto(base);
    await going(page).waitFor();
    assert.equal(await play(page).count(), 0);
    assert.equal((await kept(page)).going.queue, null);
  }, on);

  await test("51b", "the notice comes first if it was never answered, and \"Not now\" takes the line away until something new is kept", async ({ page, tubes, tap, base }) => {
    await left(page, { going: { queue: queue(Date.now() - 13 * DAY), visit: visit([five[0]], Date.now() - 13 * DAY) }, lately: [{ ...words(five[0]), at: 1 }] });
    await page.goto(base);
    await tap(play(page));
    await notice(page).waitFor();
    assert.deepEqual(tubes, []);
    await tap(dock(page).getByRole("button", { name: "Not now" }));
    assert.equal(await play(page).innerText(), "Play it, and 2 more songs");
    await page.reload(); // it has not begun, so it is still there
    await tap(play(page));
    await tap(dock(page).getByRole("button", { name: "Play only these songs" }));
    await plays(page, five[2]);
    await page.goto(base);
    await play(page).waitFor();
    const calls = tubes.length;
    await tap(notNow(page));
    await going(page).waitFor({ state: "detached" });
    assert.equal(await page.evaluate(() => document.activeElement.tagName), "A", "the reading position goes to what stands there next");
    await page.reload();
    await ready(page);
    assert.equal(await going(page).count(), 0);
    assert.equal(tubes.length, calls);
    await openSong({ page, base });
    await page.goto(base);
    await going(page).waitFor();
    assert.equal(await line(page), "Go on with Tum Hi Ho");
    assert.equal(await play(page).count(), 0);
    await tap(going(page).getByRole("link"));
    await shows(page, "Tum Hi Ho");
  }, on);

  await test("51c", "without a yes nothing is kept and the next visit is like the first", async ({ page, tap, base }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, songAt(file.songs.findIndex(([id]) => id === TUM_HI_HO)));
    await sleep(2300); // longer than the page waits before it writes
    for (let i = 0; i < 2; i++) {
      await page.goto(base);
      await ready(page);
      assert.equal(await going(page).count(), 0);
      assert.deepEqual(await kept(page), { agreed: 1, keep: true, small: false });
    }
  }, on);

  await test("51d", "a visit goes on when a page is opened anew: the first card stays the one for the song on screen, the others count the songs of before, until everything is deleted", async ({ page, tubes, tap, base }) => {
    const tamil = file.songs.flatMap(([, , , , , language], row) => (language === "ta" ? [row] : [])).slice(0, 4).map(songAt);
    const others = async () => (await dealt(page)).slice(1).map((id) => file.songs[Number(id.replace("song-", ""))][5]);
    // At first a visit of yesterday: it is over.
    await left(page, { going: { queue: queue(), visit: visit(tamil, Date.now() - DAY) } });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    assert(!(await others()).includes("ta"), "the visit of yesterday counts");
    const [first] = await dealt(page);
    const why = await cards(page).first().locator(".reason span").innerText();
    // Now one of just before
    await page.evaluate(([key, record]) => {
      localStorage.setItem(key, record);
      Storage.prototype.setItem = () => {}; // so that this page, which may still have something to write, does not replace it
    }, [KEPT, JSON.stringify({ may: "yes", going: { queue: queue(), visit: visit(tamil) } })]);
    await page.goto(base + kit.songPages.get(TUM_HI_HO)); // opened anew: a reload would bring the same five
    const langs = await others();
    assert(langs.includes("ta"), `the visit of before does not count: ${langs}`);
    assert.equal((await dealt(page))[0], first);
    assert.equal(await cards(page).first().locator(".reason span").innerText(), why);
    for (const reason of await cards(page).locator(".reason span").allInnerTexts()) assert.match(reason, REASON);
    await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).going.visit.songs.length === 5, KEPT);

    // Without full songs the start view speaks of the last song only.
    await page.goto(base);
    await going(page).waitFor();
    if (base === FULL.base) assert.equal(await line(page), `Go on with ${five[2].name}`);
    else {
      assert.equal(await line(page), "Go on with Tum Hi Ho");
      assert.equal(await going(page).locator("button").count(), 1);
      // "Often played with Kesariya", the reason in "Why use this beside your music app?", is about listening, not about our player
      // Nor are the two sentences that say what the site is for and how it was tested. They are left out word by word, nothing else is.
      let words = (await page.locator("main").innerText()).replace(/^Often played with .+$/gm, "");
      for (const about of ["Stuck on the same playlist? We find songs that fit, tell you why, and your own music app plays them.", "the song that people really played next was among our five"]) words = words.replace(about, "");
      assert.doesNotMatch(words, /play|queue|youtube/i);
    }
    await page.goto(`${base}/?my=songs`);
    await tap(page.getByRole("button", { name: "Delete everything on this device" }));
    await tap(page.getByRole("button", { name: "Delete everything", exact: true }));
    await page.waitForFunction((key) => !JSON.parse(localStorage.getItem(key) ?? "{}").may, KEPT);
    await page.goto(base);
    await ready(page);
    assert.deepEqual([await going(page).count(), (await kept(page)).going], [0, undefined]);
    assert.deepEqual(tubes, []);
  }, { sites: BOTH });
};
