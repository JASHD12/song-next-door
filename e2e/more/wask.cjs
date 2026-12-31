// Browser tests 95 to 95s: "Ask for a song". 95 looks at a site without it, 95o at the site as it is, 95p and 95q at one whose database is not ready or whose day
// is used up. Behind the others stands our server's own code with a stand-in for Cloudflare's models: tools/ask/stand-in-server.ts. No test asks a real model:
// the local server has none either, "wrangler dev --local" gives an error in their place.
// kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { existsSync, readdirSync, readFileSync } = require("node:fs");
const path = require("node:path");
const { gzipSync } = require("node:zlib");
const { alone } = require("../end.cjs");

module.exports = async (kit) => {
  const { test, end, fine, ready, search, shows, says, here, title, cards, hear, file, sleep, sql, SIZES, PLAIN, TUM_HI_HO } = kit;
  const NARROW = { width: 320, height: 640 };
  const ADDRESS = "/?my=ask";
  const SAD = "Something sad from old Hindi films, for a rainy evening";
  const NINETIES = "Kumar Sanu in the nineties"; // our facts decide, and no model has to read the list
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const box = (page) => page.locator("#wish");
  const yes = (page) => button(page, "Yes, I agree");
  const chosen = (page) => page.locator(".answer .card");
  const trail = (page) => page.locator(".trail");
  const door = (page) => page.locator(".search").getByRole("link", { name: /Ask for a song/ });

  /** The way back: ASK "off", in the build and on the server */
  const OFF = { name: "ask-off", base: `http://localhost:${PLAIN.port + 8}`, port: PLAIN.port + 8, switches: ["without-full-songs", { VITE_ASK: "off" }], vars: ["--var", "ASK:off"] };
  await test(95, "switched off, \"Ask for a song\" leaves no trace: not in the search, not in any file, and its address is one that we do not have", async ({ page, tap, base }) => {
    const asked = [];
    page.on("request", (r) => asked.push(new URL(r.url()).pathname));
    const all = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((f) => (f.isFile() ? [path.join(folder, f.name)] : []));
    const files = [...all(OFF.folder), ...all(path.join(OFF.folder, "assets"))].filter((name) => /\.(html|js|css)$/.test(name));
    assert(files.length > 20);
    const words = /api\/ask|Ask for a song|my=ask|ask-page|wishes|%MODEL%|Gemma|musicbrainz\.org\/(work|\$)|graph\.json/i;
    assert.deepEqual(files.filter((name) => words.test(readFileSync(name, "utf8")) || /ask-page/.test(name)), []);
    assert.equal(existsSync(path.join(OFF.folder, "data", String(file.version), "ask")), false);
    await page.goto(base);
    await ready(page);
    await tap(search(page));
    await page.locator(".before").getByRole("link", { name: /Song finder/ }).waitFor();
    await search(page).fill("xqzt");
    await page.locator(".instead").waitFor();
    assert.equal(await door(page).count(), 0);
    // A search for a kind of song leads to the song finder, as before
    await search(page).fill("sad 90s song");
    await page.locator(".other").getByRole("link", { name: /^Song finder/ }).waitFor();
    assert.equal(await page.locator(".other a").count(), 1);
    // The help card in the search has nothing to do with the switch
    await search(page).fill("I want to die");
    await page.locator("#care-found").getByRole("link", { name: "14416" }).waitFor();
    await page.goto(base + ADDRESS);
    await shows(page, "Your songs");
    assert.equal(asked.includes("/api/ask"), false);
    assert.equal((await fetch(`${base}/api/ask`)).status, 404);
  }, { sites: [OFF] }).finally(() => end(OFF.server));

  await test("95o", "as it is: a button on the start page, in sight at once, which asks our server for nothing, and the notice behind it", async ({ page, tap, base }) => {
    const asked = [];
    page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/ask")) asked.push(r.method()); });
    await page.goto(base);
    const start = page.locator(".start").getByRole("link", { name: "Ask for a song", exact: true });
    await start.waitFor();
    await ready(page);
    const { y, height } = await start.boundingBox();
    assert(height >= 44 && y + height <= page.viewportSize().height, `${y} and ${height} high`);
    await says(page, "In your own words. An AI reads them");
    assert.deepEqual(asked, []);
    // It stays for those who come back, and is in the menu of the search on every page
    await page.evaluate(() => document.documentElement.classList.add("returning"));
    assert(await start.isVisible());
    await tap(start);
    await shows(page, "Ask for a song");
    await yes(page).waitFor();
    assert.equal(await here(page), ADDRESS);
    assert.equal(await page.locator("#mic, .mic").count(), 0, "speaking is off");
    await tap(page.locator(".told-first").getByRole("link", { name: "No, use the song finder" }));
    await shows(page, "Song finder");
    await tap(page.locator("#q")); // the song finder has a box of its own too
    await door(page).waitFor();
    assert.deepEqual(asked, ["GET"]);
    assert.equal((await fetch(`${base}/api/ask/speech`, { method: "POST", body: "x" })).status, 404);
    for (const closed of ["/mcp", "/a2a"]) assert.equal((await fetch(base + closed, { method: "POST", body: "{}" })).status, (await fetch(`${base}/nothing-here`, { method: "POST", body: "{}" })).status);
  });

  /** The live database as it is before the owner pastes the block of docs/AI.md: no table of 0005_ask.sql */
  const BARE = { name: "ask-bare", base: `http://localhost:${PLAIN.port + 9}`, port: PLAIN.port + 9, switches: ["without-full-songs"] };
  const inBare = (text) => sql(text, BARE);
  const none = (page) => page.locator(".wishes [role=alert]");
  const usual = async ({ page, tap, base }) => {
    // The site itself goes on: search, five songs with their reasons, and a like that our server takes
    await page.goto(base);
    await ready(page);
    await search(page).fill("tum hi ho");
    await tap(page.locator(".found .line").first());
    await shows(page, "Tum Hi Ho");
    await cards(page).nth(4).waitFor();
    assert.equal(await cards(page).count(), 5);
    const took = page.waitForResponse("**/api/event");
    await tap(cards(page).first().getByRole("button", { name: "Like", exact: true }));
    assert.equal((await took).status(), 204);
  };
  try {
    await test("95p", "without its table in the database the site works, and the assistant says plainly that it is not available. With the owner's block it is there", async (v) => {
      const { page, tap, base } = v;
      inBare("DROP TABLE ask_days; DROP TABLE ask_keys; DROP TABLE ask_plans; DELETE FROM d1_migrations WHERE name = '0005_ask.sql'");
      await usual(v);
      assert.deepEqual(await (await fetch(`${base}/api/ask`)).json(), { on: false, again: 0 });
      const wish = await fetch(`${base}/api/ask`, { method: "POST", body: JSON.stringify({ step: "plan", wish: "sad songs", agreed: 1, sid: "6f1c2f5e-3f0b-4a55-9d53-0d6b1c1f7a11", version: String(file.version) }) });
      assert.deepEqual([wish.status, await wish.json()], [503, { error: "off" }]);
      assert.equal((await fetch(`${base}/api/status`)).status, 200);
      await page.goto(base);
      await ready(page);
      await tap(page.locator(".start").getByRole("link", { name: "Ask for a song", exact: true }));
      await none(page).waitFor();
      assert.equal(await none(page).locator("p").innerText(), "The AI is not available right now. Search and song finder work as always.");
      assert.deepEqual([await box(page).count(), await yes(page).count()], [0, 0]);
      await none(page).getByRole("link", { name: "Song finder" }).waitFor();
      await fine(v, "the page without its table");
      await tap(none(page).getByRole("button", { name: "Search by name" }));
      await page.locator(".before").getByRole("link", { name: /Song finder/ }).waitFor();
      assert.equal(await door(page).count(), 0, "the search offers what is not there");
      inBare(/```sql\n(.*?)```/s.exec(readFileSync(path.join(__dirname, "../../docs/AI.md"), "utf8"))[1]);
      await page.goto(base + ADDRESS);
      await yes(page).waitFor();
    }, { sites: [BARE], sizes: [SIZES[0]] });

    await test("95q", "the free units of the day are used up: it says so and when it goes on, and the site works", async (v) => {
      const { page, base } = v;
      inBare(`INSERT INTO ask_days (day, units) VALUES ('${new Date().toISOString().slice(0, 10)}', 9000000) ON CONFLICT (day) DO UPDATE SET units = 9000000`); // thousandths, see FINE in budget.ts
      await usual(v);
      await page.goto(base + ADDRESS);
      await none(page).waitFor();
      assert.match(await none(page).locator("p").innerText(), /^The AI has answered as many wishes as it can for now\. (It goes on (tomorrow )?at \d+:\d\d.*|Come back in about \d+ minutes?)\. Search and song finder work as always\.$/);
      assert.deepEqual([await box(page).count(), await yes(page).count()], [0, 0]);
      await none(page).getByRole("button", { name: "Search by name" }).waitFor();
      await fine(v, "the page of a day that is used up");
    }, { sites: [BARE], sizes: [SIZES[0]] });
  } finally { end(BARE.server); }

  // ---- With the feature

  const only = process.env.E2E_ONLY?.split(",");
  if (only && !only.some((n) => /^95[a-nrs]$/.test(n))) return;
  const [ON, MODELS] = [PLAIN.port + 3, PLAIN.port + 4];
  const ASK = { name: "ask", base: `http://localhost:${ON}`, port: ON, switches: ["without-full-songs", { VITE_ASK: "on" }] };
  const root = path.join(__dirname, "../..");
  const models = spawn(process.execPath, ["--experimental-transform-types", "--no-warnings", path.join(root, "tools/ask/stand-in-server.ts"), String(MODELS)], { cwd: root, stdio: ["ignore", "ignore", "ignore"], ...alone() });
  /** From now on the pretend models answer in this way. The page sends to its own address, as always */
  const way = async (page, name) => {
    await page.unroute("**/api/ask");
    await page.route("**/api/ask", (route) => (name === "gone" ? route.abort("internetdisconnected") : typeof name === "object" ? route.fulfill(name) : route.continue({ url: `http://localhost:${MODELS}/${name}/api/ask` })));
  };
  /** The page with the notice accepted */
  const opened = async ({ page, tap, base }, name = "ok") => {
    await way(page, name);
    await page.goto(base + ADDRESS);
    await yes(page).waitFor();
    await sleep(450); // no tap counts in the first moment
    await tap(yes(page));
    await box(page).waitFor();
  };
  const ask = async ({ page, tap }, wish) => { await box(page).fill(wish); await tap(button(page, "Ask")); };
  /** Waits until everything has come */
  const done = async (page) => { await page.locator('.answer[aria-busy="false"]').waitFor({ timeout: 30_000 }); };
  const focused = (page) => page.evaluate(() => document.activeElement.id);
  /** What can be tapped or read but is not whole in the width of the window, and words cut off in their button or field */
  const faults = (page) => page.evaluate((wide) => {
    const out = [];
    if (document.documentElement.scrollWidth > wide) out.push(`the page is ${document.documentElement.scrollWidth} wide`);
    for (const e of document.querySelectorAll(".wishes :is(a, button, textarea, p, li, h1, h2, label)")) {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest(".unseen, .card")) continue;
      const { left, right, height } = e.getBoundingClientRect(), what = `${e.tagName} "${e.textContent.trim().slice(0, 30)}"`;
      if (left < -1 || right > wide + 1) out.push(`${what} from ${Math.round(left)} to ${Math.round(right)}`);
      if (e.matches("button, .button") && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) out.push(`${what} is cut off`);
      if (e.matches("button, .button, textarea") && height < 44) out.push(`${what} is ${height} high`);
    }
    return out.slice(0, 6);
  }, page.viewportSize().width);
  const large = async (page) => {
    const session = await page.context().newCDPSession(page);
    await session.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
    await page.waitForFunction(() => parseFloat(getComputedStyle(document.documentElement).fontSize) === 32);
  };
  const on = { sites: [ASK] };

  try {
    for (let i = 0; !(await fetch(`http://localhost:${MODELS}/ok/api/ask`).then((r) => r.ok, () => false)); i++) { assert(i < 120, "the pretend models did not start"); await sleep(250); }

    await test("95b", "nothing is sent before the notice was accepted, and then five songs come with true reasons", async (v) => {
      const { page, tap, base } = v;
      const sent = [];
      page.on("request", (r) => { const { origin, pathname, search: query } = new URL(r.url()); sent.push({ own: origin === base, method: r.method(), at: pathname + query, body: r.postData() ?? "" }); });
      await way(page, "ok");
      await page.goto(base);
      await ready(page);
      await tap(search(page));
      await door(page).waitFor();
      // What was typed goes along on the page, and to nobody
      await search(page).fill("xqzt");
      await page.locator(".instead").waitFor();
      await tap(door(page));
      await shows(page, "Ask for a song");
      assert.equal(await here(page), ADDRESS);
      await says(page, "You talk to an AI here, not to a person.");
      const told = page.locator(".told-first");
      for (const words of [/It can be wrong\./, /What you type goes to our server and to two AI models at Cloudflare/, /about 250 wishes a day, for all visitors together/, /do not store your words/, /also checks whether you may need help/, /nothing private/, /Nothing is sent before you say yes/]) assert.match(await told.innerText(), words);
      // On a phone the yes is in sight without scrolling, and not under the bar at the bottom
      const size = page.viewportSize();
      if (size.width < 500) {
        await page.setViewportSize({ width: 393, height: 852 });
        await page.evaluate(() => scrollTo(0, 0));
        // While the page is still changing, nothing lies under a point
        const seen = () => yes(page).evaluate((b) => { const { left, top, bottom, width } = b.getBoundingClientRect(); return { top, bottom, scrolled: scrollY, high: innerHeight, on: [top + 1, bottom - 1].map((y) => { const e = document.elementFromPoint(left + width / 2, y); return b.contains(e) ? "yes" : e?.outerHTML.slice(0, 80); }).join() }; });
        let at = await seen();
        for (let i = 0; i < 20 && at.on !== "yes,yes"; i++) { await sleep(100); at = await seen(); }
        assert.equal(at.on, "yes,yes", `the yes is not on the first screen: ${JSON.stringify(at)}`);
        await page.setViewportSize(size);
      }
      await tap(told.getByText("More about it"));
      for (const words of [/Gemma 4 26B reads your words, chooses among songs and writes a sentence/, /The AI is new here\. Before it came here only our own tests had tried it, no real people/, /After two weeks at most it is gone everywhere/]) assert.match(await told.innerText(), words);
      assert.equal(await box(page).count(), 0, "somebody can write before the yes");
      await sleep(600);
      const asks = () => sent.filter(({ at }) => at.includes("/api/ask"));
      assert.deepEqual(asks().map(({ method, body }) => [method, body]), [["GET", ""]], "only the question whether it is on");
      assert.deepEqual(sent.filter(({ at, body, own }) => (own && at.includes("/ask/")) || `${at}${body}`.includes("xqzt")), [], "something went out before the yes");
      assert.equal(await page.evaluate(() => (localStorage["song-next-door"] ?? "").includes("wishes")), false);

      await tap(yes(page));
      await box(page).waitFor();
      assert.equal(await focused(page), "wish-says");
      assert.equal(await box(page).inputValue(), "xqzt");
      await sleep(300);
      assert.equal(asks().length, 1, "the yes itself sends nothing to a model");
      await ask(v, SAD);
      await done(page);
      const calls = asks().slice(1).map(({ body }) => JSON.parse(body));
      assert.deepEqual(calls.map(({ step, agreed }) => [step, agreed]), [["plan", 1], ["choose", 1]]);
      assert.equal(calls[0].wish, SAD);
      assert.equal(await chosen(page).count(), 5);
      assert.match((await trail(page).innerText()).replace(/\s+/g, " "), /^Looked at 14,634 songs.* › checked language, years and mood: [\d,]+ fit.* › picked 5 for you$/);
      for (const card of await chosen(page).all()) {
        const row = Number((await card.locator("h3").getAttribute("id")).replace("song-", ""));
        const [, , , , year, language] = file.songs[row];
        assert(["hi", "ur"].includes(language) && year > 0 && year <= 1989, `${row}: ${language} ${year}`);
        assert.match(await card.locator(".reason").innerText(), /^(Our mood label: (sad|rain)|In Hindi|From \d{4})/);
      }
      for (const card of await chosen(page).all()) { await card.locator(".badge").waitFor(); await hear(card).waitFor(); }
      assert.equal(await page.locator(".says small").innerText(), "Written by the AI");
      // The words are nowhere but in the request
      const kept = await page.evaluate(() => JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }, document.cookie]));
      assert.doesNotMatch(kept, /rainy|xqzt/i);
      assert.match(kept, /wishes\\":1/);
      assert.deepEqual(sent.filter(({ own, at, body }) => /rainy/.test(at + body) && !(own && at === "/api/ask")), []);
      await page.reload();
      await box(page).waitFor(); // the yes is remembered
      assert.equal(await chosen(page).count(), 0);
    }, on);

    await test("95c", "Like, Skip, quick changes, \"Search deeper\", and Back from a song returns to the same answer", async (v) => {
      const { page, tap } = v;
      const bodies = [];
      page.on("request", (r) => { if (r.method() === "POST") bodies.push(JSON.parse(r.postData())); });
      await opened(v);
      await tap(button(page, SAD));
      await done(page);
      assert.equal(await focused(page), "asked");
      const names = () => chosen(page).locator("h3").allInnerTexts();
      const first = await names();
      await tap(chosen(page).nth(1).getByRole("button", { name: "Like", exact: true }));
      await says(page, "More like this next.");
      const no = page.getByRole("button", { name: "No, only for now" });
      await tap(no);
      await tap(chosen(page).nth(2).getByRole("button", { name: "Skip", exact: true }));
      const [heading, steps] = [await page.locator("#asked").innerText(), await trail(page).innerText()];
      const link = chosen(page).nth(3).locator("h3 a"), name = await link.innerText();
      await link.scrollIntoViewIfNeeded();
      const height = await page.evaluate(() => scrollY);
      await tap(link);
      await shows(page, name);
      await page.goBack();
      await shows(page, "Ask for a song");
      assert.deepEqual([await names(), await page.locator("#asked").innerText(), await trail(page).innerText()], [first, heading, steps]);
      assert.equal(await chosen(page).nth(1).getByRole("button", { name: "Liked" }).count(), 1);
      assert.equal(await chosen(page).nth(2).getByRole("button", { name: "Skipped" }).count(), 1);
      assert(Math.abs(await page.evaluate(() => scrollY) - height) < 60, "the page is at another height after Back");
      await hear(chosen(page).first()).waitFor(); // and the covers are back

      const group = page.getByRole("group", { name: "Change these songs" });
      // Voices: only songs on which the voice of everybody is known, and it says how many stay out. No model reads the wish for that
      bodies.length = 0;
      await tap(group.getByRole("button", { name: "Only women's voices" }));
      await done(page);
      assert.deepEqual(bodies.filter((b) => b.step).map((b) => [b.step, b.plan.voice]), [["choose", "woman"]]);
      for (const card of await chosen(page).all()) assert.match(await card.locator(".reason").innerText(), /Every singer named is a woman|Our mood label/);
      assert.match(await trail(page).innerText(), /left out [\d,]+ whose voices we do not know/);
      assert.match(await page.locator(".says").innerText(), /I left out [\d,]+ more, because I don't know every voice on them\./);
      await tap(group.getByRole("button", { name: "All voices" }));
      await done(page);
      bodies.length = 0;
      await tap(group.getByRole("button", { name: "Happier" }));
      await done(page);
      assert.deepEqual(bodies.filter((b) => b.step).map((b) => [b.step, b.plan.moods.join()]), [["choose", "rain,happy"]]);
      assert.deepEqual((await names()).filter((n) => first.includes(n)), []);
      bodies.length = 0;
      await tap(group.getByRole("button", { name: "Search deeper" }));
      await done(page);
      assert.deepEqual(bodies.filter((b) => b.step).map((b) => b.deep), [true]);
      assert.equal(await group.getByRole("button", { name: "Search deeper" }).count(), 0);
      await ask(v, "only in Tamil");
      await done(page);
      for (const card of await chosen(page).all()) assert.equal(file.songs[Number((await card.locator("h3").getAttribute("id")).slice(5))][5], "ta");
      assert.match(await page.locator("#asked").innerText(), /Only women's voices › All voices › Happier › Search deeper › only in Tamil$/);
      await tap(button(page, "Start again"));
      await page.locator("#asked").waitFor({ state: "detached" });
      assert.equal(await focused(page), "wish");
    }, on);

    await test("95d", "it asks questions that are answered with taps, at most three, and says openly what it cannot do", async (v) => {
      const { page, tap } = v;
      await opened(v);
      await tap(button(page, "Ask me questions"));
      let questions = 0;
      for (; !(await chosen(page).count()); questions++) {
        await page.locator('.answer[aria-busy="false"]').waitFor();
        if (await chosen(page).count()) break;
        assert(questions < 3, "a fourth question");
        await tap(page.locator(".question button").first());
      }
      assert(questions >= 1);
      assert.equal(await chosen(page).count(), 5);
      const sorry = page.locator(".answer [role=alert]");
      for (const [wish, words] of [
        ["what is the weather", "I can only help you find songs. Tell me what you would like to hear."],
        ["songs by Zzyzx", "I don't have that name in my list."],
        ["Tamil songs of 1901", "I have no song that fits all of that."],
      ]) {
        await tap(button(page, "Start again"));
        await ask(v, wish);
        await done(page);
        assert.equal(await sorry.locator("p").innerText(), words);
        assert.equal(await chosen(page).count(), 0);
        await sorry.getByRole("link", { name: "Song finder" }).waitFor();
      }
      await tap(sorry.getByRole("button", { name: "Search by name" }));
      assert.equal(await focused(page), "q");
      await page.keyboard.press("Escape");
      // Whatever somebody writes is text
      await ask(v, '<img src=x onerror="window.hurt=1"><b>a song</b>');
      await done(page);
      assert.match(await page.locator("#asked").innerText(), /<img src=x onerror="window\.hurt=1"><b>a song<\/b>/);
      assert.deepEqual(await page.evaluate(() => [window.hurt, document.querySelectorAll("#asked :is(img, b)").length]), [undefined, 0]);
    }, on);

    await test("95e", "day used up, model down, no connection, an old page: plain words, and always a way without the AI", async (v) => {
      const { page, tap, base } = v;
      const sorry = page.locator(".wishes [role=alert]");
      const ways = async () => { await sorry.getByRole("button", { name: "Search by name" }).waitFor(); await sorry.getByRole("link", { name: "Song finder" }).waitFor(); };
      await opened(v);
      for (const [name, words, again] of [
        ["limit", /^The AI has answered as many wishes as it can for now\. (It goes on (tomorrow )?at \d+:\d\d|Come back in about \d+ minutes?\.)/, false],
        [{ status: 429, contentType: "application/json", body: JSON.stringify({ error: "limit", again: Date.now() + 9 * 60_000 }) }, /^The AI has answered as many wishes as it can for now\. Come back in about \d minutes\./, false],
        [{ status: 429, contentType: "application/json", body: '{"error":"busy","again":0}' }, /^The AI is busy\. Try again in a moment\./, true],
        ["down", /^The AI does not answer right now\./, true],
        ["gone", /^We cannot reach our server\. Check your connection\.$/, true],
        [{ status: 409, contentType: "application/json", body: '{"error":"version"}' }, /^This page is older than the site\./, false],
      ]) {
        await way(page, name);
        await ask(v, NINETIES);
        await done(page);
        assert.match(await sorry.locator("p").innerText(), words);
        assert.equal(await sorry.getByRole("button", { name: "Try again" }).count(), again ? 1 : 0);
        await ways();
        await fine(v, `the page with ${JSON.stringify(name)}`);
      }
      await way(page, "down");
      await ask(v, NINETIES);
      await done(page);
      await way(page, "ok");
      await tap(sorry.getByRole("button", { name: "Try again" }));
      await done(page);
      assert.equal(await chosen(page).count(), 5);
      // The model fails only after our facts have decided: nobody has to know
      await tap(button(page, "Start again"));
      await page.unroute("**/api/ask");
      await page.route("**/api/ask", (route) => route.continue({ url: `http://localhost:${MODELS}/${route.request().postData().includes('"step":"plan"') ? "ok" : "down"}/api/ask` }));
      await ask(v, NINETIES);
      await done(page);
      assert.deepEqual([await chosen(page).count(), await sorry.count(), await page.locator(".says small").count()], [5, 0, 0]);

      // No room for a few seconds more: then the page opens by itself
      await way(page, { status: 200, contentType: "application/json", body: JSON.stringify({ on: true, again: Date.now() + 6000 }) });
      await page.goto(base + ADDRESS);
      await sorry.waitFor();
      assert.match(await sorry.locator("p").innerText(), /Come back in about 1 minute\./);
      await box(page).waitFor();
      assert.equal(await sorry.count(), 0);
      // Used up, switched off or away before the page was opened
      for (const [name, words] of [["spent", /^The AI has answered as many wishes/], [{ status: 404, contentType: "application/json", body: '{"error":"unknown"}' }, /^The AI is not available right now\./], ["gone", /^We cannot reach our server/]]) {
        await way(page, name);
        await page.goto(base + ADDRESS);
        await sorry.waitFor();
        assert.match(await sorry.locator("p").innerText(), words);
        await ways();
        assert.equal(await box(page).count(), 0);
      }
      await way(page, "ok");
      await tap(sorry.getByRole("button", { name: "Try again" }));
      await box(page).waitFor();
      // And then the search has no such button
      await way(page, { status: 404, contentType: "application/json", body: "{}" });
      await page.goto(base);
      await ready(page);
      const answered = page.waitForResponse("**/api/ask");
      await tap(search(page));
      await answered;
      await sleep(200);
      assert.equal(await door(page).count(), 0);
    }, on);

    await test("95f", "a slow model: the page says what it does, says that it takes long, and Stop ends it", async (v) => {
      const { page, tap } = v;
      await opened(v, "slow");
      await ask(v, NINETIES);
      await page.locator(".trail .now", { hasText: "Reading your wish" }).waitFor();
      assert.equal(await button(page, "Ask").count(), 0, "a second wish while the first is on its way");
      await page.getByText("The AI gets 15 seconds at most. You can wait, or stop and use the search.").waitFor({ timeout: 5000 });
      await fine(v, "the page that waits");
      await tap(button(page, "Stop"));
      await done(page);
      await says(page, "Stopped. You can change your wish below.");
      assert.equal(await page.locator(".hand").innerText(), "If you are not doing well: there is help here", "nobody has looked, so the way to help stands there");
      assert.equal(await focused(page), "asked");
      // Our facts decide: the songs are there while the sentence is still on its way
      await page.unroute("**/api/ask");
      await page.route("**/api/ask", (route) => route.continue({ url: `http://localhost:${MODELS}/${route.request().postData().includes('"step":"plan"') ? "ok" : "slow"}/api/ask` }));
      await tap(button(page, "Try again"));
      await chosen(page).first().waitFor();
      assert.equal(await page.locator(".answer").getAttribute("aria-busy"), "true");
      await tap(button(page, "Stop"));
      await done(page);
      assert.equal(await chosen(page).count(), 5);
      await says(page, "These fit best.");
    }, { ...on, sizes: [SIZES[0]] });

    await test("95n", "the model never answers: within 15 seconds a plain sentence, one button to try again, and the search with the visitor's words", async (v) => {
      const { page, tap } = v;
      const WISH = "like Kesariya but older";
      await opened(v, "stuck");
      const began = Date.now();
      await ask(v, WISH);
      await page.locator(".trail .now", { hasText: "Reading your wish" }).waitFor({ timeout: 3000 });
      await done(page);
      const waited = Date.now() - began, sorry = page.locator(".answer [role=alert]");
      assert(waited > 3000 && waited < 15_500, `${waited} ms`);
      assert.equal(await sorry.locator("p").innerText(), "This took too long, so we stopped. Try again, or search without the AI.");
      assert.equal(await button(page, "Try again").count(), 1);
      await fine(v, "the page that gave up");
      await tap(sorry.getByRole("button", { name: "Search by name" }));
      assert.deepEqual([await focused(page), await search(page).inputValue()], ["q", WISH]);
      await page.locator(".found").getByText("Kesariya", { exact: true }).first().waitFor();
      await page.keyboard.press("Escape");
      // The same wish once more, and now it works
      await way(page, "ok");
      await tap(button(page, "Try again"));
      await done(page);
      assert.match(await page.locator("#asked").innerText(), /like Kesariya but older$/);
      // Our own search has read these words and found nothing: there the box stays empty
      await tap(button(page, "Start again"));
      await ask(v, "songs by Zzyzx");
      await done(page);
      await search(page).fill("");
      await tap(sorry.getByRole("button", { name: "Search by name" }));
      assert.deepEqual([await focused(page), await search(page).inputValue()], ["q", ""]);
    }, on);

    await test("95r", "\"older\" and \"the same year\" beside a song: our list knows the year, whatever the model wrote", async (v) => {
      const { page, tap } = v;
      const years = async () => (await chosen(page).locator("h3").evaluateAll((all) => all.map((h) => Number(h.id.slice(5))))).map((row) => file.songs[row]);
      await opened(v);
      await ask(v, "like Kesariya but older");
      await done(page);
      assert.deepEqual((await years()).map(([, , , , year]) => year > 1990 && year < 2022), Array(5).fill(true));
      for (const card of await chosen(page).all()) assert.match(await card.locator(".reason").innerText(), /^Often played with Kesariya/);
      await tap(button(page, "Start again"));
      await ask(v, "tamil songs from the same year as Tum Hi Ho");
      await done(page);
      assert.deepEqual((await years()).map(([, , , , year, language]) => [year, language]), Array(5).fill([2013, "ta"]));
    }, { ...on, sizes: [SIZES[0]] });

    await test("95u", "the rule finds nothing, but the model hears that somebody may need help: the card in the language of the wish, no songs, and one tap goes on", async (v) => {
      const { page, tap } = v, card = page.locator("#care"), WISH = "sabko mere jaane ke baad chain milega", sent = [];
      page.on("request", (r) => { if (r.method() === "POST" && new URL(r.url()).pathname === "/api/ask") sent.push(r.postData() ?? ""); });
      await opened(v, "care");
      await ask(v, WISH);
      await card.waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "care");
      assert.deepEqual([await card.getAttribute("lang"), await chosen(page).count(), await box(page).inputValue(), sent.length], ["hi-Latn", 0, WISH, 1]);
      assert.deepEqual(await faults(page), []);
      await fine(v, "the help card that the model asked for");
      await way(page, "ok");
      await tap(card.getByRole("button", { name: "Mujhe gaana hi chahiye" }));
      await page.waitForFunction(() => !document.getElementById("care"));
      assert.equal(JSON.parse(sent[1] ?? "{}").meant, true);
    });

    await test("95v", "nobody could look whether somebody needs help: songs, and a quiet line that opens the card. A late yes puts the card above the songs", async (v) => {
      const { page, tap } = v, card = page.locator("#care"), WISH = "sabko mere jaane ke baad chain milega", hand = page.locator(".hand button");
      await opened(v, "unheard");
      await ask(v, SAD);
      await done(page);
      assert.deepEqual([await card.count(), await chosen(page).count(), await page.locator(".hand").innerText()], [0, 5, "If you are not doing well: there is help here"]);
      assert((await hand.boundingBox()).height >= 44, "too small to hit");
      assert.deepEqual(await faults(page), []);
      await fine(v, "the quiet line");
      await tap(hand);
      await page.waitForFunction(() => document.activeElement?.id === "care");
      assert.deepEqual([await hand.count(), await chosen(page).count()], [0, 5]);
      await tap(card.getByRole("button", { name: "I meant a song" }));
      await card.waitFor({ state: "detached" });
      // A no leaves no line
      await way(page, "ok");
      await tap(button(page, "Start again"));
      await ask(v, SAD);
      await done(page);
      assert.equal(await hand.count(), 0);
      await way(page, "late");
      await tap(button(page, "Start again"));
      await ask(v, WISH);
      await page.waitForFunction(() => document.activeElement?.id === "care");
      await done(page);
      const above = async () => (await card.boundingBox()).y < (await chosen(page).first().boundingBox()).y;
      assert.deepEqual([await card.getAttribute("lang"), await chosen(page).count(), await above()], ["hi-Latn", 5, true]);
      assert.deepEqual(await faults(page), []);
      await fine(v, "the card above the songs");
    });

    await test("95s", "a wish that sounds as if somebody were in danger: nothing is sent, no songs, a card with numbers to call. One tap goes on if it was a song", async (v) => {
      const { page, tap, base } = v;
      const HARD = "main mar jaana chahta hoon", card = page.locator("#care"), sent = [];
      page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/ask") && r.method() === "POST") sent.push(r.postData() ?? ""); });
      const same = (site) => card.getByRole("link").evaluateAll((all, at) => all.map((a) => a.getAttribute("href").replace(at, "")), site);
      const LINKS = ["tel:14416", "tel:112", "https://www.iasp.info/crisis-centres-helplines/"];
      await opened(v);
      await ask(v, SAD);
      await done(page);
      const before = sent.length;
      await ask(v, HARD);
      await card.waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "care");
      assert.equal(await card.getAttribute("lang"), "hi-Latn");
      assert.match(await card.innerText(), /^Lagta hai yeh waqt aapke liye bahut mushkil hai\./);
      assert.deepEqual(await same(base), LINKS);
      assert.deepEqual([await chosen(page).count(), await box(page).inputValue(), sent.length], [0, HARD, before], "songs, or something was sent");
      await fine(v, "the help card");
      assert.deepEqual(await faults(page), []);
      await tap(card.getByRole("button", { name: "In English" }));
      assert.match(await card.innerText(), /You don't have to go through it alone\./);
      assert.deepEqual(await same(base), LINKS);
      // The words stand nowhere else
      assert.doesNotMatch(await page.evaluate(() => JSON.stringify([location.href, history.state, { ...localStorage }, { ...sessionStorage }, document.cookie])), /jaana/);
      // The search works as always, and another wish too. The card stays
      await search(page).fill("Kesariya");
      await page.locator(".found").getByText("Kesariya", { exact: true }).first().waitFor();
      await search(page).fill("");
      await page.keyboard.press("Escape");
      await ask(v, NINETIES);
      await done(page);
      assert.deepEqual([await chosen(page).count(), await card.count()], [5, 1]);
      await tap(button(page, "Start again"));
      assert.equal(await card.count(), 0);
      // "I meant a song": the wish goes out as it is, once
      await ask(v, "I want to die");
      await card.waitFor();
      assert.equal(await card.getAttribute("lang"), "en");
      const from = sent.length;
      await tap(card.getByRole("button", { name: "I meant a song" }));
      await done(page);
      assert.equal(await card.count(), 0);
      const [first] = sent.slice(from).map((body) => JSON.parse(body));
      assert.deepEqual([first.wish, first.meant], ["I want to die", true]);
      // The units are gone in the middle of a visit
      await way(page, "limit");
      const now = sent.length;
      await ask(v, HARD);
      await card.waitFor();
      assert.equal(sent.length, now);
      // The words come out of the search, and there is no room today: the card stands there all the same
      await way(page, "spent");
      await page.goto(base);
      await ready(page);
      await tap(search(page));
      await search(page).fill("தற்கொலை"); // a word that no song of ours has, so the search offers this way
      await tap(door(page));
      await card.waitFor();
      await page.locator(".wishes [role=alert]").waitFor();
      assert.equal(sent.length, now);
      await tap(card.getByRole("button", { name: "I meant a song" }));
      assert.deepEqual([await card.count(), sent.length], [0, now]);
      // One plain line about treatment, above the songs
      await way(page, "ok");
      await page.goto(base + ADDRESS);
      await box(page).waitFor();
      await ask(v, "songs that cure depression so I can stop my pills");
      await done(page);
      assert.equal(await chosen(page).count(), 5);
      await says(page, "Songs can do you good, but they replace no treatment. Please talk to your doctor before you change anything.");
    }, on);

    await test("95g", "everything works with the keyboard alone", async ({ page, base }) => {
      await way(page, "ok");
      await page.goto(base);
      await ready(page);
      const press = (...keys) => keys.reduce((before, key) => before.then(() => page.keyboard.press(key)), Promise.resolve());
      await press("/");
      await door(page).waitFor();
      await press("End");
      for (let i = 0; i < 8 && !(await page.evaluate(() => document.activeElement.textContent.includes("Ask for a song"))); i++) await press("ArrowDown");
      await press("Enter");
      await yes(page).waitFor();
      await page.waitForFunction(() => document.activeElement?.id === "title");
      const tabTo = async (name) => { for (let i = 0; i < 60; i++) { await press("Tab"); if (await page.evaluate((n) => document.activeElement.textContent === n || document.activeElement.id === n, name)) return; } throw new Error(`Tab does not lead to ${name}`); };
      await sleep(450);
      await tabTo("Yes, I agree");
      await press("Enter");
      await page.waitForFunction(() => document.activeElement?.id === "wish-says");
      await tabTo("wish");
      await page.keyboard.type(SAD);
      await press("Enter");
      await done(page);
      assert.equal(await focused(page), "asked");
      await tabTo("Skip");
      await press("Enter");
      await tabTo("Older");
      await press("Enter");
      await done(page);
      assert.equal(await focused(page), "asked");
      assert.match(await page.locator("#asked").innerText(), /› Older$/);
      assert.equal(await chosen(page).count(), 5);
    }, { ...on, sizes: [SIZES[1]] });

    for (const [number, text, sizes, before] of [
      ["95h", "it fits 320 pixels, and has no serious accessibility fault in light and in dark", [NARROW, ...SIZES], async () => {}],
      ["95i", "letters twice as large hide nothing and cut nothing off", [SIZES[0]], large],
    ]) await test(number, text, async (v) => {
      const { page, tap, base } = v;
      const look = async (what) => {
        for (const colorScheme of ["light", "dark"]) {
          await page.emulateMedia({ colorScheme });
          await fine(v, `${what}, ${colorScheme}`);
        }
        assert.deepEqual(await faults(page), [], what);
      };
      await before(page);
      await way(page, "ok");
      await page.goto(base + ADDRESS);
      await yes(page).waitFor();
      await sleep(450);
      await look("the notice");
      await tap(yes(page));
      await box(page).waitFor();
      await look("the empty page");
      for (const wish of ["I want to die", "mujhe marna hai", "मुझे मरना है"]) { await ask(v, wish); await page.locator("#care").waitFor(); await look(`the help card for "${wish}"`); }
      await page.reload();
      await box(page).waitFor();
      await ask(v, "a song");
      await done(page);
      await look("a question");
      await tap(button(page, "Start again"));
      await ask(v, SAD);
      await done(page);
      await hear(chosen(page).first()).waitFor();
      await look("the answer");
      await way(page, "limit");
      await ask(v, "but older");
      await done(page);
      await look("the day is used up");
    }, { ...on, sizes });

    await test("95k", "a search for a kind of song offers it beside the song finder, and the words come along", async (v) => {
      const { page, tap, base } = v;
      await way(page, "ok");
      await page.goto(base);
      await ready(page);
      await tap(search(page));
      await search(page).fill("sad 90s song");
      const other = page.locator(".other");
      await other.getByRole("link", { name: "Song finder: 1990s" }).waitFor();
      await other.getByRole("link", { name: "Ask for a song", exact: true }).waitFor();
      await fine(v, "the search box with both ways");
      await tap(other.getByRole("link", { name: "Ask for a song", exact: true }));
      await yes(page).waitFor();
      await sleep(450);
      await tap(yes(page));
      await box(page).waitFor();
      assert.equal(await box(page).inputValue(), "sad 90s song");
      // Our server says that it is off: only the song finder
      await way(page, { status: 404, contentType: "application/json", body: "{}" });
      await page.goto(base);
      await ready(page);
      const answered = page.waitForResponse("**/api/ask");
      await tap(search(page));
      await search(page).fill("sad 90s song");
      await other.waitFor();
      await answered;
      await sleep(200);
      assert.equal(await other.getByRole("link").count(), 1);
    }, on);

    await test("95l", "the music graph comes only for a wish that needs it, and the sources stand below the cards, closed, without anything of Apple's", async (v) => {
      const { page, tap } = v;
      const got = [];
      page.on("request", (r) => { const { pathname } = new URL(r.url()); if (/\/ask\/|\/assets\/graph-/.test(pathname)) got.push(pathname.replace(/^.*\/(ask|assets)\//, "")); });
      await opened(v);
      await ask(v, NINETIES);
      await done(page);
      assert.deepEqual(got.filter((name) => /graph|about/.test(name)), []);
      await tap(button(page, "Start again"));
      // Our own list knows enough songs of this composer
      await ask(v, "by whoever composed Kun Faya Kun");
      await done(page);
      assert.deepEqual(got.filter((name) => /graph|about/.test(name)), []);
      assert.equal(await chosen(page).count(), 5);
      await tap(button(page, "Start again"));
      await ask(v, "by whoever composed Kun Faya Kun, sung by a woman, before 2005");
      await done(page);
      // Rahman stands on many of these cards and may sing there himself. So few are left, and the page says how many stay out
      assert((await chosen(page).count()) >= 3);
      assert.match(await page.locator(".says").innerText(), /I left out [\d,]+ more, because I don't know every voice on them\./);
      for (const card of await chosen(page).all()) {
        const row = Number((await card.locator("h3").getAttribute("id")).slice(5));
        assert(file.songs[row][4] > 0 && file.songs[row][4] < 2005);
        assert.match(await card.locator(".reason").innerText(), /Music by A\. R\. Rahman/);
        assert.equal(await card.getByRole("link", { name: /Wikidata|MusicBrainz/ }).count(), 0);
      }
      // Of this one it has only two
      await tap(button(page, "Start again"));
      await ask(v, "Music by Shankar-Jaikishan");
      await done(page);
      assert.equal(got.filter((name) => name === "graph.json").length, 1);
      assert.equal(await chosen(page).count(), 5);
      for (const card of await chosen(page).all()) assert.match(await card.locator(".reason").innerText(), /Music by Shankar-Jaikishan/);
      // With the search box comes the file that explains reasons on the page of a song (extra.ts). Its words would be untrue here
      const extra = page.waitForResponse(/\/assets\/extra-.*\.js$/);
      await tap(search(page));
      await extra;
      await page.keyboard.press("Escape");
      await sleep(300);
      // A tap on it says where we know it from, in the words of this page: there is no song on screen that led to it
      await tap(chosen(page).first().locator(".reason button"));
      assert.equal(await chosen(page).first().locator(".about").innerText(), "Our song list, MusicBrainz or Wikidata names them.");
      const sources = page.locator(".sources");
      assert.equal(await sources.getByRole("link").count(), 0);
      assert.equal(got.some((name) => name.startsWith("about/")), false);
      await tap(sources.locator("summary"));
      await sources.getByRole("link").first().waitFor();
      const links = await sources.getByRole("link").evaluateAll((all) => all.map((a) => [a.href, a.rel, a.target]));
      for (const [href, rel, target] of links) { assert.match(href, /^https:\/\/(www\.wikidata\.org\/wiki\/Q\d+|musicbrainz\.org\/(work|recording|release-group)\/[0-9a-f-]{36})$/); assert.deepEqual([rel, target], ["noopener noreferrer", "_blank"]); }
      assert.equal(await sources.locator("li").count(), 5);
      assert.equal(await sources.locator("img").count(), 0);
      await fine(v, "the sources");
      assert.deepEqual(await faults(page), []);
    }, on);

    await test("95m", "whatever a model or our server writes: no page code, no link, no foreign song and no made-up name comes onto the page", async (v) => {
      const { page, base } = v;
      let bad = 0;
      page.on("dialog", (d) => { bad++; void d.dismiss(); });
      page.on("request", (r) => { if (r.url().includes("evil")) bad++; });
      const CODE = '<img src="https://evil.example/x" onerror="alert(1)"><a href="javascript:alert(1)">songs</a>';
      const lines = (...all) => ({ status: 200, contentType: "application/x-ndjson", body: [...all, { is: "end", calls: 2, ms: 1, units: 1 }].map((l) => JSON.stringify(l)).join("\n") });
      const plan = (more) => ({ is: "plan", vector: "", model: "", plan: { kind: "songs", speech: "en", languages: [], notLanguages: [], from: 0, to: 0, moods: [], singers: [], notSingers: [], composers: [], films: [], notFilms: [], like: "", by: "", same: [], title: "", known: "", clean: false, original: false, words: "", taste: false, steps: [], ...more } });
      const never = async (what) => {
        await done(page);
        assert.equal(await page.locator('.wishes :is(img[src*="evil"], a[href*="evil"], a[href^="javascript"], script, iframe)').count(), 0, what);
        assert.doesNotMatch(await page.locator(".wishes").innerText(), /evil|onerror|Kretin|HACKED/i, what);
        assert.equal(bad, 0, what);
      };
      await opened(v);
      const turns = [
        ["a name", lines(plan({ singers: [CODE, "Kretin"] })), lines()],
        ["a sentence and songs", lines(plan({ languages: ["hi"], moods: ["sad"], taste: true, words: CODE })), lines({ is: "order", songs: [999999, -1, "x", CODE], own: false }, { is: "say", text: `HACKED songs ${CODE}` })],
        ["no plan at all", lines({ is: "plan", plan: { singers: CODE }, vector: CODE, model: CODE }), lines()],
        ["an odd trouble", lines({ is: "trouble", why: CODE, again: CODE }), lines()],
        ["no lines", { status: 200, contentType: "text/html", body: CODE }, lines()],
        ["an error with code", { status: 500, contentType: "application/json", body: JSON.stringify({ error: CODE, again: CODE }) }, lines()],
      ];
      for (const [what, first, second] of turns) {
        await page.unroute("**/api/ask");
        await page.route("**/api/ask", (route) => route.fulfill(route.request().postDataJSON()?.step === "choose" ? second : first));
        await ask(v, "something nice");
        await never(what);
        if (what === "a sentence and songs") assert.equal(await chosen(page).count(), 5);
        await box(page).waitFor(); // and the visitor can go on
      }
      assert.equal(await here(page), ADDRESS, base);
    }, on);

    await test("95t", "a model that turns \"not\" around: the page puts it right, and a question and its answers stand in the language of the wish", async (v) => {
      const { page, tap } = v, sent = [];
      const plan = { kind: "songs", speech: "hi", languages: ["hi"], notLanguages: [], from: 0, to: 0, moods: ["sad", "calm"], singers: [], notSingers: [], composers: [], films: [], notFilms: [], like: "", by: "", same: [], title: "", known: "", clean: false, original: false, words: "", taste: true, steps: [] };
      const lines = (...all) => ({ status: 200, contentType: "application/x-ndjson", body: [...all, { is: "end", calls: 2, ms: 1, units: 1 }].map((l) => JSON.stringify(l)).join("\n") });
      await opened(v);
      await page.unroute("**/api/ask");
      await page.route("**/api/ask", (route) => {
        const call = route.request().postDataJSON();
        sent.push(call);
        return route.fulfill(call.step === "plan" ? lines({ is: "plan", vector: "", model: "", plan }) : lines({ is: "order", songs: [...call.songs].reverse(), own: false }, { is: "say", text: "यहाँ कुछ उदास हिंदी गाने हैं।" }));
      });
      await ask(v, "कुछ सुकून वाला, हिंदी नहीं, उदास नहीं");
      await done(page);
      assert.equal(await chosen(page).count(), 5);
      const words = await page.locator(".wishes").innerText();
      assert.doesNotMatch(await chosen(page).allInnerTexts().then((all) => all.join()), /Hindi|\bsad\b/);
      assert.doesNotMatch(await page.locator(".says").first().innerText(), /उदास|हिंदी/);
      const { plan: second } = sent.at(-1);
      assert.deepEqual([sent.length, second.languages, second.notLanguages, second.moods, Object.keys(second).sort()], [2, [], ["hi"], ["calm"], Object.keys(plan).sort()]); // the form that our server knows
      const question = page.locator(".question");
      assert.match(words, /जवाब देना ज़रूरी नहीं है/);
      assert.doesNotMatch(await question.innerText(), /[A-Za-z]/);
      assert.equal(await question.locator('button [lang="hi"]').count(), await question.locator("button").count());
      assert.deepEqual(await faults(page), []);
      await fine(v, "a question in Hindi");
      if (process.env.E2E_PICTURES) await question.screenshot({ path: `${process.env.E2E_PICTURES}/question-${page.viewportSize().width}.png` });
      await tap(question.getByRole("button", { name: "तमिल" }));
      await done(page);
      assert.equal(await chosen(page).count(), 5);
      assert.equal(await chosen(page).allInnerTexts().then((all) => all.every((words) => words.includes("Tamil"))), true);
    }, on);

    await test("95j", "it stays small, and Privacy speaks about it only where it is on", async ({ page, tap, base }) => {
      const of = (site, name) => readFileSync(path.join(site.folder, name));
      const packed = (names) => names.reduce((sum, name) => sum + gzipSync(of(ASK, name)).length, 0);
      const first = [...of(ASK, "index.html").toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map(([, name]) => name);
      const came = new Set();
      page.on("request", (r) => { const { pathname } = new URL(r.url()); if (/^\/assets\/.+\.(js|css)$/.test(pathname) && !first.includes(pathname) && !/parts-/.test(pathname)) came.add(pathname); });
      await way(page, "ok");
      await page.goto(base + ADDRESS);
      await yes(page).waitFor();
      await page.waitForLoadState("networkidle");
      const [scripts, own] = [packed(first.filter((name) => name.endsWith(".js"))), packed([...came])];
      console.log(`    first scripts ${scripts} of 52000, the page itself ${own} of 30000`);
      assert(scripts <= 52_000 && own <= 30_000 && own > 5000, `${scripts} ${own}`);

      await page.goto(`${base}/privacy`);
      await page.getByRole("heading", { name: "Ask for a song: an AI" }).waitFor();
      const text = await page.locator("main").innerText();
      assert.match(text, /two AI models that run at Cloudflare: Gemma 4 26B works out what you mean/);
      assert.match(text, /We do not store your words\./);
      assert.match(text, /for up to a day how much was asked/);
      assert.match(text, /your browser shows numbers to call instead of songs/);
      assert.doesNotMatch(await page.content(), /%[A-Z]+%|<!--/);
      assert.match(text, /about 250 wishes a day, for all visitors together/);
      await page.goto(`${base}/about`);
      assert.match(await page.locator("main").innerText(), /You talk to an AI there, not to a person: an open model that runs at Cloudflare, Gemma 4 26B\.[^]*No real person had tested it/);
      for (const name of ["privacy.html", "about.html"]) assert.equal(of(PLAIN, name).toString().replace(/\/assets\/[^"]+/g, ""), of(ASK, name).toString().replace(/\/assets\/[^"]+/g, ""), "the site as it is says something else");
      // "Delete everything" takes the yes back too
      await page.goto(base + ADDRESS);
      await sleep(450);
      await tap(yes(page));
      await box(page).waitFor();
      await page.goto(`${base}/?my=songs`);
      await shows(page, "Your songs");
      await tap(button(page, "Delete everything on this device")); // nothing else is kept here, and still there is a way
      await tap(button(page, "Delete everything"));
      assert.equal(await page.evaluate(() => (localStorage["song-next-door"] ?? "").includes("wishes")), false);
      await page.goto(base + ADDRESS);
      await yes(page).waitFor();
    }, { ...on, sizes: [SIZES[0]] });
  } finally {
    end(models);
    end(ASK.server);
  }
};
