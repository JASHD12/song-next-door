// Browser tests 43 and 43 with a letter behind it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");

module.exports = async (kit) => {
  const { test, fine, shows, says, here, BOTH, SIZES } = kit;
  const day = (year, month, date) => new Date(year, month - 1, date, 12).getTime();
  const NOW = day(2026, 12, 24);
  const saved = (row, at) => { const { id, name, singer } = kit.songAt(row); return { id, title: name, singer, at }; };
  const keeps = (page, record) => page.addInitScript((text) => { localStorage["song-next-door"] ??= text; }, JSON.stringify({ may: "yes", likes: [], lately: [], lists: [], ...record }));
  /** The first songs of our list that are like this */
  const some = (count, what) => kit.file.songs.flatMap(([, , film, singers, year, language], row) => (what({ film, singers, year, language }) ? [row] : [])).slice(0, count);
  /** Seven Hindi songs by Arijit Singh of the 2010s, four Tamil ones of the 1990s with nobody in common, and one Punjabi song of 2024 */
  const twelve = () => {
    const arijit = kit.file.singers.indexOf("Arijit Singh");
    const seen = new Set();
    const alone = ({ singers }) => !singers.some((k) => seen.has(k)) && (singers.forEach((k) => seen.add(k)), true);
    return [
      ...some(7, ({ singers, year, language }) => language === "hi" && singers[0] === arijit && year >= 2011 && year < 2020),
      ...some(4, (song) => song.language === "ta" && song.year >= 1991 && song.year < 2000 && song.singers.length > 0 && alone(song)),
      ...some(1, (song) => song.language === "pa" && song.year === 2024 && song.singers[0] !== arijit),
    ];
  };
  const house = (page, over) => page.locator(".telling > li").filter({ has: page.getByRole("heading", { name: over }) });
  /** Width and height from the head of a PNG file */
  const sizeOf = (png) => [png.readUInt32BE(16), png.readUInt32BE(20)];

  await test(43, "liked songs give exactly the right facts, each on a house of its own, and nothing leaves the page", async (v) => {
    const { page, base, tap } = v;
    const sent = [];
    page.on("request", (r) => { if (r.method() !== "GET" || r.postData() || /api\/(?!new$)/.test(r.url())) sent.push(r.url()); });
    const rows = twelve();
    assert.equal(rows.length, 12);
    await page.clock.setFixedTime(NOW);
    // The first eight in March, the others in October. The first song stands in both lists.
    const likes = rows.map((row, i) => saved(row, day(2026, i < 8 ? 3 : 10, 20 - i))).sort((a, b) => b.at - a.at);
    const list = (id, some) => ({ id, name: `List ${id}`, made: 1, songs: some.map((row) => saved(row, 1)) });
    await keeps(page, { likes, lists: [list(1, rows.slice(0, 6)), list(2, [rows[0], ...rows.slice(6)])] });
    await page.goto(`${base}/?my=numbers`);
    await shows(page, "Your songs in numbers");
    assert.equal(await page.title(), "Your songs in numbers | Song Next Door");
    const big = async (over) => (await house(page, over).locator("h2 .sign").innerText()).trim();
    assert.equal(await big("On your street stand"), "12 songs");
    assert.equal(await big("At home on your street"), "Arijit Singh");
    assert.equal(await house(page, "At home on your street").locator(".says p").innerText(), "7 songs, more than by any other singer");
    assert.equal(await big("Your songs speak"), "3 languages");
    assert.deepEqual(await house(page, "Your songs speak").locator("table tbody tr").allTextContents(), ["Hindi7", "Tamil4", "Punjabi1"]);
    assert.deepEqual(await house(page, "Your songs speak").locator(".tongues b[lang]").allInnerTexts(), ["हिन्दी", "தமிழ்", "ਪੰਜਾਬੀ"]);
    assert.equal(await big("Your songs come from"), "3 decades");
    assert.deepEqual(await house(page, "Your songs come from").locator("table tbody tr").allTextContents(), ["1990s4", "2000s0", "2010s7", "2020s1"]);
    const title = (row) => kit.songAt(row).name;
    assert.equal(await big("The newest on your street"), title(rows[11]));
    const oldest = Math.min(...rows.map((row) => kit.file.songs[row][4]));
    assert.match(await house(page, "The oldest on your street").innerText(), new RegExp(`from ${oldest}`));
    assert.equal(await big("In 2 of your lists stands"), title(rows[0]));
    assert.equal(await big("You liked the most songs in"), "March 2026");
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine(v, `the numbers, ${colorScheme}`);
    }
    // Each house that names one thing leads there.
    await tap(house(page, "At home on your street").getByRole("link", { name: /Arijit Singh/ }));
    await shows(page, "Songs by Arijit Singh");
    await page.goBack();
    await shows(page, "Your songs in numbers");
    assert.equal(await here(page), "/?my=numbers");
    assert.deepEqual(sent, []);
  }, { sites: BOTH, sizes: [{ width: 320, height: 568 }, ...SIZES] });

  await test("43b", "with nine songs the page says how many are missing, and leads to more", async (v) => {
    const { page, base, tap } = v;
    await keeps(page, { likes: twelve().slice(0, 9).map((row) => saved(row, NOW)) });
    await page.goto(`${base}/?my=numbers`);
    await says(page, "Ten songs make a street that has something to tell. You have 9, so 1 more to go.");
    assert.equal(await page.locator(".telling").count(), 0);
    assert.equal(await page.getByRole("button", { name: "Share as a picture" }).count(), 0);
    await fine(v, "too few songs");
    await tap(page.getByRole("link", { name: "Find songs" }));
    await page.getByRole("heading", { name: "Your last songs" }).waitFor(); // the start page of somebody with six likes or more
  });

  await test("43c", "the picture is a PNG of 1080 by 1920 with paint on it, made without any call, for the share window or the downloads", async ({ page, base, tap }) => {
    await keeps(page, { likes: twelve().map((row, i) => saved(row, day(2026, 3 + (i % 2), 20 - i))) });
    await page.goto(`${base}/?my=numbers`);
    const button = page.getByRole("button", { name: "Share as a picture" });
    await button.waitFor();
    await page.waitForLoadState("networkidle"); // our own drawings may still be on their way
    const sent = [];
    page.on("request", (r) => { if (!/^blob:|\/assets\/picture-[\w-]+\.js$|\/fonts\//.test(r.url())) sent.push(r.url()); });
    // Without a share window for files it goes into the downloads.
    await page.evaluate(() => { navigator.canShare = () => false; });
    const [download] = await Promise.all([page.waitForEvent("download"), tap(button)]);
    assert.equal(download.suggestedFilename(), "my-songs-in-numbers.png");
    const png = readFileSync(await download.path());
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.deepEqual(sizeOf(png), [1080, 1920]);
    await says(page, "The picture is in your downloads.");
    // Not empty: ink and at least four walls, in more than a few places.
    const paints = await page.evaluate(async (data) => {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: "image/png" }));
      const pen = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 }).getContext("2d");
      pen.drawImage(picture, 0, 0);
      const { data: dots } = pen.getImageData(0, 0, 1080, 1920);
      const counts = {};
      for (let i = 0; i < dots.length; i += 4 * 7) { const colour = `${dots[i]},${dots[i + 1]},${dots[i + 2]}`; counts[colour] = (counts[colour] ?? 0) + 1; }
      return Object.entries(counts).filter(([, n]) => n > 3000).map(([colour]) => colour);
    }, png.toString("base64"));
    assert(paints.includes("28,20,54"), `no ink: ${paints}`);
    assert(paints.length >= 7, `only ${paints}`);
    assert.deepEqual(sent, []);

    // With one, the visitor sees that, and closing it is no fault.
    await page.evaluate(() => {
      navigator.canShare = ({ files }) => files.length === 1;
      navigator.share = async ({ files }) => { window.shared = [files[0].name, files[0].type, files[0].size]; throw new DOMException("closed", "AbortError"); };
    });
    await tap(button);
    await page.waitForFunction(() => window.shared);
    const [name, type, bytes] = await page.evaluate(() => window.shared);
    assert.deepEqual([name, type, bytes > 20_000], ["my-songs-in-numbers.png", "image/png", true]);
    await says(page, "It is painted on this device. We never see it.");
  });

  await test("43d", "a browser that cannot draw has no button for the picture", async ({ page, base }) => {
    await page.addInitScript(() => { delete HTMLCanvasElement.prototype.toBlob; });
    await keeps(page, { likes: twelve().map((row) => saved(row, NOW)) });
    await page.goto(`${base}/?my=numbers`);
    await page.locator(".telling > li").first().waitFor();
    assert.equal(await page.getByRole("button", { name: "Share as a picture" }).count(), 0);
  }, { sizes: [SIZES[0]] });
};
