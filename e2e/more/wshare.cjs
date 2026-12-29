// Browser tests 37 and 37 with a letter behind it: a list that somebody shares. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const http = require("node:http");
const { CHART, feed } = require("../fake-apple.cjs");

const KEY = "song-next-door";
/** No song has this number. The one of the other tests is too large for a link */
const GONE = 9_000_000_001;
const NAME = "Rain ☔ <b>songs</b>";

/** A server of our own in front of the site, which writes down everything that a browser tells the site. */
async function listener(base) {
  const heard = [];
  const server = http.createServer((ask, answer) => {
    const body = [];
    ask.on("data", (part) => body.push(part));
    ask.on("end", () => {
      heard.push(`${ask.method} ${ask.url} ${JSON.stringify(ask.headers)} ${Buffer.concat(body)}`);
      // A connection of its own for each request: one that is used again may just be closing at the other end.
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
  const { test, visitor, sound, fine, says, shows, ready, songAt, here, SIZES, TUM_HI_HO, KESARIYA } = kit;
  const { listLink } = await import("../../site/src/list-link.ts");
  const linkOf = (name, ids) => listLink({ name, songs: ids.map((id) => ({ id })) });
  const lines = (page) => page.locator(".lines li").evaluateAll((all) => all.map((li) => [li.querySelector(".place, .now").textContent, li.querySelector(".name").textContent, li.querySelector(".why")?.textContent ?? ""]));
  const numbered = (songs) => songs.map(({ name }, i) => [String(i + 1), name, ""]);
  const songs = () => [2100, 7, 900, 3, 4500, 41, 12, 1300].map(songAt);
  const liked = ({ id, name, singer }, i) => ({ id, title: name, singer, at: 1_750_000_000_000 - i });
  /** A visitor who has likes and has said yes to keeping them, or has not been asked yet */
  const seed = (page, record) => page.addInitScript(([key, text]) => { if (!localStorage.getItem(key)) localStorage.setItem(key, text); }, [KEY, JSON.stringify({ agreed: 0, keep: false, small: false, may: "yes", lately: [], lists: [], likes: [], ...record })]);
  const stored = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const all = { sites: kit.BOTH };
  const { FULL, dock, agree, plays } = kit;

  await test(37, "a shared list opens on another phone in the same order, and our server never hears of it", async ({ base, size, tap, page: first }) => {
    const server = await listener(base);
    const friend = await visitor({ base: server.base }, size);
    try {
      const { page } = friend;
      const list = songs();
      const link = linkOf(NAME, list.map(({ id }) => id));
      await page.goto(server.base + link);
      await shows(page, NAME);
      await says(page, "8 songs");
      await says(page, "A list that somebody shared with you");
      assert.deepEqual(await lines(page), numbered(list));
      assert.equal(await page.title(), `${NAME} | Song Next Door`);
      assert.equal(await page.locator("h1 b").count(), 0, "a name is text, never a part of the page");
      for (const colorScheme of ["light", "dark"]) {
        await page.emulateMedia({ colorScheme });
        await fine({ page, size }, `a shared list, ${colorScheme}`);
      }
      // From a song of it and back again.
      const third = page.locator(".lines a").nth(2);
      await tap(third);
      await shows(page, list[2].name);
      await page.goBack();
      await shows(page, NAME);
      assert.equal(await here(page), "/list");
      await tap(button(page, "Keep this list"));
      await page.getByRole("link", { name: "Kept. Open my copy" }).waitFor();
      await friend.page.reload();
      await says(page, "8 songs");
      const [, text] = link.split("#");
      const secret = [text, text.slice(0, 40), text.slice(-40), encodeURIComponent(NAME), "Rain", "☔", ...list.slice(3).map(({ id }) => String(id))];
      assert(server.heard.length > 5 && server.heard.some((line) => line.startsWith("GET /list ")), "the page did not come through the server that listens");
      assert.deepEqual(server.heard.filter((line) => secret.some((part) => line.includes(part))), [], "the server heard of the list");
      await sound(friend, size);
    } finally {
      await friend.context.close();
      server.close();
    }
    // A long one: 200 songs, all there at once.
    const many = Array.from({ length: 200 }, (_, i) => songAt(5 * i + 3));
    await first.goto(base + linkOf("A name that is much longer than the title of any song could ever be, so it gets small", many.map(({ id }) => id)));
    await says(first, "200 songs");
    assert.deepEqual(await lines(first), numbered(many));
    await first.locator(".lines a").last().scrollIntoViewIfNeeded();
    await tap(first.locator(".lines a").last());
    await shows(first, many.at(-1).name);
    await first.goBack();
    await says(first, "200 songs");
    await first.waitForFunction(() => { const { top, bottom } = [...document.querySelectorAll(".lines a")].at(-1).getBoundingClientRect(); return top > 0 && bottom <= innerHeight; });
  }, all);

  await test("37g", "the page of shared lists is drawn by the build, with and without a slash at its end, and its preview names no list", async ({ page, base }) => {
    await kit.asBuilt(page, `${base}/list`);
    const [reply, start] = await Promise.all(["/list", "/"].map((address) => fetch(base + address)));
    const [html, first] = [await reply.text(), await start.text()];
    assert.equal(reply.status, 200);
    assert.equal(reply.headers.get("referrer-policy"), "strict-origin");
    assert.equal(reply.headers.get("content-security-policy"), start.headers.get("content-security-policy"));
    const files = (text) => [...text.matchAll(/(?:src|href)="(\/(?:assets|fonts)\/[^"]+)"/g)].map(([, name]) => name);
    assert(files(html).length > 2);
    assert.deepEqual(files(html), files(first), "it loads other files than the start page");
    assert.match(html, /<title>A shared list \| Song Next Door<\/title>/);
    assert.match(html, /<meta name="robots" content="noindex"/);
    assert.match(html, /<meta property="og:title" content="A list of songs for you"/);
    assert.doesNotMatch(html, /og:url/);
    // A slash at the end: the server leads to the page without one, and the browser takes the list along.
    const link = linkOf(NAME, [KESARIYA, TUM_HI_HO]);
    await page.goto(base + link.replace("#", "/#"));
    await says(page, "2 songs");
    assert.equal(await page.evaluate(() => location.href), base + link);
    // The start page is no list any more, whatever stands behind it.
    await page.goto(`${base}/${link.slice(link.indexOf("#"))}`);
    await ready(page);
    assert.equal(await page.title(), "Song Next Door");
  }, { ...all, sizes: [SIZES[0]] });

  await test("37h", "a link whose # a program has written as %23 still opens the list, and Back does not lead to a page that is not there", async ({ page, base }) => {
    const link = linkOf(NAME, [KESARIYA, TUM_HI_HO]);
    await page.goto(base);
    await ready(page);
    for (const sign of ["%23", "/%23"]) {
      await page.goto(base + link.replace("#", sign));
      await shows(page, NAME);
      await says(page, "2 songs");
      assert.equal(await page.evaluate(() => location.href), base + link);
      await page.goBack();
      await ready(page);
      assert.equal(await here(page), "/");
    }
    await page.goto(`${base}/list%23`);
    await shows(page, "Page not found");
  }, { ...all, sizes: [SIZES[0]] });

  await test("37b", "Keep this list stores nothing before a yes, and leads to the visitor's own copy", async ({ page, base, tap }) => {
    const list = songs();
    const address = base + linkOf(NAME, list.map(({ id }) => id));
    await page.goto(address);
    await tap(button(page, "Keep this list"));
    const copy = page.getByRole("link", { name: "Kept. Open my copy" });
    await copy.waitFor();
    assert.equal(await copy.evaluate((a) => a === document.activeElement), true, "the reading position is lost");
    assert.equal(await page.evaluate(() => localStorage.length), 0, "something was stored before a yes");
    assert.equal(await button(page, "Keep this list").count(), 0);
    await tap(copy);
    await shows(page, NAME);
    assert.match(await here(page), /^\/\?my=list-\d+$/);
    await page.goBack();
    await copy.waitFor();
    // Without a yes it is gone with the page. After a yes it stays, once.
    await page.reload();
    await button(page, "Keep this list").waitFor();
    assert.equal(await copy.count(), 0);
    await seed(page, {});
    await page.reload();
    await tap(button(page, "Keep this list"));
    await copy.waitFor();
    const { lists } = await stored(page);
    assert.deepEqual(lists.map(({ name, songs }) => [name, songs.map(({ id, title, singer }) => [id, title, singer])]), [[NAME, list.map(({ id, name, singer }) => [id, name, singer])]]);
    await page.reload();
    await copy.waitFor();
    // Nobody can keep more lists than fit.
    await page.evaluate(([key, songs]) => localStorage.setItem(key, JSON.stringify({ may: "yes", lists: Array.from({ length: 100 }, (_, i) => ({ id: i + 1, name: `List ${i}`, made: 1, songs })) })), [KEY, [liked(list[0], 0)]]);
    await page.reload();
    await tap(button(page, "Keep this list"));
    await says(page, "You have 100 lists already, and no more fit. Delete one first.");
  }, { ...all, sizes: [SIZES[0]] });

  await test("37c", "a shared list and the visitor's likes take turns, songs in both first, and Back finds the mix again", async ({ page, base, size, tap }) => {
    const list = songs().slice(0, 4);
    const mine = [songAt(60), list[2], songAt(61), list[1], ...[62, 63, 64, 65, 66].map(songAt)];
    const address = base + linkOf("Friday", list.map(({ id }) => id));
    await page.goto(address);
    await says(page, "4 songs");
    assert.equal(await button(page, "Mix it with my likes").count(), 0, "without likes there is nothing to mix");
    await seed(page, { likes: mine.map(liked) });
    await page.reload();
    await tap(button(page, "Mix it with my likes"));
    const mixed = [[list[1], "In both"], [list[2], "In both"], [list[0], ""], [mine[0], "From your likes"], [list[3], ""], [mine[2], "From your likes"], [mine[4], "From your likes"], [mine[5], "From your likes"]];
    const turns = mixed.map(([{ name }, why], i) => [String(i + 1), name, why]);
    await says(page, "8 songs, with your likes in turns. First the 2 in both");
    assert.deepEqual(await lines(page), turns);
    await fine({ page, size }, "a mix");
    await tap(page.locator(".lines a").nth(3));
    await shows(page, mine[0].name);
    await page.goBack();
    await says(page, "8 songs, with your likes in turns. First the 2 in both");
    assert.deepEqual(await lines(page), turns);
    await tap(button(page, "Keep this list"));
    await page.getByRole("link", { name: "Kept. Open my copy" }).waitFor();
    assert.deepEqual((await stored(page)).lists.map(({ name, songs }) => [name, songs.map(({ id }) => id)]), [["Friday and my likes", mixed.map(([{ id }]) => id)]]);
    await tap(button(page, "Without my likes"));
    await says(page, "4 songs");
    assert.deepEqual(await lines(page), numbered(list));
    await button(page, "Keep this list").waitFor(); // the list alone is not kept yet
  });

  await test("37d", "a link that is not whole says so, another list at the same address comes at once, and songs that we do not have are counted", async ({ page, base, size, tap }) => {
    const [one, two] = [linkOf("One", [TUM_HI_HO, KESARIYA]), linkOf("", [KESARIYA])];
    const broken = "This link does not work";
    for (const link of [one.slice(0, -3), one.replace(/.$/, (c) => (c === "a" ? "b" : "a")), "/list", "/list#hello", "/list#%3Cscript%3E"]) {
      await page.goto("about:blank");
      await page.goto(base + link);
      await shows(page, broken);
    }
    await fine({ page, size }, "a link that is not whole");
    // Only what stands behind the # changes: the browser loads nothing, and the page shows the other list.
    await page.evaluate((link) => { window.same = true; location.href = link; }, one);
    await shows(page, "One");
    assert.deepEqual((await lines(page)).map(([, name]) => name), ["Tum Hi Ho", "Kesariya"]);
    assert.equal(await page.title(), "One | Song Next Door");
    await page.evaluate((link) => { location.href = link; }, two);
    await shows(page, "A shared list");
    await says(page, "1 song");
    await page.goBack();
    await shows(page, "One");
    await page.goBack();
    await shows(page, broken);
    assert.equal(await page.evaluate(() => window.same), true, "the page was loaded anew");
    await tap(page.getByRole("link", { name: "Pick a song" }));
    await ready(page);

    // A song that nobody knows, and one that comes with the chart a moment later. When it is there, the list is whole, and in its order.
    const chart = [{ id: 1999999999, title: "Song of the Chart", credit: "Test Singer", album: "Test Film", year: 2026, genre: "Bollywood", explicit: false }];
    const link = linkOf("New ones", [KESARIYA, 1999999999, GONE, TUM_HI_HO]);
    let give, given;
    const wait = () => { given = new Promise((done) => { give = done; }); };
    wait();
    await page.route("**/api/new", async (route) => {
      await given;
      await route.fulfill({ json: { version: "x", songs: chart } });
    });
    await page.goto(base + link);
    await says(page, "Loading songs…");
    await shows(page, "New ones");
    assert.equal(await page.locator(".lines").count(), 0);
    give();
    await says(page, "3 songs, and 1 that we do not have");
    assert.deepEqual((await lines(page)).map(([, name]) => name), ["Kesariya", "Song of the Chart", "Tum Hi Ho"]);
    // Our own server hangs: three seconds, not longer. What comes after that does not turn up in the list any more.
    wait();
    await page.goto("about:blank");
    await page.goto(base + link);
    await says(page, "2 songs, and 2 that we do not have");
    give();
    await kit.sleep(300);
    assert.equal((await lines(page)).length, 2);
    // None of them is here.
    await page.unroute("**/api/new");
    await page.goto("about:blank");
    await page.goto(base + linkOf("From tomorrow", [GONE]));
    await says(page, "None of these songs is on this site now. Start with another one:");
    await fine({ page, size }, "a list without a song of ours");
  });

  await test("37f", "songs of the chart that come too late move nothing, but they are counted and kept, in their order", async ({ page, base, size, tap }) => {
    const chart = [{ id: 1999999999, title: "Song of the Chart", credit: "Test Singer", album: "Test Film", year: 2026, genre: "Bollywood", explicit: false }];
    let give;
    const hang = async () => {
      const given = new Promise((done) => { give = done; });
      await page.unroute("**/api/new");
      await page.route("**/api/new", async (route) => { await given; await route.fulfill({ json: { songs: chart } }); });
      await page.goto("about:blank");
    };
    const shown = async () => (await lines(page)).map(([, name]) => name);
    const late = "1 more song came late. It is in the copy that you keep.";
    await hang();
    await page.goto(base + linkOf("New ones", [KESARIYA, 1999999999, GONE, TUM_HI_HO]));
    await says(page, "2 songs, and 2 that we do not have");
    const top = () => page.locator(".lines").evaluate((e) => e.getBoundingClientRect().top);
    const before = await top();
    give();
    await says(page, "3 songs, and 1 that we do not have");
    await says(page, late);
    assert.deepEqual(await shown(), ["Kesariya", "Tum Hi Ho"]);
    assert.equal(await top(), before, "the list has moved");
    await fine({ page, size }, "a shared list with late songs");
    await tap(button(page, "Keep this list"));
    await tap(page.getByRole("link", { name: "Kept. Open my copy" }));
    await page.locator("h1").filter({ hasText: "New ones" }).waitFor();
    await page.getByText("Song of the Chart").first().waitFor();
    await page.goBack();
    await says(page, "3 songs, and 1 that we do not have");
    assert.deepEqual(await shown(), ["Kesariya", "Song of the Chart", "Tum Hi Ho"]);
    assert.equal(await page.getByText(late).count(), 0);
    // A list of nothing but late songs: there is no line yet that could move.
    await hang();
    await page.goto(base + linkOf("All new", [1999999999]));
    await says(page, "None of these songs is on this site now. Start with another one:");
    give();
    await says(page, "1 song");
    assert.deepEqual(await shown(), ["Song of the Chart"]);
  }, { sizes: [SIZES[0]] });

  await test("37i", "a song from the chart of a language arrives with a shared list: Apple is asked for that chart only, and only by whoever lacks the song", async ({ page, base, tap }) => {
    const asked = [];
    page.on("request", (q) => { if (q.url().includes("/api/")) asked.push(q.url().slice(base.length)); else if (/apple\.com/.test(q.url())) asked.push(CHART.exec(q.url())?.[1] ?? q.url()); });
    const kannada = { id: 1999999998, title: "Hosa Haadu Namma", singer: "Test Singer", at: 5, chart: "kn" };
    const KANNADA = "100036"; // Apple's number of the genre
    const answer = [{ id: kannada.id, title: kannada.title, credit: "Test Singer", album: "Test Film", year: 2026, genre: "Kannada", explicit: false }];
    await page.route(CHART, (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, json: feed(CHART.exec(route.request().url())[1] === KANNADA ? answer : []) }));
    // Whoever kept the song shares it with its language, also before that chart is loaded.
    await page.addInitScript(() => { Object.defineProperty(navigator, "share", { value: async ({ url }) => { window.sent = url; } }); });
    const list = [KESARIYA, TUM_HI_HO].map((id, i) => ({ id, title: `Song ${i}`, singer: "", at: 5 }));
    await seed(page, { lists: [{ id: 7, name: "New ones", made: 5, songs: [list[0], kannada, list[1]] }] });
    await page.goto(`${base}/?my=list-7`);
    await tap(button(page, "Share this list"));
    const link = await page.waitForFunction(() => window.sent).then((sent) => sent.jsonValue());
    assert(asked.every((address) => address === "/api/new"), `asked for ${asked}`);
    asked.length = 0;
    // The friend.
    await page.goto(link);
    await says(page, "3 songs");
    assert.deepEqual((await lines(page)).map(([, name]) => name), ["Kesariya", "Hosa Haadu Namma", "Tum Hi Ho"]);
    assert.deepEqual(asked.sort(), ["/api/new", KANNADA].sort(), "Apple may hear of the language, and nobody of a song");
    await tap(page.locator(".lines a").nth(1));
    await shows(page, "Hosa Haadu Namma");
    assert.equal(await here(page), `/?song=${kannada.id}&chart=kn`);
    // Nobody else asks: neither a list without such a song, nor one whose songs are all here.
    for (const songs of [[{ id: KESARIYA }, { id: GONE }], [{ id: KESARIYA, chart: "kn" }, { id: TUM_HI_HO }]]) {
      asked.length = 0;
      await page.goto(`${base}/about`);
      await page.goto(base + listLink({ name: "Others", songs }));
      await says(page, songs[1].id === GONE ? "1 song, and 1 that we do not have" : "2 songs");
      await page.waitForLoadState("networkidle");
      assert.deepEqual(asked, ["/api/new"]);
    }
    // The chart does not come: the rest of the list is there.
    await page.unroute(CHART);
    await page.route(CHART, (route) => route.abort());
    await page.goto(`${base}/about`);
    await page.goto(link);
    await says(page, "2 songs, and 1 that we do not have");
  }, all);

  await test("37e", "YouTube never hears on which page a song plays, nor what stands in a shared list", async ({ page, base, tubes, tap }) => {
    const list = [KESARIYA, TUM_HI_HO];
    const link = linkOf(NAME, list);
    await page.goto(base + link);
    await tap(button(page, "Play all"));
    await agree(page, tap);
    await plays(page, { id: KESARIYA, name: "Kesariya" });
    const told = tubes.filter((url) => url.includes("/embed/"));
    assert.deepEqual(told.map((url) => new URL(url).searchParams.get("forigin")), [`${base}/`]);
    // The address is as it was, so that the list survives a reload and Back.
    assert.equal(await page.evaluate(() => location.href), base + link);
    await tap(button(dock(page), "Close"));
    await page.reload();
    await says(page, "2 songs");
  }, { sites: [FULL] });
};
