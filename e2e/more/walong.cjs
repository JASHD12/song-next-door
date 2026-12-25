// Browser tests 90 to 94: "Copy my songs to another device", from one device to another. How the link is written is tested in site/test/along.spec.ts.
const assert = require("node:assert/strict");
const http = require("node:http");

const KEY = "song-next-door";
const NAME = "बारिश ☔ <b>songs</b>";
const DAY = 86_400_000;

/** A server of our own in front of the site, which writes down everything that a browser tells the site. */
async function listener(base) {
  const heard = [];
  const server = http.createServer((ask, answer) => {
    const body = [];
    ask.on("data", (part) => body.push(part));
    ask.on("end", () => {
      heard.push(`${ask.method} ${ask.url} ${JSON.stringify(ask.headers)} ${Buffer.concat(body)}`);
      const on = http.request(base + ask.url, { agent: false, method: ask.method, headers: { ...ask.headers, host: new URL(base).host, connection: "close" } }, (back) => {
        answer.writeHead(back.statusCode, back.headers);
        back.pipe(answer);
      });
      on.on("error", () => answer.destroy());
      on.end(Buffer.concat(body));
    });
  });
  await new Promise((done) => server.listen(0, "localhost", done));
  return { base: `http://localhost:${server.address().port}`, heard, close: () => { server.closeAllConnections(); server.close(); } };
}

module.exports = async (kit) => {
  const { test, visitor, sound, fine, shows, songAt, here, ready, SIZES, BOTH } = kit;
  const now = Date.now();
  /** These words are somewhere on the page, perhaps with others around them */
  const says = (page, text) => page.getByText(text).first().waitFor();
  const kept = (count, from = 0) => Array.from({ length: count }, (_, i) => {
    const { id, name, singer } = songAt((from + i * 37) % 14_000);
    return { id, title: name, singer, at: now - i * DAY / 5 };
  });
  /** None of the songs that the start page shows to everybody, and for whose covers it asks Apple */
  const RECORD = { likes: kept(30, 3001), lately: kept(10, 500), seen: kept(12, 505), usual: "YouTube Music", lists: [{ id: 77, name: NAME, made: 1, songs: kept(8, 9) }, { id: 78, name: "Road", made: 1, songs: kept(3, 2) }] };
  const ids = (songs) => songs.map(({ id }) => id);
  /** What a visitor has kept, once: a reload finds what the page has written since. Copied text stays in window.copied. */
  const seed = (page, record) => page.addInitScript(([key, text]) => {
    if (text && !localStorage.getItem(key)) localStorage.setItem(key, text);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text) => { window.copied = text; } } });
    delete Navigator.prototype.share;
  }, [KEY, record && JSON.stringify({ agreed: 0, keep: false, small: false, may: "yes", likes: [], lately: [], lists: [], ...record })]);
  const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  /** On a device that keeps songs already, and on one where nobody has said yes yet */
  const ADD = "Add them to my songs";
  const KEEP = "Yes, add and keep them";
  /** The link that the page on the first device gives */
  const linkOf = async ({ page, base, tap }, record = RECORD) => {
    await seed(page, record);
    await page.goto(`${base}/?my=along`);
    await tap(button(page, "Copy the link"));
    await button(page, "Link copied").waitFor();
    return page.evaluate(() => window.copied);
  };
  const looks = async (v, what) => {
    for (const colorScheme of ["light", "dark"]) {
      await v.page.emulateMedia({ colorScheme });
      await fine(v, `${what}, ${colorScheme}`);
    }
  };
  /** A second device, which gets `record` first. run gets it with its own base */
  const second = async (v, record, run, base = v.base, mode, sizes) => {
    const other = await visitor({ base }, sizes ?? v.size, mode);
    try {
      await seed(other.page, record);
      await run({ ...other, size: v.size, tap: v.tap });
      await sound(other, v.size);
    } finally {
      await other.context.close();
    }
  };

  await test(90, "likes, lists and history go from one device to another, only after a tap; no request says a word of them, and the address forgets them", async (v) => {
    const { base, tap, size } = v;
    const server = await listener(base);
    // The first device goes through the server that listens too.
    const first = await visitor({ base: server.base }, size);
    const { page } = first;
    try {
      // From "Your songs" to the code.
      await seed(page, RECORD);
      await page.goto(`${server.base}/?my=songs`);
      await tap(page.getByRole("link", { name: "Copy my songs to another device" }));
      await shows(page, "Copy my songs to another device");
      await says(page, "63 songs (30 liked, 11 more in lists, 22 more from your history), 2 lists and your music app");
      await page.getByRole("img", { name: "QR code with your songs" }).waitFor();
      await says(page, "This is a copy, made once.");
      await says(page, "Send it only to yourself.");
      await looks({ page, size }, "the code");
      const link = await linkOf({ page, base: server.base, tap });
      assert(link.startsWith(`${server.base}/?my=along#1`), link.slice(0, 60));
      const code = link.split("#")[1];

      await second(v, null, async ({ page: other, tap, context }) => {
        const asked = [];
        other.on("request", (r) => asked.push(`${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ""}`));
        // Where the address was when each file was asked for: nothing but the page itself and its first files comes before our script.
        await other.goto(`${server.base}/`);
        await ready(other);
        await other.goto(link);
        await shows(other, "Songs from your other device");
        await says(other, "63 songs (30 liked, 11 more in lists, 22 more from your history), 2 lists and your music app");
        assert.equal(await other.evaluate(() => location.href), `${server.base}/?my=along`);
        assert.equal(await other.locator("h1 b, .notice b").count(), 0, "a name is text, never a part of the page");
        await other.getByText(NAME).first().waitFor();
        await says(other, "still keep the whole link in their list of visited pages");
        await looks({ page: other, size }, "what comes");
        assert.equal(await other.evaluate(() => localStorage.length), 0, "something was stored before a yes");
        await other.getByRole("heading", { name: "Keep them on this device?" }).waitFor();
        await tap(button(other, KEEP));
        await shows(other, "Your songs are here");
        assert.equal(await other.evaluate(() => document.activeElement.id), "title");
        assert.equal(await other.locator(".keep").count(), 0, "a second question that can be overlooked");
        const mine = await stored(other);
        assert.deepEqual(ids(mine.likes), ids(RECORD.likes));
        assert.deepEqual(ids(mine.lately), ids(RECORD.lately));
        assert.deepEqual(ids(mine.seen), ids(RECORD.seen));
        assert.equal(mine.usual, "YouTube Music");
        assert.deepEqual(mine.lists.map(({ id, name, songs }) => [id, name, ids(songs)]), RECORD.lists.map(({ id, name, songs }) => [id, name, ids(songs)]));
        assert.deepEqual(mine.likes.map(({ title, singer }) => [title, singer]), RECORD.likes.map(({ title, singer }) => [title, singer]));
        await looks({ page: other, size }, "what came");
        // Back leads to the page before, and none of the steps has the code.
        await other.goBack();
        await ready(other);
        await other.goForward();
        await shows(other, "Copy my songs to another device");
        assert.equal(await other.evaluate(() => location.href), `${server.base}/?my=along`);
        const parts = [code.slice(0, 40), code.slice(-40), code.slice(100, 130), encodeURIComponent("बारिश"), ...ids(RECORD.likes).slice(0, 5).map(String)];
        assert(asked.length > 5 && server.heard.length > 5);
        for (const line of [...asked, ...server.heard]) assert(!parts.some((part) => line.includes(part)), `a request tells of the songs: ${line.slice(0, 200)}`);
        const session = await context.newCDPSession(other);
        const { entries } = await session.send("Page.getNavigationHistory");
        assert(entries.length > 1);
        // (What somebody typed or pasted there, Chrome remembers beside it until the tab is closed. The page itself says that Chrome keeps the link.)
        assert(!entries.some(({ url }) => url.includes(code.slice(0, 40))), "a step of the browser's history still has the code");
      }, server.base);
      await sound(first, size);
    } finally {
      await first.context.close();
      server.close();
    }
  }, { sites: BOTH });

  await test(91, "what is on the second device stays, a second time adds nothing, a no and a reload add nothing", async (v) => {
    const link = await linkOf(v);
    const mine = { likes: kept(5, 9000).map((song) => ({ ...song, at: song.at - 400 * DAY })), lists: [{ id: 77, name: "Named anew", made: 1, songs: kept(1, 9) }] };
    await second(v, mine, async ({ page, tap }) => {
      await page.goto(link);
      await button(page, ADD).waitFor();
      await page.reload();
      await shows(page, "Open the link once more");
      assert.deepEqual(ids((await stored(page)).likes), ids(mine.likes));
      await page.goto(v.base);
      await page.goto(link);
      await tap(button(page, "No, thank you"));
      await page.waitForURL(`${v.base}/`);
      await page.locator("h1", { hasText: "Songs from" }).waitFor({ state: "detached" });
      assert.equal(await here(page), "/");
      assert.deepEqual(ids((await stored(page)).likes), ids(mine.likes));
      // The next link is opened where the page is already there: only what stands behind the # is new.
      await page.goto(`${v.base}/?my=along`);
      await shows(page, "Copy my songs to another device");
      await page.evaluate((to) => { location.href = to; }, link);
      await tap(button(page, ADD));
      await shows(page, "Your songs are here");
      const { likes, lists } = await stored(page);
      assert.deepEqual(ids(likes), [...ids(RECORD.likes), ...ids(mine.likes)]);
      assert.deepEqual(lists.map(({ name, songs }) => [name, songs.length]), [["Named anew", 8], ["Road", 3]]);
      await tap(page.getByRole("link", { name: "Open your songs" }));
      await shows(page, "Your songs");
      await page.goto(link);
      await says(page, "is here already");
      assert.equal(await button(page, ADD).count(), 0);
    });
  });

  await test(92, "links that are cut, changed or newer, an empty device, and too many songs each get a sentence and a way on", async (v) => {
    const { page, base, tap } = v;
    const link = await linkOf(v);
    await second(v, null, async ({ page: other, tap }) => {
      for (const wrong of [link.slice(0, -30), link.replace("#1", "#1A"), `${base}/?my=along#hello`, `${base}/?my=along#%F0%9F`, `${base}/?my=along#<b>x</b>`]) {
        await other.goto(base);
        await other.goto(wrong);
        await shows(other, "This link does not work");
        assert.equal(await other.evaluate(() => location.href), `${base}/?my=along`);
      }
      await looks({ page: other, size: v.size }, "a broken link");
      // Its # became %23 on its way: it works all the same.
      await other.goto(link.replace("#", "%23"));
      await button(other, KEEP).waitFor();
      assert.equal(await other.evaluate(() => location.href), `${base}/?my=along`);
      const text = "20";
      const sum = [...text].reduce((left, sign) => left * 36 + parseInt(sign, 36), 0).toString(36).toUpperCase().padStart(5, "0");
      await other.goto(base);
      await other.goto(`${base}/?my=along#${text}${sum}`);
      await shows(other, "This link is newer than this page");
      await tap(button(other, "Load anew"));
      await shows(other, "Open the link once more");
      await tap(other.locator(".notice").getByRole("link", { name: "Your songs" }));
      await other.goto(`${base}/?my=along`);
      await says(other, "There is nothing on this device yet.");
      await looks({ page: other, size: v.size }, "an empty device");
    });
    // More than the code has room for, and more than the link.
    for (const [count, sentence] of [[300, "The link takes all of them."], [1500, "To take everything, save a copy as a file."]]) {
      await page.evaluate(([key, likes]) => localStorage.setItem(key, JSON.stringify({ may: "yes", likes })), [KEY, kept(count)]);
      await page.reload();
      await says(page, `of your ${count.toLocaleString("en-IN")} songs, the newest likes and lists first`);
      await says(page, sentence);
      await page.getByRole("img", { name: "QR code with your songs" }).waitFor();
      await tap(button(page, "Copy the link"));
      await button(page, "Link copied").waitFor();
      const long = await page.evaluate(() => window.copied);
      assert(long.length <= 4000, `the link has ${long.length} signs`);
      await second(v, { likes: [] }, async ({ page: other, tap }) => {
        await other.goto(long);
        await tap(button(other, KEEP));
        await shows(other, "Your songs are here");
        const came = ids((await stored(other)).likes);
        assert(count === 300 ? came.length === 300 : came.length > 500 && came.length < 1500, `${came.length} came`);
        assert.deepEqual(came, ids(kept(count)).slice(0, came.length));
      });
    }
    await fine(v, "a large collection");
    const [file] = await Promise.all([page.waitForEvent("download"), tap(button(page, "Save a copy"))]);
    assert.match(file.suggestedFilename(), /^song-next-door-.*\.json$/);
  });

  await test(93, "both pages with the keyboard alone, at 320 pixels, and with letters twice as large", async (v) => {
    const { page } = v;
    const link = await linkOf(v);
    const press = async (page, name) => {
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press("Tab");
        if (await page.evaluate((name) => document.activeElement.textContent === name, name)) return page.keyboard.press("Enter");
      }
      assert.fail(`the keyboard does not reach ${name}`);
    };
    await page.reload();
    await button(page, "Copy the link").waitFor();
    await page.evaluate(() => { window.copied = ""; });
    await press(page, "Copy the link");
    await button(page, "Link copied").waitFor();
    assert.equal(await page.evaluate(() => window.copied), link);
    await second(v, null, async ({ page: other }) => {
      await other.goto(link);
      await button(other, KEEP).waitFor();
      for (const letters of ["", "200%"]) {
        for (const one of [page, other]) {
          await one.setViewportSize({ width: 320, height: 640 });
          await one.evaluate((size) => { document.documentElement.style.fontSize = size; }, letters);
          const wide = await one.evaluate(() => {
            const out = [...document.querySelectorAll("main *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.textContent.slice(0, 40));
            return [document.documentElement.scrollWidth, ...out];
          });
          assert.deepEqual(wide, [320], `letters ${letters || "as usual"}`);
        }
      }
      await press(other, KEEP);
      await shows(other, "Your songs are here");
    });
  }, { sizes: [SIZES[1]] });

  await test(94, "it works while our server's own part and Apple are off, and a browser that does not let us copy shows the link", async (v) => {
    const link = await linkOf(v);
    await v.page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error("no"); }; });
    await v.tap(v.page.locator(".two-ways .button").first());
    assert.equal(await v.page.getByLabel("Copy this link:").inputValue(), link);
    await second(v, null, async ({ page, tap }) => {
      await page.route("**/api/**", (route) => route.abort());
      await page.goto(link);
      await tap(button(page, "Add them only for now"));
      await says(page, "They go when you close this page.");
      assert.equal(await page.evaluate(() => localStorage.length), 0);
      await tap(button(page, "Keep them on this device"));
      assert.equal((await stored(page)).likes.length, 30);
    }, v.base, "down");
  }, { mode: "down" });
};
