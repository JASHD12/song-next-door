// Browser tests 58 and 58 with a letter behind it: the test copy for GitHub Pages, in a folder and without our server.
// kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const KEY = "song-next-door";
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".txt": "text/plain", ".webmanifest": "application/manifest+json" };

/** Gives out the files of a folder as GitHub Pages does: /about finds about.html, a folder wants a slash behind it, and an unknown path gets 404.html. */
async function github(root, folder) {
  const server = http.createServer(({ url }, answer) => {
    const { pathname, search } = new URL(url, "http://x");
    const send = (status, file) => {
      answer.writeHead(status, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      answer.end(readFileSync(file));
    };
    const isFile = (file) => existsSync(file) && statSync(file).isFile();
    if (pathname !== folder && !pathname.startsWith(`${folder}/`)) return answer.writeHead(404).end("another site"); // the tests fail with it
    const file = path.join(root, decodeURIComponent(pathname.slice(folder.length)));
    if (!file.startsWith(root)) return answer.writeHead(400).end();
    if (!pathname.endsWith("/") && isFile(file)) return send(200, file);
    if (!pathname.endsWith("/") && isFile(`${file}.html`)) return send(200, `${file}.html`);
    if (!pathname.endsWith("/") && existsSync(file)) return answer.writeHead(301, { location: `${pathname}/${search}` }).end();
    if (pathname.endsWith("/") && isFile(path.join(file, "index.html"))) return send(200, path.join(file, "index.html"));
    send(404, path.join(root, "404.html"));
  });
  await new Promise((done) => server.listen(0, "localhost", done));
  return { origin: `http://localhost:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

module.exports = async (kit) => {
  const { visitor, sound, fine, build, search, results, says, ready, dealt, door, cards, shows, songPages, board, stop, hear, covered, clips, panel, otherApps, SIZES, TUM_HI_HO, KESARIYA, NOBODY } = kit;
  const { listLink } = await import("../../site/src/list-link.ts");
  const FOLDER = /^VITE_FOLDER=(.*)$/m.exec(readFileSync(path.join(__dirname, "../../site/.env.pages"), "utf8"))[1];
  const asAlways = kit.test; // by another name, because .github/browser-tests.mjs looks for the numbers behind the word "test"
  /** Built when the first of these tests needs it */
  let copy;
  const inFolder = (origin, address) => address === origin + FOLDER || address.startsWith(`${origin}${FOLDER}/`);

  /** A test on the test copy. Beyond what every test looks at, nothing may ask for anything of this address outside the folder, nor lead there, and nothing is sent. */
  const test = (number, text, run, how) => asAlways(number, text, async ({ size, tap }) => {
    copy ??= build("pages", ["pages", {}]);
    const server = await github(copy, FOLDER);
    const v = await visitor({ base: server.origin }, size);
    const { page, context } = v;
    const outside = [];
    context.on("request", (q) => { if (q.url().startsWith(server.origin) && !inFolder(server.origin, q.url()) || !["GET", "HEAD"].includes(q.method())) outside.push(`${q.method()} ${q.url()}`); });
    /** Everything that this page names is in the folder too. */
    const links = async () => {
      const all = await page.evaluate(() => [...document.querySelectorAll("[href], [src]")].map((e) => (e.href?.animVal !== undefined ? new URL(e.href.animVal, location.href).href : e.href || e.src)));
      assert(all.length > 5, "the page has no links");
      assert.deepEqual(all.filter((address) => address.startsWith(server.origin) && !inFolder(server.origin, address)), [], `links out of the folder at ${page.url()}`);
    };
    try {
      await run({ ...v, size, tap, origin: server.origin, base: server.origin + FOLDER, links });
      await links();
      await sound(v, size);
      assert.deepEqual(outside, [], "the test copy left its folder, or sent something");
      assert.deepEqual(v.tubes, [], "the test copy called YouTube");
    } finally {
      await context.close();
      server.close();
    }
  }, how);
  const button = (part, name) => part.getByRole("button", { name, exact: true });
  /** No share window, and a clipboard of its own: the real one is the same for both sizes, which run side by side, each with an address of its own */
  const ownClipboard = (page) => page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async (text) => { window.copied = text; } }, configurable: true });
  });
  const at = (page) => page.evaluate(() => location.pathname + location.search + location.hash);
  const top = (page) => page.locator(".copy");

  await test(58, "the test copy works in its folder: start, search, a song, Back, a reload, a direct link, and likes stay", async ({ page, base, tap, size, links, calls }) => {
    await page.goto(base); // as people type it, without a slash
    await ready(page);
    assert.equal(await at(page), `${FOLDER}/`);
    await links();
    await top(page).getByText("Test copy.").waitFor();
    assert.equal(await page.getByText("Apple's India chart").count(), 0, "the way to the chart is not there");
    // The line stands above everything else, and covers nothing.
    const [line, head] = await page.evaluate(() => [".copy", ".top"].map((s) => { const { top, bottom } = document.querySelector(s).getBoundingClientRect(); return { top, bottom }; }));
    assert.equal(line.top, 0);
    assert(head.top >= line.bottom);
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine({ page, size }, `the start page of the test copy, ${colorScheme}`);
    }

    await search(page).fill("kesariya");
    await results(page).first().waitFor();
    await page.keyboard.press("Enter");
    await shows(page, "Kesariya");
    assert.equal(await at(page), FOLDER + songPages.get(KESARIYA));
    assert.equal(await top(page).count(), 0);
    await dealt(page);
    await links();
    const name = await door(cards(page).nth(0)).textContent();
    await tap(door(cards(page).nth(0)));
    await shows(page, name);
    const second = await at(page);
    assert(second.startsWith(`${FOLDER}/song/`));
    await page.goBack();
    await shows(page, "Kesariya");
    await page.goForward();
    await shows(page, name);
    assert.equal(await at(page), second);
    await page.reload();
    await dealt(page);
    await shows(page, name);
    await tap(page.locator(".brand"));
    await ready(page);
    assert.equal(await at(page), `${FOLDER}/`);

    // A link straight to a song. Apple answers as on the real site, and nobody counts the taps on a card.
    await page.goto(base + songPages.get(TUM_HI_HO));
    await shows(page, "Tum Hi Ho");
    await dealt(page);
    await covered(page);
    await tap(hear(board(page)));
    await stop(board(page)).waitFor();
    await tap(stop(board(page)));
    assert.equal(clips(calls).length > 0, true);
    await ownClipboard(page);
    await tap(button(board(page), "Share"));
    await says(page, "Link copied");
    assert.equal(await page.evaluate(() => window.copied), base + songPages.get(TUM_HI_HO));
    await tap(button(cards(page).nth(0), "Skip"));
    await tap(otherApps(board(page)));
    await panel(page).waitFor();
    assert.equal(await page.getByText("Wrong video?").count(), 0);
    await page.getByLabel("Which app do you use?").selectOption("Spotify");
    await tap(button(panel(page), "Close"));
    await panel(page).waitFor({ state: "detached" });
    await tap(button(board(page), "Like"));
    await tap(button(page, "Yes, keep it"));
    await page.reload();
    await button(board(page), "Liked").waitFor();
    assert.match(await board(page).locator("a.full").getAttribute("href"), /^https:\/\/open\.spotify\.com\/search\/Tum%20Hi%20Ho%20/); // the usual app is kept too
    await tap(page.locator(".yours"));
    await page.waitForFunction((address) => location.pathname + location.search === address, `${FOLDER}/?my=songs`);
    await page.locator(`a[href="${FOLDER}/?my=likes"]`).first().waitFor();
    await links();
  });

  await test("58b", "every kind of address opens on the test copy, old and wrong ones too", async ({ page, base, links }) => {
    for (const [address, heading] of [
      ["/?language=Marathi", "Marathi songs"], ["/?best=hi-1990", null], ["/?find=tum", null], ["/?my=songs", "Your songs"], ["/?my=likes", null],
      ["/?my=lately", null], ["/?my=numbers", null], ["/?my=taste", null], ["/?my=bring", null], ["/?my=mix-1", null],
    ]) {
      await page.goto(base + address);
      if (heading) await shows(page, heading);
      else await page.locator("main h1").first().waitFor();
      await links();
      assert.equal(await at(page), FOLDER + address);
    }
    // Two old forms of the address of a song
    for (const address of [`/?song=${TUM_HI_HO}`, `/song/an-old-title-${TUM_HI_HO}`]) {
      await page.goto(base + address);
      await shows(page, "Tum Hi Ho");
      await page.waitForFunction((right) => location.pathname === right, FOLDER + songPages.get(TUM_HI_HO));
    }
    // What only our server could know
    for (const [address, words] of [[`/?song=${NOBODY}`, "We don't have this song any more."], ["/?song=1999999999&chart=kn", "We don't have this song any more."], ["/?chart=india", "We have no songs from Apple's India chart right now."]]) {
      await page.goto(base + address);
      await says(page, words);
      await links();
    }
  });

  await test("58c", "a list is shared from the test copy, opens there and is kept, also when its # has become %23", async ({ page, base, tap, links }) => {
    const songs = [TUM_HI_HO, KESARIYA].map((id) => ({ id }));
    const list = listLink({ name: "Rain", songs });
    for (const address of [list, list.replace("#", "%23"), list.replace("#", "/#")]) {
      await page.goto("about:blank"); // or the browser would only jump to another #
      await page.goto(base + address);
      await shows(page, "Rain");
      await says(page, "2 songs");
      assert.equal(await at(page), FOLDER + list);
      assert.equal(await page.title(), "Rain | Song Next Door");
    }
    await links();
    await tap(page.locator(".lines a").nth(1));
    await shows(page, "Kesariya");
    await page.goBack();
    await shows(page, "Rain");
    await tap(button(page, "Keep this list"));
    await tap(button(page, "Yes, keep it"));
    await tap(page.getByRole("link", { name: "Kept. Open my copy" }));
    await page.waitForFunction((start) => (location.pathname + location.search).startsWith(start), `${FOLDER}/?my=list-`);
    await page.reload();
    await ownClipboard(page);
    await tap(button(page, "Share this list"));
    await says(page, "Link copied");
    assert.equal(await page.evaluate(() => window.copied), base + list);
    assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), [KEY]);
  });

  await test("58d", "the plain pages of the test copy say what is true there", async ({ page, base, size, tap, links }) => {
    const text = async (address, heading) => {
      const reply = await page.goto(base + address);
      assert.equal(await page.locator("h1").innerText(), heading);
      assert.equal(reply.status(), address === "/nothing-here" ? 404 : 200);
      await links();
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await fine({ page, size }, `${address}, ${colorScheme}`);
      }
      return page.locator("main").innerText();
    };
    const privacy = await text("/privacy", "Privacy");
    for (const words of ["This is a test copy of our site. It counts nothing", "GitHub runs this copy of the site, so GitHub sees your internet address."]) assert(privacy.includes(words), words);
    assert.doesNotMatch(privacy, /Cloudflare|180 days|we store:|YouTube/);
    assert.doesNotMatch(await text("/about", "About"), /shows us if our own picks/);
    await text("/terms", "Terms");
    assert.match(await text("/app-privacy", "Privacy policy of the app"), /The app does not use this test copy/);
    await text("/nothing-here", "Page not found");
    await tap(page.getByRole("link", { name: "Search for a song" }));
    await ready(page);
    for (const name of ["About", "Privacy", "Terms"]) {
      await tap(page.locator(".foot").getByRole("link", { name, exact: true }));
      await page.waitForFunction((right) => location.pathname === right, `${FOLDER}/${name.toLowerCase()}`);
      await tap(page.locator(".brand"));
      await ready(page);
    }
  });

  await test("58e", "the files of the test copy: every page stays out of search engines and says what it may load, and nothing leads out of the folder", async ({ page, base }) => {
    await page.goto(`${base}/`);
    const pages = [...readdirSync(copy).filter((name) => name.endsWith(".html")), ...readdirSync(path.join(copy, "song")).map((name) => `song/${name}`)];
    assert(pages.length > 12_000);
    for (const name of pages) {
      const html = readFileSync(path.join(copy, name), "utf8");
      assert.equal(html.match(/<meta name="robots" content="noindex"/g)?.length, 1, `${name}: noindex`);
      const policy = html.indexOf(`<meta http-equiv="Content-Security-Policy" content="default-src 'self';`);
      assert(policy > 0 && policy < html.search(/<link|<script/), `${name}: no policy before the first file`);
      const out = [...html.matchAll(/(?:href|src)="(\/[^"]*)"/g)].map(([, address]) => address).filter((address) => !address.startsWith(`${FOLDER}/`));
      assert.deepEqual(out, [], name);
      assert(!html.includes(`${FOLDER}${FOLDER}`), name);
    }
    const manifest = JSON.parse(readFileSync(path.join(copy, "manifest.webmanifest"), "utf8"));
    assert.deepEqual([manifest.start_url, manifest.scope], [`${FOLDER}/`, `${FOLDER}/`]);
    for (const { src } of manifest.icons) assert.equal((await fetch(new URL(src, base))).status, 200, src);
    const names = readdirSync(copy);
    assert(names.includes(".nojekyll"));
    assert.deepEqual(["_headers", "app.json", ".well-known"].filter((name) => names.includes(name)), []);
    // The policy counts: a script from elsewhere does not run. The browser says so in the console, which would fail the test, so this is a page of its own.
    const other = await page.context().newPage();
    await other.goto(`${base}/`);
    const refused = await other.evaluate(() => new Promise((done) => {
      document.addEventListener("securitypolicyviolation", (e) => done(e.effectiveDirective));
      document.head.append(Object.assign(document.createElement("script"), { textContent: "window.bad = true" }));
    }));
    assert.equal(refused, "script-src-elem");
    await other.close();
  }, { sizes: [SIZES[0]] });
};
