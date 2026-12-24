// Browser tests 60 and 60 with a letter behind it: songs that had a wrong Apple number until it was corrected. songs.json tells which: "moved".
// Nothing that knows a song by its old number may lose it. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");

module.exports = async (kit) => {
  const { test, file, BOTH, shows, ready, here, dealt, says, lookups, songPages, sleep } = kit;
  const all = { sites: BOTH };
  const KEY = "song-next-door";
  /** The song with which the owner found the fault, and its number until then: a lofi song of 2024 with a similar title */
  const OLD = 1732271402, NOW = 1842083808;
  const { listLink } = await import("../../site/src/list-link.ts");
  const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);

  await test(60, "every old address of a song leads to it, and nobody is asked about the old number", async ({ page, calls, base }) => {
    assert.ok(file.moved.some(([old, now]) => old === OLD && now === NOW));
    // The page that was always there, a link with another title, and the short one
    for (const address of [`/song/mahiya-${OLD}`, `/song/another-title-${OLD}`, `/?song=${OLD}`]) {
      await page.goto(base + address);
      await shows(page, "Mahiya");
      await dealt(page);
      await page.locator(".board").getByText("Awarapan").first().waitFor();
    }
    await sleep(300);
    const asked = lookups(calls).flat();
    assert.ok(!asked.includes(OLD), "Apple was asked about the other song");
    if (asked.length) assert.ok(asked.includes(NOW));
    const text = await (await fetch(`${base}/song/mahiya-${OLD}`)).text();
    assert.match(text, /<title>Mahiya \| /);
    assert.ok(!text.includes(String(OLD)), "the page still tells the old number");
    assert.ok((await fetch(base + songPages.get(NOW))).ok);
  }, all);

  await test("60b", "likes and lists with an old number keep their song, and the device gets the new one with the next change", async ({ page, tap, base }) => {
    const song = { id: OLD, title: "Mahiya", singer: "Pritam", at: 1_750_000_000_000 };
    await page.addInitScript(([key, text]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, text); }, [KEY, JSON.stringify({ may: "yes", likes: [song], lists: [{ id: 1, name: "Rain", made: 1, songs: [song] }] })]);
    for (const what of ["songs", "list-1"]) {
      await page.goto(`${base}/?my=${what}`);
      const line = page.getByRole("link", { name: "Mahiya", exact: true });
      await line.first().waitFor();
      assert.equal(await line.first().getAttribute("href"), songPages.get(NOW));
    }
    assert.equal((await kept(page)).likes[0].id, OLD, "looking alone changes nothing on the device");
    await tap(page.getByRole("link", { name: "Mahiya", exact: true }).first());
    await shows(page, "Mahiya");
    await page.waitForFunction(([key, now]) => JSON.parse(localStorage.getItem(key)).likes[0].id === now, [KEY, NOW]);
    const { likes, lists } = await kept(page);
    assert.deepEqual([likes.map(({ id }) => id), lists[0].songs.map(({ id }) => id)], [[NOW], [NOW]]);
  }, all);

  await test("60c", "a shared list with an old number opens with its song", async ({ page, base }) => {
    await page.goto(base + listLink({ name: "Rain", songs: [{ id: OLD }, { id: kit.TUM_HI_HO }] }));
    const names = page.locator(".lines .name");
    await names.nth(1).waitFor();
    assert.deepEqual(await names.allInnerTexts(), ["Mahiya", "Tum Hi Ho"]);
  }, all);
};
