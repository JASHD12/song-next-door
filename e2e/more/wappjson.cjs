// Browser tests 47 and 47 with a letter behind it: what the phone app needs from the website. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");

module.exports = async (kit) => {
  const { test, build, fine, title, ready, SIZES, PLAIN, BOTH, TUM_HI_HO, KESARIYA } = kit;
  const root = path.join(__dirname, "../..");
  const PRINTS = ["A0", "0F", "77"].map((start) => [start, ...Array(31).fill("14")].join(":")); // Google Play has three
  const LINES = { VITE_APP_CLIPS: "android", VITE_APP_OLDEST: "3,2", VITE_APP_ID: "com.example.app", VITE_APP_FINGERPRINTS: PRINTS.join(","), VITE_APP_TEAM: "ABCDE12345" };
  /** A site whose owner has everything from the stores, with a server of its own. It stops at the end of this file. */
  const READY = { name: "app-ready", base: `http://localhost:${PLAIN.port + 2}`, port: PLAIN.port + 2, switches: ["without-full-songs", LINES] };
  const OFF = { android: false, ios: false };
  const ASSETS = "/.well-known/assetlinks.json";
  const APPLE_FILE = "/.well-known/apple-app-site-association";
  const get = (address) => fetch(address, { redirect: "manual" }); // the phones follow no redirect

  await test(47, "app.json is what the owner's settings say, and browsers keep it for five minutes at most", async ({ base }) => {
    const { setting } = await import("../../tools/ready.ts");
    const { builds } = await import("../../tools/app-files.ts");
    const line = (name) => setting(readFileSync(path.join(root, "site/src/settings.ts"), "utf8"), name);
    const reply = await get(`${base}/app.json`);
    assert.deepEqual([reply.status, reply.headers.get("content-type"), reply.headers.get("cache-control")], [200, "application/json", "public, max-age=300"]);
    const on = line("APP_CLIPS").split(/ *, */);
    assert.deepEqual(await reply.json(), { clips: { android: on.includes("android"), ios: on.includes("ios") }, oldest: builds(line("APP_OLDEST")) });
    // Without a fingerprint or a Team ID there is no file for links, and not one with a hole in it.
    for (const [address, needs] of [[ASSETS, "APP_FINGERPRINTS"], [APPLE_FILE, "APP_TEAM"]]) assert.equal((await get(base + address)).status, line(needs) ? 200 : 404, address);
    // The owner's emergency switch for the website takes the clips off the app too, whatever the line for the app says.
    const folder = build("without-clips-for-the-app", ["without-clips", { ...LINES, VITE_APP_CLIPS: "android,ios", VITE_FULL: "off" }]);
    assert.deepEqual(JSON.parse(readFileSync(path.join(folder, "app.json"), "utf8")), { clips: OFF, oldest: { android: 3, ios: 2 } });
    for (const address of [ASSETS, APPLE_FILE]) assert(existsSync(path.join(folder, address)), address);
  }, { sizes: [SIZES[0]] });

  try {
    await test("47b", "with the lines from the stores, links to songs open the app, and the server answers an app", async ({ base }) => {
      assert.deepEqual(await (await get(`${base}/app.json`)).json(), { clips: { android: true, ios: false }, oldest: { android: 3, ios: 2 } });
      for (const [address, content] of [
        [ASSETS, [{ relation: ["delegate_permission/common.handle_all_urls"], target: { namespace: "android_app", package_name: "com.example.app", sha256_cert_fingerprints: PRINTS } }]],
        [APPLE_FILE, { applinks: { details: [{ appIDs: ["ABCDE12345.com.example.app"], components: [{ "/": "/song/*" }, { "/": "/list" }, { "/": "/list/" }] }] } }],
      ]) {
        const reply = await get(base + address);
        assert.deepEqual([reply.status, reply.headers.get("content-type")], [200, "application/json"], address);
        assert.deepEqual(await reply.json(), content, address);
      }
      // An app has no Origin to send. Another website has one, and is refused.
      const vote = JSON.stringify({ sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", kind: "like", from: KESARIYA, to: TUM_HI_HO, card: 1, src: "engine", version: "37b1fa3af4" });
      const send = async (headers) => (await fetch(`${base}/api/event`, { method: "POST", body: vote, headers: { "content-type": "application/json", ...headers } })).status;
      assert.deepEqual([await send({}), await send({ origin: "https://evil.test" })], [204, 403]);
      const chart = await get(`${base}/api/new`);
      assert.deepEqual([chart.status, await chart.json()], [200, { songs: [] }]);
    }, { sizes: [SIZES[0]], sites: [READY] });
  } finally {
    if (READY.server) try { process.kill(-READY.server.pid); } catch { /* already gone */ }
  }

  await test("47c", "the privacy policy of the app opens from Privacy, says every word of the app's own, and leads back", async (v) => {
    const { page, tap, base } = v;
    const { CHANGED, LEAD, PRIVACY } = await import("../../tools/app-privacy-copy.ts");
    const HEADING = "Privacy policy of the app";
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(`${base}/privacy`);
      await tap(page.getByRole("link", { name: HEADING }));
      await page.waitForURL(`${base}/app-privacy`);
      await fine(v, `${HEADING}, ${colorScheme}`);
    }
    assert.deepEqual([await title(page).innerText(), await page.title()], [HEADING, `${HEADING} | Song Next Door`]);
    assert.doesNotMatch(await page.content(), /%[A-Z]+%|<!--/);
    // As text and not as HTML, every sentence in its own paragraph or point.
    const texts = await page.locator("main :is(h2, p, li)").evaluateAll((all) => all.map((e) => e.textContent));
    const words = [...LEAD, ...PRIVACY.flatMap(({ title, text }) => [title, ...text.flat()])];
    assert.deepEqual(texts.slice(0, words.length), words);
    assert.equal(texts.at(-2), `Last changed on ${CHANGED}`);
    assert.equal(await page.locator("main p a:not(.button)").count(), 1, "the way to reach us");
    await tap(page.getByRole("link", { name: "Pick a song" }));
    await ready(page);
  }, { sites: BOTH });
};
