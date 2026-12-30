// Browser tests 45 and 45 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, sleep, PLAIN, FULL, BOTH, TUM_HI_HO, search, results, title, seen, says, ready, shows, places, unmoved, here, openSong } = kit;

  const SORRY = "We don't have this song yet. Try the film or singer.";
  /** The films and singers, each with what stands under it */
  const names = (page) => page.getByRole("list", { name: "Films and singers" }).getByRole("link");
  /** The panel before anything is typed */
  const before = (page) => page.locator(".before");
  /** Its last lines: the way to the song finder, always there, and the one to the assistant, once our server has said that it is on */
  const FINDER = "Song finder", ASK = "Ask for a song", door = (page) => before(page).getByText(ASK, { exact: true }).waitFor();
  /** The panel shows these ways, and nothing that the visitor has found or played */
  const onlyFinder = async (page, why) => {
    await door(page);
    assert.deepEqual(await before(page).locator(".name").allTextContents(), [FINDER, ASK], why);
    assert.equal(await before(page).getByRole("button").count(), 0, why);
  };
  const inBox = (page) => search(page).evaluate((box) => box === document.activeElement);
  /** What the keyboard is on */
  const at = (page) => page.evaluate(() => document.activeElement.querySelector(".name")?.textContent ?? document.activeElement.textContent);
  const lines = (page) => page.locator(".found li").allInnerTexts();
  const start = async ({ page, base }) => {
    await page.goto(base);
    await ready(page);
  };
  /** A visitor who has said yes to keeping things, and has opened these songs before, the last one first */
  const known = (page, songs) => page.addInitScript((lately) => {
    if (!localStorage.getItem("song-next-door")) localStorage.setItem("song-next-door", JSON.stringify({ may: "yes", lately }));
  }, songs.map((id, i) => ({ id, title: "Kept", singer: "Kept", at: 1000 - i })));

  await test(45, "arij finds Arijit Singh and his songs, aashiqui the film, and each says what it is", async (v) => {
    const { page, tap } = v;
    await start(v);
    await page.waitForFunction(() => document.querySelector(".tune .badge") && !document.querySelector(".tune .next")); // the covers are there. That they move nothing is test 61d
    const still = await places(page);
    await search(page).pressSequentially("arij");
    const arijit = names(page).filter({ hasText: "Arijit Singh" });
    await arijit.waitFor();
    assert.match(await seen(arijit), /^Arijit Singh\s+Singer · \d{3} songs$/);
    assert.equal(await arijit.locator(".name b").innerText(), "Arij", "the piece that was typed does not stand out");
    assert.equal(await results(page).count(), 5, "the songs are not first");
    assert.match(await page.getByRole("status").first().textContent(), /^5 songs, \d films and singers found$/);
    unmoved(still, await places(page)); // it lies over the page
    await fine(v, "songs, films and singers");
    await tap(arijit);
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await here(page), "/?singer=Arijit+Singh");
    assert.equal(await search(page).inputValue(), "");
    assert.equal(await lines(page).then((all) => all.length), 0, "the list is still open");

    await search(page).fill("aashiqui");
    const film = names(page).filter({ hasText: "Aashiqui 2" });
    assert.match(await seen(film), /^Aashiqui 2\s+Film · 2013 · \d+ songs$/);
    await tap(film);
    await shows(page, "Songs from Aashiqui 2");
    assert.match(await here(page), /^\/\?film=Aashiqui\+2&of=\d+$/);

    // Films with the same name, and a singer in another spelling
    await search(page).fill("don");
    const dons = (await Promise.all((await names(page).all()).map(seen))).filter((text) => /^Don\s/.test(text));
    assert(dons.length > 1 && new Set(dons).size === dons.length, dons.join(", "));
    await search(page).fill("shriya goshal");
    await names(page).filter({ hasText: "Shreya Ghoshal" }).waitFor();
    await page.goBack();
    await shows(page, "Songs by Arijit Singh");
  }, { sites: BOTH });

  await test("45b", "whoever types fast and deletes again always sees what belongs to the letters in the box", async (v) => {
    const { page } = v;
    await start(v);
    // Films and singers are read in a moment after the songs (test 45k). Only then is a line that is missing a fault
    await search(page).fill("arijit");
    await names(page).filter({ hasText: "Arijit Singh" }).first().waitFor();
    /** What the page shows for this text when there was all the time in the world */
    const calm = async (text) => {
      await search(page).fill("");
      await search(page).fill(text);
      await sleep(100);
      return lines(page);
    };
    const want = { "arijit": await calm("arijit"), "ar": await calm("ar"), "kesariya": await calm("kesariya") };
    assert(want.arijit.length > 6 && want.ar.length > 5);
    await search(page).fill("");
    await search(page).focus();
    const still = await places(page);
    await page.keyboard.type("arijit");
    assert.deepEqual(await lines(page), want.arijit);
    for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
    assert.deepEqual(await lines(page), want.ar);
    for (let i = 0; i < 2; i++) await page.keyboard.press("Backspace");
    assert.deepEqual(await lines(page), []);
    await page.keyboard.type("kesariya");
    assert.deepEqual(await lines(page), want.kesariya);
    unmoved(still, await places(page));
  });

  await test("45c", "the keyboard alone goes through songs, films and singers, and back into the box", async (v) => {
    const { page } = v;
    const { keyboard } = page;
    await start(v);
    await search(page).focus();
    await keyboard.type("arij");
    await names(page).first().waitFor();
    const all = await page.locator(".found li .name, .found .all").allTextContents();
    assert(all.length > 7);
    for (const name of all) {
      await keyboard.press("ArrowDown");
      assert.equal(await at(page), name);
    }
    await keyboard.press("ArrowDown"); // the end is the end
    assert.equal(await at(page), all.at(-1));
    await keyboard.press("Home");
    assert.equal(await at(page), all[0]);
    await keyboard.press("End");
    assert.equal(await at(page), all.at(-1));
    await keyboard.press("Home");
    await keyboard.press("ArrowUp");
    assert(await inBox(page));

    // Whoever types on in the list goes on in the box. No other key of the page takes the letter.
    await keyboard.press("ArrowDown");
    await keyboard.type("it");
    assert.equal(await search(page).inputValue(), "arijit");
    await keyboard.press("ArrowDown");
    await keyboard.press("Backspace");
    assert.equal(await search(page).inputValue(), "ariji");
    assert.equal(await page.getByRole("dialog").count(), 0);

    await keyboard.press("ArrowDown");
    await keyboard.press("Escape");
    assert(await inBox(page));
    assert.deepEqual(await lines(page), []);
    await keyboard.press("ArrowDown"); // opens it again
    await names(page).first().waitFor();
    await keyboard.press("End");
    assert(await inBox(page), "End in the box belongs to the letters there");
    for (let i = 0; i < 7; i++) await keyboard.press("ArrowDown");
    assert.equal(await at(page), "Arijit Singh");
    await keyboard.press("Enter");
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await title(page).evaluate((h) => h === document.activeElement), true);
  });

  await test("45d", "nothing found is only said when there is no song, no film and no singer. KK is a singer", async ({ page, base }) => {
    await start({ page, base });
    await search(page).fill("kk"); // one letter for the search of songs
    await names(page).filter({ hasText: "KK" }).waitFor();
    assert.equal(await results(page).count(), 0);
    assert.equal(await page.getByText(SORRY).count(), 0);
    await search(page).fill("xqzt");
    await says(page, SORRY);
    assert.equal(await page.locator(".found li").count(), 0);
    await search(page).fill("kk");
    await search(page).press("Enter"); // the first line, whatever it is
    await shows(page, "Songs by KK");
  });

  await test("45e", "all songs that a search finds have a page of their own, and a strange text in its address stays text", async (v) => {
    const { page, tap, base } = v;
    await start(v);
    await search(page).fill("tum hi ho");
    const every = page.getByRole("link", { name: /^All \d+ songs found$/ });
    const count = Number(/\d+/.exec(await every.innerText())[0]);
    assert(count > 5);
    await tap(every);
    await shows(page, "Songs found with “tum hi ho”");
    assert.equal(await here(page), "/?find=tum+hi+ho");
    await says(page, `${count} songs, closest first`);
    assert.match(await page.locator(".lines li").first().innerText(), /Tum Hi Ho/);
    await fine(v, "everything that a search found");
    await tap(page.locator(".lines li a").nth(1));
    await page.waitForFunction(() => location.pathname.startsWith("/song/"));
    await page.goBack();
    await shows(page, "Songs found with “tum hi ho”");
    await page.reload();
    await shows(page, "Songs found with “tum hi ho”");

    await page.goto(`${base}/?find=${encodeURIComponent("<i>tum hi ho</i>")}`);
    await shows(page, "Songs found with “<i>tum hi ho</i>”");
    assert.equal(await page.locator("h1 i").count(), 0);
    await page.goto(`${base}/?find=xqzt`);
    await says(page, "We don't have songs for this.");
    await page.goto(`${base}/?find=${"tum%20".repeat(1000)}`); // cut to length, or it would search for minutes
    await page.waitForFunction(() => document.querySelector("h1")?.textContent.startsWith("Songs found with “tum tum"));
  });

  await test("45f", "before typing, the box shows what was found in this visit, and what was played lately only after a yes", async (v) => {
    const { page, tap, base } = v;
    const { keyboard } = page;
    await start(v);
    await tap(search(page));
    await onlyFinder(page, "there is nothing else to show at a first visit");
    await search(page).fill("kesariya");
    await tap(results(page).first());
    await shows(page, "Kesariya");
    await search(page).fill("arij");
    await tap(names(page).filter({ hasText: "Arijit Singh" }));
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await before(page).count(), 0);
    // The names of the singers next door come when they are near the window. Here they come first, so that only the box can move something.
    await page.locator(".nearby").evaluate((street) => street.scrollIntoView({ behavior: "instant" }));
    await page.locator(".nearby a").first().waitFor();
    // Their patterns come from a file of their own (art.svg), and have no size before it is there
    await page.waitForFunction(() => [...document.querySelectorAll(".nearby use")].every((use) => use.getBoundingClientRect().width > 0));
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const still = await places(page);
    await tap(search(page));
    await before(page).waitFor();
    await door(page);
    assert.deepEqual(await before(page).locator(".name").allTextContents(), ["Arijit Singh", "Kesariya", FINDER, ASK]);
    unmoved(still, await places(page));
    assert.equal(await page.evaluate(() => localStorage.getItem("song-next-door")?.includes("Kesariya") ?? false), false, "stored without a yes");
    await fine(v, "the box before typing");
    await tap(before(page).getByRole("button", { name: "Close" }));
    assert.equal(await before(page).count(), 0);
    assert(await inBox(page));
    await keyboard.press("ArrowDown");
    await keyboard.press("ArrowDown");
    assert.equal(await at(page), "Arijit Singh");
    await keyboard.press("End");
    assert.equal(await at(page), ASK);
    await keyboard.press("ArrowUp");
    assert.equal(await at(page), FINDER);
    await keyboard.press("ArrowUp");
    assert.equal(await at(page), "Kesariya");
    await keyboard.press("Enter");
    await shows(page, "Kesariya");
    await page.goto(base); // a new visit
    await ready(page);
    await tap(search(page));
    await onlyFinder(page, "the last visit's finds are shown without a yes");
  });

  await test("45g", "whoever has said yes finds the songs they played lately under the box", async ({ page, tap, base }) => {
    await known(page, [TUM_HI_HO, 1635014240, 999]); // the last one is not in our list any more
    await start({ page, base });
    await tap(search(page));
    await before(page).waitFor();
    await door(page);
    assert.deepEqual(await before(page).locator(".name").allTextContents(), ["Tum Hi Ho", "Kesariya", FINDER, ASK]);
    await search(page).pressSequentially("t");
    assert.equal(await before(page).count(), 0);
    await search(page).fill("");
    await tap(before(page).getByRole("button", { name: /^Tum Hi Ho/ }));
    await shows(page, "Tum Hi Ho");
  }, { sites: [PLAIN, FULL] });

  await test("45h", "songs and singers of the chart that come after the last letter stand below everything that is there", async ({ page, base }) => {
    let come;
    const wait = new Promise((done) => { come = done; });
    const song = { id: 9900000001, title: "Arijit Anthem", credit: "Arijit Antaara & Arijit Anand", album: "Arijit Anthem - Single", year: 2026, genre: "Bollywood", explicit: false };
    await page.route("**/api/new", async (route) => { await wait; await route.fulfill({ json: { songs: [song] } }); });
    await start({ page, base });
    await search(page).fill("arijit an");
    await names(page).filter({ hasText: "Arijit Anand" }).waitFor();
    const [there, texts] = [await places(page, ".found li"), await lines(page)];
    come();
    const more = page.getByRole("list", { name: "More" });
    await more.getByRole("button").filter({ hasText: "Arijit Anthem" }).waitFor();
    await more.getByRole("link").filter({ hasText: "Arijit Antaara" }).waitFor();
    const now = await lines(page);
    assert.deepEqual(now.slice(0, texts.length), texts);
    unmoved(there, (await places(page, ".found li")).slice(0, texts.length));
  });

  await test("45k", "whoever types as soon as the songs are there gets songs at once. Films and singers come below them when their names are read", async ({ page, base }) => {
    // "arijit" is typed in the same moment, and what the box says is read before the page can go on with anything else.
    await page.addInitScript(() => {
      window.first = new Promise((done) => {
        new MutationObserver(async (_, watch) => {
          if (!document.querySelector("[data-songs=open]")) return;
          watch.disconnect();
          const box = document.querySelector("#q");
          box.focus();
          box.value = "arijit";
          box.dispatchEvent(new InputEvent("input", { bubbles: true }));
          for (let i = 0; i < 5; i++) await Promise.resolve();
          done({ songs: [...document.querySelectorAll("ul[aria-label=Songs] li")].map((e) => e.textContent), names: document.querySelectorAll(".names-found li").length, says: document.querySelector(".found")?.textContent });
        }).observe(document, { subtree: true, childList: true, attributes: true });
      });
    });
    await page.goto(base);
    const first = await page.evaluate(() => window.first);
    assert.equal(first.songs.length, 6, "five songs and the way to all");
    assert.equal(first.names, 0, "the songs have waited for the names");
    await names(page).filter({ hasText: "Arijit Singh" }).first().waitFor();
    assert.deepEqual((await lines(page)).slice(0, 6).length, 6);
    assert.deepEqual(await page.locator("ul[aria-label=Songs] li").evaluateAll((all) => all.map((e) => e.textContent)), first.songs);
  });

  await test("45i", "the list ends above the phone's keyboard, also on the start view, and its last line can be reached", async ({ page, base }) => {
    // Browsers in a test have no keyboard. This one is 340 pixels high, and takes them from what is in sight, as on a phone.
    await page.addInitScript(() => Object.defineProperty(window, "visualViewport", { value: Object.assign(new EventTarget(), { height: innerHeight, scale: 1 }) }));
    for (const address of ["/", "/?singer=Arijit+Singh"]) {
      await page.goto(base + address);
      await page.locator('[data-songs="open"]').waitFor();
      await search(page).fill("arij");
      await page.evaluate(() => { visualViewport.height = innerHeight - 340; visualViewport.dispatchEvent(new Event("resize")); });
      const { top, bottom, room } = await page.locator(".found").evaluate((list) => ({ ...list.getBoundingClientRect().toJSON(), room: innerHeight - 340 }));
      assert(bottom <= room && bottom - top > 150, `${address}: from ${top} to ${bottom}, and the keyboard begins at ${room}`);
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("End");
      const last = await page.evaluate(() => document.activeElement.getBoundingClientRect().bottom);
      assert(last <= room, `${address}: the last line ends at ${last}`);
    }
  });

  await test("45j", "where nothing is found there are ways to go on, Enter takes none of them by itself, and the box is empty afterwards", async (v) => {
    const { page, base } = v;
    await start({ page, base });
    await search(page).fill("xqzt");
    await says(page, SORRY);
    await fine(v, "nothing found");
    await search(page).press("Enter");
    assert.equal(await here(page), "/");
    await search(page).press("ArrowDown");
    assert.equal(await at(page), "Singers you like");
    await page.keyboard.press("ArrowDown");
    assert.equal(await at(page), "Hindi songs");
    await page.keyboard.press("Enter");
    await shows(page, "Hindi songs");
    assert.equal(await search(page).inputValue(), "");
  });
};
