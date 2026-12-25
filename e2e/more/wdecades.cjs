// Browser tests 38 and 38 with a letter behind it: the songs of a decade, those of Apple's chart, and when and in which languages somebody sang.
// kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, fine, file, FULL, BOTH, TUM_HI_HO, KESARIYA, shows, says, ready, here, title, places, unmoved, dealt, board, dock, full, openSong, agree, plays } = kit;
  const lines = (page) => page.locator(".lines a");
  const names = (page) => page.locator(".lines .name").allInnerTexts();
  const near = (page) => page.getByRole("navigation", { name: "Decades" }).getByRole("link");
  const back = (page) => page.getByRole("region", { name: "Best of each decade" });
  const height = (page) => page.evaluate(() => scrollY);
  const light = async (v, what) => {
    for (const colorScheme of ["dark", "light"]) {
      await v.page.emulateMedia({ colorScheme });
      await fine(v, `${what}, ${colorScheme}`);
    }
  };

  /** The names of a language's songs from these ten years, as songs.json has them */
  const songsOf = (code, decade) => file.songs.filter(([, , , , year, language]) => language === code && year >= decade && year < decade + 10).map(([, name]) => name);
  /** Is every one of these in the list, in the same order? Songs whose year can't be right may be missing between them: see lists.ts */
  const inOrder = (some, list) => {
    let at = -1;
    for (const name of some) {
      at = list.indexOf(name, at + 1);
      assert(at >= 0, `"${name}" is not in its place`);
    }
  };

  await test(38, "from the start view back in time: a list for each decade, best known first, and Back and Forward return to the same place", async (v) => {
    const { page, tap, base } = v;
    await page.goto(base);
    await ready(page);
    // The doors: every decade with enough songs, and none with too few
    const doors = await back(page).getByRole("link").evaluateAll((all) => all.map((a) => [a.textContent, a.getAttribute("href")]));
    assert(doors.length > 10, `only ${doors.length} doors`);
    const languages = new Set();
    for (const [text, to] of doors) {
      const [, code, decade] = /^\/\?best=(\w+)-(\d{4})$/.exec(to);
      languages.add(code);
      assert.equal(text, `${file.languages[code]} songs of the ${decade}s`);
    }
    assert.equal(languages.size, 4);
    for (const code of languages) for (let decade = 1900; decade < 2030; decade += 10) {
      const [there, songs] = [doors.some(([, to]) => to === `/?best=${code}-${decade}`), songsOf(code, decade).length];
      assert(there ? songs >= 20 : songs < 30, `${code} ${decade}: ${songs} songs, and ${there ? "a" : "no"} door`);
    }

    const nineties = back(page).getByRole("link", { name: "Hindi songs of the 1990s", exact: true });
    await nineties.scrollIntoViewIfNeeded();
    const below = await height(page);
    await tap(nineties);
    await shows(page, "Hindi songs of the 1990s");
    assert.equal(await page.title(), "Hindi songs of the 1990s | Song Next Door");
    assert.equal(await here(page), "/?best=hi-1990");
    assert.equal(await height(page), 0);
    await tap(page.getByRole("button", { name: "More songs" }));
    assert.equal(await lines(page).count(), 48);
    inOrder(await names(page), songsOf("hi", 1990));
    const count = Number(/^(\d+) songs, best known first$/.exec(await board(page).locator("p").first().innerText())[1]);
    assert(count <= songsOf("hi", 1990).length && count > songsOf("hi", 1990).length * 0.9, `${count} songs`);

    // A song leads to its page, and Back to its place in the list. So does Forward, after Back to the start.
    const last = lines(page).last();
    await last.scrollIntoViewIfNeeded();
    const [name, place] = [await last.locator(".name").innerText(), await height(page)];
    await tap(last);
    await shows(page, name);
    assert.equal((await dealt(page)).length, 5);
    await page.goBack();
    await shows(page, "Hindi songs of the 1990s");
    assert.deepEqual([await lines(page).count(), await height(page)], [48, place]);
    await page.goBack();
    await ready(page);
    assert.equal(await height(page), below);
    await page.goForward();
    await shows(page, "Hindi songs of the 1990s");
    assert.deepEqual([await lines(page).count(), await height(page)], [48, place]);
  });

  await test("38b", "a language leads to its decades, a decade to those beside it and back, and an address without songs says so", async (v) => {
    const { page, tap, base } = v;
    await page.goto(`${base}/?language=Hindi`);
    await shows(page, "Hindi songs");
    const all = await near(page).allInnerTexts();
    assert.deepEqual(all, [...all].sort());
    assert(all.length > 5 && all.every((text) => /^\d{3}0s$/.test(text)), String(all));
    await light(v, "a language");
    await tap(near(page).first());
    await shows(page, `Hindi songs of the ${all[0]}`);
    assert.deepEqual(await near(page).allInnerTexts(), ["All Hindi songs", all[1]]);
    await tap(near(page).last());
    await shows(page, `Hindi songs of the ${all[1]}`);
    assert.deepEqual(await near(page).allInnerTexts(), [all[0], "All Hindi songs", all[2]]);
    await light(v, "a decade");
    await tap(near(page).nth(1));
    await shows(page, "Hindi songs");
    await page.goBack();
    await shows(page, `Hindi songs of the ${all[1]}`);
    // The address alone is enough. The newest decade has none after it.
    await page.goto(`${base}/?best=hi-${parseInt(all.at(-1))}`);
    await shows(page, `Hindi songs of the ${all.at(-1)}`);
    assert.deepEqual(await near(page).allInnerTexts(), [all.at(-2), "All Hindi songs"]);
    for (const best of ["hi-1890", "hi-1995", "xx-1990", "hi", "constructor-1990", "%3Cb%3Ehi%3C/b%3E-1990"]) {
      await page.goto(`${base}/?best=${best}`);
      await says(page, "We don't have songs for this.");
      await ready(page);
    }
  });

  /** What our own server says of the chart: a song that is new, one that we have, and one that we have under another number */
  const chart = [
    { id: 1999999998, title: "Naya Gaana", credit: "Arijit Singh & Shreya Ghoshal", album: "Naya Gaana - Single", year: 2026, genre: "Bollywood", explicit: false },
    { id: KESARIYA, title: "Kesariya", credit: "Pritam, Arijit Singh & Amitabh Bhattacharya", album: "Brahmastra", year: 2022, genre: "Bollywood", explicit: false },
    { id: 1999999997, title: "Tum Hi Ho", credit: "Arijit Singh", album: "Aashiqui 2", year: 2013, genre: "Bollywood", explicit: false },
  ];
  const CHART = "Lately on Apple's India chart";
  const toChart = (page) => page.getByRole("link", { name: CHART, exact: true });

  await test("38c", "the songs of Apple's chart are a list, in its order, whose link comes late and moves nothing", async (v) => {
    const { page, tap, base } = v;
    let come;
    const wait = new Promise((done) => { come = done; });
    await page.route("**/api/new", async (route) => { await wait; await route.fulfill({ json: { songs: chart } }); });
    await page.goto(base);
    await ready(page);
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await toChart(page).count(), 0);
    // Its shelf has its room from the start: whatever else is there stays, and so does the height of that shelf
    const parts = "main > :not(.shelf), main > :not(.shelf) *, main > .shelf, footer, footer *";
    const before = await places(page, parts);
    come();
    await toChart(page).waitFor();
    unmoved(before, await places(page, parts));
    await light(v, "the start view with the way to the chart");
    await tap(toChart(page));
    await shows(page, CHART);
    assert.equal(await here(page), "/?chart=india");
    assert.equal(await page.title(), `${CHART} | Song Next Door`);
    await says(page, "3 songs, the latest chart first");
    assert.deepEqual(await names(page), ["Naya Gaana", "Kesariya", "Tum Hi Ho"]);
    await light(v, "the chart");
    // Each leads to its page: the last one to the song that we had before.
    await tap(lines(page).nth(2));
    await shows(page, "Tum Hi Ho");
    await dealt(page);
    await page.goBack();
    await shows(page, CHART);
    await tap(lines(page).first());
    await shows(page, "Naya Gaana");
    assert.equal((await dealt(page)).length, 5);
    await page.reload();
    await shows(page, "Naya Gaana");
    // The address alone is enough
    await page.goto(`${base}/?chart=india`);
    await shows(page, CHART);
    assert.equal(await lines(page).count(), 3);
  }, { sites: BOTH });

  await test("38d", "while our server knows no songs of the chart there is no link, and its address says so", async ({ page, base }) => {
    let answer = { json: { songs: [] } };
    await page.route("**/api/new", (route) => route.fulfill(answer));
    for (answer of [{ json: { songs: [] } }, { status: 500, body: "" }, { json: { songs: "none" } }]) {
      const asked = page.waitForResponse("**/api/new");
      await page.goto(base);
      await (await asked).finished();
      await ready(page);
      assert.equal(await toChart(page).count(), 0);
      await page.goto(`${base}/?chart=india`);
      await says(page, "We have no songs from Apple's India chart right now.");
      await ready(page);
      assert.equal(await toChart(page).count(), 0);
    }
  });

  await test("38e", "the chart may be read while the dock is open, and nothing else there names Apple", async ({ page, tap, base }) => {
    await page.route("**/api/new", (route) => route.fulfill({ json: { songs: chart } }));
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    const only = async () => {
      const text = await page.locator("body").innerText();
      assert(text.includes(CHART));
      assert.doesNotMatch(text, /apple(?!'s India chart)|itunes/i);
      assert.equal(await dock(page).count(), 1);
    };
    await page.locator(".top .brand").dispatchEvent("click");
    await toChart(page).waitFor();
    await only();
    await toChart(page).dispatchEvent("click");
    await shows(page, CHART);
    await only();
  }, { sites: [FULL] });

  await test("38f", "under the name of a singer or a film stands from when to when its songs are, and in which languages", async ({ page, base }) => {
    const about = () => board(page).locator("p").nth(1).innerText();
    // A film whose songs are all from one year and in one language, and one with fewer songs, which say it themselves
    const songs = new Map();
    for (const [id, , film, , year, language] of file.songs) if (film >= 0) songs.set(film, [...(songs.get(film) ?? []), { id, year, language }]);
    const film = (fits) => { const [found, all] = [...songs].find(([, all]) => fits(all)); return { name: file.films[found][0], ...all[0] }; };
    const same = film((all) => all.length > 5 && all.every(({ year, language }) => year && year === all[0].year && language === "hi"));
    const open = ({ name, id }) => page.goto(`${base}/?${new URLSearchParams({ film: name, of: String(id) })}`);
    await open(same);
    await shows(page, `Songs from ${same.name}`);
    assert.equal(await about(), `All from ${same.year}, in Hindi`);
    const few = film((all) => all.length === 3);
    await open(few);
    await shows(page, `Songs from ${few.name}`);
    assert.equal(await board(page).locator("p").count(), 1);
    // A singer of very many songs
    await page.goto(`${base}/?singer=Shreya+Ghoshal`);
    await shows(page, "Songs by Shreya Ghoshal");
    const [, first, last] = /^Mostly from (\d{4}) to (\d{4}), in Hindi\b/.exec(await about());
    const singer = file.singers.indexOf("Shreya Ghoshal");
    const years = file.songs.filter(([, , , singers]) => singers.includes(singer)).map(([, , , , year]) => year);
    const [inside, before] = [years.filter((year) => year >= first && year <= last).length, years.filter((year) => year && year < first).length];
    assert(inside >= years.length * 0.8 && inside < years.length, `${inside} of ${years.length} from ${first} to ${last}, ${before} before`);
  });

  await test("38g", "the doors and the ways between lists fit on the narrowest phones and on tablets", async (v) => {
    const { page, size, base } = v;
    await page.route("**/api/new", (route) => route.fulfill({ json: { songs: chart } }));
    for (const address of ["/", "/?language=Hindi", "/?best=hr-2020", "/?best=ml-2010", "/?chart=india"]) {
      await page.goto(base + address);
      await page.locator('[data-songs="open"]').waitFor();
      await toChart(page).or(title(page)).first().waitFor();
      await fine(v, address);
      const out = await page.locator(".times a > :last-child, .near a, #lately a").evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth || (!e.closest(".times") && e.getBoundingClientRect().right > innerWidth)).map((e) => e.textContent));
      assert.deepEqual(out, [], `${address} at ${size.width}: these do not fit`);
    }
  }, { sizes: [{ width: 320, height: 568 }, { width: 768, height: 1024 }, { width: 1152, height: 720 }] });
};
