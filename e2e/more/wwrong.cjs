// Browser test 48: "Wrong video?". kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");

module.exports = async ({ test, sleep, SIZES, FULL, TUM_HI_HO, openSong, agree, plays, more, dock, board, cards, cardOf, playable, full, panel, fine, sql, songAt, videoOf }) => {
  await test(48, "whoever calls the video of the playing song wrong is thanked, and our server keeps song and video once", async (v) => {
    const { page, tap, base } = v;
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/wrong`) sent.push(JSON.parse(q.postData())); });
    const ask = panel(page).getByRole("button", { name: "Wrong video?" });
    const thanks = panel(page).getByRole("button", { name: "Thank you. We will check it." });
    const openMore = async (part) => {
      await tap(more(part));
      await panel(page).waitFor();
    };
    const close = async () => {
      await page.keyboard.press("Escape");
      await panel(page).waitFor({ state: "detached" });
    };

    // Before a song plays there is no video to speak of.
    await openSong({ page, base });
    await openMore(board(page));
    assert.equal(await ask.count(), 0, "asked before a song plays");
    await close();

    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, { id: TUM_HI_HO });
    await openMore(cards(page).first());
    assert.equal(await ask.count(), 0, "asked about a song that does not play");
    await close();

    await openMore(dock(page));
    const before = await ask.boundingBox();
    await fine(v, "the question");
    await tap(ask);
    await thanks.waitFor();
    assert.equal((await thanks.boundingBox()).height, before.height, "the answer needs more room than the question");
    assert.equal(await thanks.evaluate((b) => b === document.activeElement || document.activeElement === document.body || b.closest("dialog").contains(document.activeElement)), true);
    await fine(v, "the thanks");
    await thanks.dispatchEvent("click"); // is off now
    await close();
    await openMore(dock(page));
    await thanks.waitFor(); // still known
    await close();

    // Another song is another question.
    const [row] = await playable(page);
    await tap(full(cardOf(page, row)));
    await plays(page, songAt(row));
    await openMore(dock(page));
    await ask.waitFor();
    await close();

    await page.waitForLoadState("networkidle");
    assert.equal(sent.length, 1);
    const [{ sid, ...rest }] = sent;
    assert.deepEqual(rest, { song: TUM_HI_HO, video: videoOf(TUM_HI_HO) });
    assert.deepEqual(sql(`SELECT song_id, video FROM wrong_videos WHERE sid = '${sid}'`, FULL), [{ song_id: TUM_HI_HO, video: videoOf(TUM_HI_HO) }]);
  }, { sites: [FULL] });

  await test("48b", "our server gives out the list of videos for 30 days, and not a day longer", async ({ base }) => {
    const file = path.join(FULL.folder, "data/videos.json"), good = readFileSync(file, "utf8");
    const get = (headers = {}) => fetch(`${base}/data/videos.json`, { headers });
    /** The local server needs a moment to see a new file. */
    const until = async (status) => {
      for (let i = 0; (await get()).status !== status; i++) {
        assert(i < 60, `the server never answered ${status}`);
        await sleep(250);
      }
    };
    const reply = await get();
    assert.deepEqual([reply.status, await reply.text(), reply.headers.get("cache-control"), reply.headers.get("x-content-type-options")], [200, good, "public, max-age=3600", "nosniff"]);
    assert.equal((await get({ "if-none-match": reply.headers.get("etag") })).status, 304);
    try {
      writeFileSync(file, JSON.stringify({ ...JSON.parse(good), made: new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10) }));
      await until(410);
    } finally {
      writeFileSync(file, good);
    }
    await until(200);
  }, { sizes: [SIZES[0]], sites: [FULL] });
};
