// Browser tests against the site and a local copy of the server. "npm run check" runs them after everything else.
// They build the site themselves, once without and once with full songs: "npm run build" has them only with a fresh list of videos.
// Needs Chromium once: npx playwright install chromium. A machine that already has one: CHROMIUM_PATH=/path/to/chromium
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { AxeBuilder } = require("@axe-core/playwright");
const { chromium } = require("playwright");
const { alone, end } = require("./end.cjs");
const { charts, CHART, fakeApple, feed } = require("./fake-apple.cjs");
const { fakeYouTube, videoOf } = require("./fake-youtube.cjs");

const root = path.join(__dirname, "..");
const store = mkdtempSync(path.join(tmpdir(), "song-e2e-"));
const port = Number(process.env.E2E_PORT ?? 8790); // and the one after it
const base = `http://localhost:${port}`;
/** The site as it is without a list of videos, built as the owner's emergency switch does it */
const PLAIN = { name: "plain", base, port, switches: ["without-full-songs"] };
/** The site with full songs, and with a pretend list of videos */
const FULL = { name: "full", base: `http://localhost:${port + 1}`, port: port + 1, switches: ["production", { VITE_FULL: "on" }] };
const wrangler = [path.join(root, "node_modules/wrangler/bin/wrangler.js")];
const { VITE_CLIPS, VITE_FULL, VITE_FOLDER, VITE_SERVER, VITE_ASK, VITE_ASK_MIC, VITE_LEARN, ...rest } = process.env; // each build says for itself what it has
const env = { ...rest, CI: "1", WRANGLER_SEND_METRICS: "false" };
const step = (text) => console.log(`ok  ${text}`);
const SIZES = [{ width: 360, height: 740 }, { width: 1280, height: 800 }];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The songs that the tests use
const TUM_HI_HO = 1073359419;
const KESARIYA = 1635014240;
const NOBODY = 999999999999; // no song has this number

/** The songs as the page gets them */
let file;
/** The address of each song's page, by Apple's number: the files that the build has written */
let songPages;
let browser;

/** Builds the site into a folder of its own, so several builds may run at a time. mode: names the file site/.env.<mode> with switches. */
function build(name, [mode, switches]) {
  const folder = path.join(store, name);
  execFileSync(process.execPath, [path.join(root, "node_modules/vite/bin/vite.js"), "build", "--mode", mode, "--outDir", folder, "--bypass-lock"], { cwd: root, env: { ...env, ...switches }, stdio: "pipe" });
  return folder;
}
/** The pretend list: every fifth song has no video, except those that the tests play */
const hasVideo = (row) => row % 5 !== 4 || [KESARIYA, TUM_HI_HO].includes(file.songs[row][0]);
const videoList = () => ({ version: String(file.version), made: new Date().toISOString().slice(0, 10), videos: file.songs.map(([id], row) => (hasVideo(row) ? videoOf(id) : "")) });

/** Builds one of the two sites and starts a server for it, when the first test needs it. */
async function open(site) {
  if (site.server) return;
  assert(await fetch(site.base).then(() => false, () => true), `port ${site.port} is in use. Stop that server or set E2E_PORT, or this would test the wrong copy`);
  site.folder = build(site.name, site.switches);
  site.data = path.join(store, `${site.name}-data`);
  if (site === FULL) writeFileSync(path.join(site.folder, "data/videos.json"), JSON.stringify(videoList()));
  execFileSync(process.execPath, [...wrangler, "d1", "migrations", "apply", "DB", "--local", "--persist-to", site.data], { cwd: root, env, stdio: "pipe" });
  site.server = spawn(process.execPath, [...wrangler, "dev", "--local", "--assets", site.folder, "--persist-to", site.data, "--port", String(site.port), "--inspector-port", "0", ...(site.vars ?? [])], { cwd: root, env, stdio: "ignore", ...alone() });
  for (let i = 0; ; i++) {
    if (await fetch(`${site.base}/api/health`).then((r) => r.ok, () => false)) break;
    assert(i < 120, "the local server did not start");
    await sleep(250);
  }
}

/** A fresh visitor. `errors`, `calls` (to Apple, or to an unknown address) and `tubes` (to YouTube) fill up while the page is used. */
async function visitor(site, size, mode, how) {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600, colorScheme: "light" });
  const calls = await fakeApple(context, site.base, mode);
  const tubes = await fakeYouTube(context, how); // after Apple's, which takes every address that nobody else wants
  const page = await context.newPage();
  // Dark is the standard for everybody, whatever the phone says, and "Light" is a switch on the page. So this kit takes `colorScheme` for that switch.
  const { emulateMedia } = page;
  let light = false;
  const paint = () => page.evaluate((on) => document.documentElement.classList.toggle("light", on), light);
  page.emulateMedia = async ({ colorScheme, ...others }) => {
    await emulateMedia.call(page, others);
    if (!colorScheme) return;
    light = colorScheme === "light";
    await paint();
  };
  page.on("domcontentloaded", () => { if (light) paint().catch(() => {}); });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { context, page, errors, calls, tubes, base: site.base };
}

/** What must be true of the page at any moment. */
async function sound({ page, errors, calls }, size) {
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, `the page is ${wide} pixels too wide at ${size.width}`);
  // The title of a card can be tapped on the whole front of its house. A name within a line of text is as high as that line.
  const low = await page.evaluate(() => [...document.querySelectorAll("button, a, input")].filter((e) => e.checkVisibility()).map((e) => ({
    what: e.textContent, height: (e.closest(".card .sign") ? e.closest(".front") : e).getBoundingClientRect().height, least: e.matches(".song .facts a, .text :is(p, li) > a:not(.button)") ? 23 : 44,
  })).filter(({ height, least }) => height < least).map(({ what, height }) => `${what} ${height}`));
  assert.deepEqual(low, [], "buttons lower than 44 pixels");
  assert.deepEqual(calls.filter((c) => !c.known), [], "the page called an unknown address");
  assert.deepEqual(errors, []);
}

const only = process.env.E2E_ONLY?.split(","); // E2E_ONLY=3,4b node e2e/run.cjs runs only these
/** A file of your own that gets the same kit as those in more/, for example to take pictures: E2E_ONLY=look E2E_FILE=/tmp/look.cjs */
const extra = process.env.E2E_FILE;
/** With E2E_ON=1 the tests go on after one that fails, and name them all. It is a failed run all the same */
const failed = new Set();

/**
 * One of the numbered browser tests of HANDOVER.md, section 9, or one of ours with a letter: a fresh visitor at each size, side by side.
 * sites: a test for both sites takes `base` from what it is given. mode: how Apple answers. how: how YouTube does.
 */
async function test(number, text, run, { sizes = SIZES, mode = "ok", how = {}, sites = [PLAIN] } = {}) {
  if (only && !only.includes(String(number))) return;
  for (const site of sites) {
    await open(site);
    await Promise.all(sizes.map(async (size) => {
      const v = await visitor(site, size, mode, { ...how });
      const tap = (locator) => (size.width < 600 ? locator.tap() : locator.click());
      try {
        await run({ ...v, size, tap });
        await sound(v, size);
        if (site === PLAIN) assert.deepEqual(v.tubes, [], "a site without full songs called YouTube");
      } catch (e) {
        const lines = [...new Set([...e.stack.matchAll(/(?:run|(\bmore\/\w+))\.cjs:(\d+)/g)].map(([, name, line]) => (name ? `${line} of ${name}` : line)))];
        e.message = `test ${number} at ${size.width} pixels, ${site.name} site, line ${lines.join(" < ")}: ${e.message}`;
        if (!process.env.E2E_ON) throw e;
        console.error("FAILED ", e.message);
        failed.add(number);
        process.exitCode = 1;
      }
      await v.context.close();
    }));
  }
  if (failed.has(number)) return;
  step(`${number}. ${text}${sites.length > 1 ? " (both sites)" : ""}`);
}
const BOTH = [PLAIN, FULL];

const search = (page) => page.getByRole("searchbox");
const results = (page) => page.locator(".found button.line");
const title = (page) => page.locator("h1");
/** The text of a part as a screen reader has it, one line for each piece: without our drawn tiles, whose letter only repeats the name beside it */
const seen = async (part) => {
  const [text, letters] = [await part.innerText(), await part.locator(".art[aria-hidden=true]").allInnerTexts()];
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  for (const letter of letters) if (letter && lines.includes(letter)) lines.splice(lines.indexOf(letter), 1);
  return lines.join("\n");
};
/** Waits until this text stands on the page. */
const says = (page, text) => page.getByText(text, { exact: true }).first().waitFor();
/** Above the six tiles of the start view. Whoever has opened a song finds it there, before the examples */
const EXAMPLES = /^(Start with one of these|Your last songs(, and more)?)$/;
/** Waits until the start view is there and the songs are loaded. */
const ready = async (page) => {
  await page.getByRole("heading", { name: EXAMPLES }).waitFor();
  await page.locator('[data-songs="open"]').waitFor();
};
const houses = (page) => page.locator(".houses a");
const cards = (page) => page.locator(".card:not(.empty)");
/** Waits for all cards, or for new ones after a change. */
const dealt = async (page, before = []) => {
  await page.waitForFunction((old) => { const now = [...document.querySelectorAll('.cards[aria-busy="false"] h3')].map((h) => h.id); return now.length && !now.some((id) => old.includes(id)); }, before);
  return page.locator(".card h3").evaluateAll((all) => all.map((h) => h.id));
};
/** Where these parts of the page are, to see if something moves. */
const places = (page, parts = "main *, footer") => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => {
  // The words of a reason lie in a box of their own size, which a tap changes. The room around them is measured
  const { x, y, width, height } = (e.closest(".reason") ?? e).getBoundingClientRect();
  return { what: `${e.tagName} "${e.textContent.slice(0, 30)}"`, at: [x, y + scrollY, width, height] };
}), parts);
/** The same places as before? A text may change, such as "Like" to "Liked". The browser itself is only exact to some thousandths of a pixel. */
const unmoved = (before, now) => {
  const moved = now.map(({ what, at }, i) => ({ what, at, was: before[i]?.at ?? [] })).filter(({ at, was }) => !at.every((n, k) => Math.abs(n - was[k]) < 0.02)).slice(0, 5).map(({ what, at, was }) => `${what} is now at ${at}, and was at ${was}`);
  assert(!moved.length && now.length === before.length, `something moved, came or went (${before.length} parts before, ${now.length} now):\n${moved.join("\n")}`);
};
const REASON = /^(You liked .+\. )?(Often played with .|Same (film|album): .|Same (film|album) as .|Also by .|Fans of .+ also play .|Popular( in .+| international song)?$|Also (in .|international|from the \d{4}s)|(In .+|International|From the \d{4}s), like .|Only our guess$|Lately on Apple's (India chart|chart of .+ songs))/;
const here = (page) => page.evaluate(() => location.pathname + location.search);
/** The way from a card to its song */
const door = (card) => card.locator("h3 a");
/** Waits until this song, film or list is on screen. */
const shows = (page, name) => page.waitForFunction((t) => document.querySelector("h1")?.textContent === t, name).catch(async (e) => {
  e.message = `"${name}" should be on screen, but it is "${await title(page).textContent()}" at ${await here(page)}. ${e.message}`;
  throw e;
});

/** The song in this row: Apple's number, title and main singer. */
const songAt = (row) => {
  const [id, name, , singers] = file.songs[row];
  return { row, id, name, singer: file.singers[singers[0]] };
};
/** The song of every card on the page, the song on screen first. */
const songsHere = async (page) => {
  const rows = await cards(page).locator("h3").evaluateAll((all) => all.map((h) => Number(h.id.replace("song-", ""))));
  return [file.songs.findIndex(([id]) => id === TUM_HI_HO), ...rows].map(songAt);
};

/** The calls that Apple counts. Covers and clips are in the list too, but come from other machines of Apple's. */
const lookups = (calls) => calls.filter(({ url }) => new URL(url).pathname === "/lookup").map(({ url }) => new URL(url).searchParams.get("id").split(",").map(Number));
const clips = (calls) => calls.filter(({ url }) => url.includes("/itunes-assets/")).map(({ url }) => Number(/(\d+)\.m4a$/.exec(url)[1]));
const hear = (part) => part.getByRole("button", { name: "Hear a clip" });
const stop = (part) => part.getByRole("button", { name: "Stop" });
const board = (page) => page.locator(".board");
/** Everything on the page that comes from Apple or belongs to it */
const APPLE = 'img[src*="mzstatic"], .badge, .clip, .courtesy';
/** The parts of the page that are there before Apple answers */
const LASTING = ".board, .board h1, .board .facts, .board .choices button, .card, .card h3, .card .cover, .card .facts, .card .reason, .card .choices button, .more, .foot";
/** The numbers at Apple of the cards that dealt() names. Nobody asks Apple about a number of our own (900001 to 999999), and any long walk can meet such a song. */
const atApple = (cardIds) => cardIds.map((id) => songAt(Number(id.replace("song-", ""))).id).filter((id) => id <= 900_000 || id >= 1_000_000);
/** Waits until Apple's answer for the song on screen and all cards is on the page. A song with a number of our own (900001 to 999999) never gets one: the random card may be such a song. */
const covered = (page, songs = 6) => page.waitForFunction((n) => {
  const all = [...document.querySelectorAll(".board, .card:not(.empty)")];
  const ours = (c) => /-9\d{5}$/.test(c.matches(".board") ? location.pathname : c.querySelector(".sign a, a.sign, h3 a").pathname);
  return all.length >= n && all.every((c) => c.querySelector(".badge") || ours(c));
}, songs);
/** It says "Full song" where the song plays here, and "Open in app" where it opens elsewhere */
const full = (part) => part.getByRole("button", { name: /^(Full song|Open in app)$/ });
const otherApps = full; // on a site without full songs
const panel = (page) => page.getByRole("dialog");
// All links of the panel but the two to pages of our own, "Mix with another song" and "Go from this song to another": test 83 looks at those
const links = async (page) => {
  await panel(page).waitFor(); // the file with the panel may still be on its way
  return panel(page).locator("a:not(.on-to > a)").evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.target]));
};
/** The addresses of section 7.6 */
const searches = ({ name, singer }) => {
  const text = encodeURIComponent(`${name} ${singer}`);
  return [
    ["YouTube", `https://www.youtube.com/results?search_query=${text}`, "_blank"],
    ["Spotify", `https://open.spotify.com/search/${text}`, "_blank"],
    ["YouTube Music", `https://music.youtube.com/search?q=${text}`, "_blank"],
    ["Amazon Music", `https://music.amazon.in/search/${text}`, "_blank"],
    ["JioSaavn", `https://www.jiosaavn.com/search/song/${text}`, "_blank"],
  ];
};

/** The button that leads to the other apps on a site with full songs */
const more = (part) => part.getByRole("button", { name: "More", exact: true });
const dock = (page) => page.locator(".dock");
const upNext = (page) => page.getByRole("dialog", { name: "Up next" });
const cardOf = (page, row) => cards(page).filter({ has: page.locator(`#song-${row}`) });
/** The rows of the songs on the cards that have a video. */
const playable = async (page) => (await dealt(page)).map((id) => Number(id.replace("song-", ""))).filter(hasVideo);
/** Opens Tum Hi Ho and waits for its cards and for the list of videos. Only then its "Full song" no longer leads to the other apps. */
async function openSong({ page, base }) {
  await page.goto(`${base}/?song=${TUM_HI_HO}`);
  await dealt(page);
  await board(page).locator("button:not([aria-haspopup])", { hasText: "Full song" }).waitFor();
}
/** Agrees to the notice about YouTube's player. */
const agree = (page, tap) => tap(dock(page).getByRole("button", { name: "Play, and keep going" }));
/** Waits until this song plays in the dock. */
const plays = (page, { id }) => page.waitForFunction((video) => window.played?.at(-1) === video && window.tube.video === video, videoOf(id));
/** YouTube's rules: at least 200 by 200 pixels, all of it in the window, and nothing in front of it. */
const inSight = async (page, what) => {
  const { box, high, over } = await page.evaluate(() => {
    const frame = document.querySelector(".dock iframe");
    const { x, y, width, height } = frame.getBoundingClientRect();
    const over = [];
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
      const at = document.elementFromPoint(x + 1 + ((width - 2) * i) / 8, y + 1 + ((height - 2) * j) / 8);
      if (at !== frame) over.push(at?.outerHTML.slice(0, 80) ?? "outside the window");
    }
    return { box: { width, height }, high: innerHeight, over: [...new Set(over)] };
  });
  assert(box.width >= 200 && box.height >= 200, `${what}: the player is only ${box.width} by ${box.height} pixels`);
  assert.deepEqual(over, [], `${what}: something lies over the player (window ${high} pixels high)`);
};
/** The titles in "Up next" and the reasons of those that are our picks. */
const coming = (page) => upNext(page).locator("li").evaluateAll((all) => all.map((li) => ({ name: li.querySelector(".name").textContent, why: li.querySelector(".why")?.textContent ?? "" })));
/** Adds the next `count` songs that have a video to the queue. Returns them. */
async function lineUp(page, tap, count) {
  const songs = [];
  while (songs.length < count) {
    const seen = await dealt(page);
    for (const row of (await playable(page)).slice(0, count - songs.length)) {
      await cardOf(page, row).getByRole("button", { name: "Add to queue" }).dispatchEvent("click");
      await cardOf(page, row).getByRole("button", { name: "In the queue" }).waitFor();
      songs.push(songAt(row));
    }
    if (songs.length < count) {
      await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
      await dealt(page, seen);
    }
  }
  return songs;
}

/** Hands out another build of the site to this visitor: its pages and scripts come from there, the songs still from the server. */
async function otherBuild(page, folder) {
  await page.route(({ origin, pathname }) => origin === base && /^\/($|assets\/|song\/|data\/videos\.json)/.test(pathname), (route) => {
    const { pathname } = new URL(route.request().url());
    return route.fulfill({ path: path.join(folder, pathname === "/" ? "index.html" : pathname.startsWith("/song/") ? `${pathname}.html` : pathname) });
  });
}

/** The pages that the build has drawn are exactly those that the script begins with, or something would jump. */
async function asBuilt(page, address) {
  await page.route("**/songs.json", () => {});
  await page.goto(address);
  // Only the script gives the search box its keys. Until Apple has answered, nothing else is new, but for the arrows of the shelves: they lie over the page and need its width.
  const [now, built] = await page.evaluate(async () => {
    const file = new DOMParser().parseFromString(await (await fetch(location.pathname)).text(), "text/html");
    const parts = (d) => { const app = d.getElementById("app"); app.querySelectorAll(".listen, .cover").forEach((e) => { e.innerHTML = ""; }); app.querySelectorAll(".arrows").forEach((e) => e.remove()); return app.innerHTML; };
    return [parts(document), parts(file)];
  });
  assert.equal(now, built, address);
  await page.unroute("**/songs.json");
}

async function pageTests() {
  await test(1, "search finds Tum Hi Ho by three spellings, and a tap puts it on screen and into the address", async ({ page, tap }) => {
    for (const typed of ["tumhi ho", "तुम ही हो", "aashiqui"]) {
      await page.goto(base);
      await ready(page);
      await search(page).pressSequentially(typed);
      const found = results(page).filter({ hasText: "Tum Hi Ho" }).first();
      await found.waitFor();
      assert.equal(await results(page).count(), 5);
      assert.match(await found.innerText(), /Aashiqui 2 · Arijit Singh · 2013/);
      await tap(found);
      await shows(page, "Tum Hi Ho");
      assert.equal(await here(page), "/song/tum-hi-ho-1073359419");
      assert.equal(await page.title(), "Tum Hi Ho | Song Next Door");
      assert.equal(await results(page).count(), 0, "the list is still open");
    }
  });

  await test(2, "a search without a result says so, and nothing says so too early", async ({ page }) => {
    const sorry = "We don't have this song yet. Try the film or singer.";
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("aa"); // one letter for the search, on the way to "aashiqui"
    assert.equal(await page.getByText(sorry).count(), 0);
    await search(page).fill("xqzt");
    await says(page, sorry);
    assert.equal(await results(page).count(), 0);
    await search(page).fill("காதல்"); // Tamil letters, which the search does not know
    await says(page, `${sorry} Search works with English and Hindi letters.`);
  });

  await test("2b", "the start view has six songs and a list for each language, and Back returns to the same place in that list", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    assert.equal(await houses(page).count(), 6);
    assert.equal(await page.locator(".languages").getByRole("link", { name: "Other" }).count(), 0);
    assert.deepEqual(await page.locator(".languages a > :last-child").allInnerTexts(), ["Hindi", "Tamil", "Punjabi", "Telugu", "Malayalam", "Urdu", "Bengali", "Kannada", "Haryanvi", "Marathi", "English", "International"]);
    const tamil = page.getByRole("link", { name: "தமிழ் Tamil", exact: true });
    await tamil.scrollIntoViewIfNeeded();
    const below = await page.evaluate(() => scrollY);
    await tap(tamil);
    await shows(page, "Tamil songs");
    assert.equal(await page.title(), "Tamil songs | Song Next Door");
    assert.equal(await page.evaluate(() => scrollY), 0);
    const songs = page.locator(".lines a");
    assert.equal(await songs.count(), 24);
    await tap(page.getByRole("button", { name: "More songs" }));
    assert.equal(await songs.count(), 48);
    const last = songs.last();
    await last.scrollIntoViewIfNeeded();
    const [name, height] = [await last.locator(".name").innerText(), await page.evaluate(() => scrollY)];
    await tap(last);
    await shows(page, name);
    assert.equal(await page.evaluate(() => scrollY), 0);
    await page.goBack();
    await shows(page, "Tamil songs");
    assert.equal(await songs.count(), 48);
    assert.equal(await page.evaluate(() => scrollY), height);
    await page.goBack();
    await ready(page);
    assert.equal(await page.evaluate(() => scrollY), below);
    assert.equal(await page.title(), "Song Next Door");
    // The address alone is enough, and one that makes no sense leads to the start.
    await page.goto(`${base}/?language=Tamil`);
    await shows(page, "Tamil songs");
    await page.goto(`${base}/?language=Klingon`);
    await says(page, "We don't have songs for this.");
    await ready(page);
  });

  await test("2c", "the film and the singers of a song lead to their songs, each to its best-known ones", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await tap(board(page).getByRole("link", { name: "Aashiqui 2" }));
    await shows(page, "Songs from Aashiqui 2");
    const inFilm = file.songs.filter(([, , film]) => film === file.songs.find(([id]) => id === TUM_HI_HO)[2]).map(([, name]) => name);
    await says(page, `${inFilm.length} songs, best known first`);
    assert.deepEqual(await page.locator(".lines .name").allInnerTexts(), inFilm);
    assert.equal(new Set(await page.locator(".lines .art").evaluateAll((all) => all.map((n) => n.className))).size, 1, "songs from one film have one colour");
    await page.reload();
    await shows(page, "Songs from Aashiqui 2");
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    await dealt(page);
    await tap(board(page).getByRole("link", { name: "Arijit Singh" }));
    await shows(page, "Songs by Arijit Singh");
    assert.equal(await page.locator(".lines a").count(), 24);
    await tap(page.locator(".lines a").nth(3));
    assert.equal((await dealt(page)).length, 5);
    assert.match(await board(page).innerText(), /Arijit Singh/);
  });

  await test("2d", "every page leads to Your songs from the first moment on, and name and search fit side by side on the smallest phone", async ({ page, size, tap, base }) => {
    const yours = page.locator(".nav").getByRole("link", { name: "Your songs", exact: true });
    for (const address of ["/", songPages.get(TUM_HI_HO), ...PAGES.map(([address]) => address)]) {
      await page.goto(base + address);
      const parts = await page.locator(".top > :not(h1, .lane)").evaluateAll((all) => all.map((e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom, name: e.className }; }));
      assert.deepEqual(parts.map(({ name }) => name).sort(), PAGES.some(([page]) => page === address) ? ["brand"] : address === "/" ? ["asks", "brand", "free", "pitch", "search"] : ["brand", "search"], address);
      for (const a of parts) {
        assert(a.left >= 0 && a.right <= size.width, `${address}: "${a.name}" goes from ${a.left} to ${a.right}`);
        for (const b of parts) assert(a === b || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top, `${address}: "${a.name}" and "${b.name}" lie on each other`);
      }
      const search = parts.find(({ name }) => name === "search");
      assert(!search || search.right - search.left >= 100, `${address}: the search box is only ${search?.right - search?.left} pixels wide`);
      await tap(yours);
      await shows(page, "Your songs");
      assert.equal(await here(page), "/?my=songs");
      assert.equal(await page.title(), "Your songs | Song Next Door");
      assert.equal(await yours.getAttribute("aria-current"), "page");
      await page.goBack();
      await page.waitForFunction((there) => location.pathname === there, address);
    }
    // An address that nobody knows is the overview. Until the songs are there, the link works by itself.
    await page.goto(`${base}/?my=whatever`);
    await shows(page, "Your songs");
    await page.route("**/songs.json", () => {});
    await page.goto(base);
    assert.deepEqual([await yours.getAttribute("href"), await yours.getAttribute("aria-current")], ["/?my=songs", null]);
  }, { sizes: [{ width: 320, height: 568 }, ...SIZES], sites: BOTH });

  await test(3, "letters typed while things load are not lost, and Try again works", async ({ page }) => {
    // The script comes late: the box is there without it.
    await page.route("**/assets/*.js", async (route) => { await sleep(1000); await route.continue(); });
    await page.route("**/songs.json", async (route) => { await sleep(2000); await route.continue(); });
    await page.goto(base, { waitUntil: "commit" });
    await search(page).pressSequentially("tumhi");
    assert.equal(await page.evaluate(() => performance.getEntriesByType("resource").some((r) => r.name.includes("/assets/") && r.name.endsWith(".js") && r.responseEnd)), false, "the script was there already");
    // Then the songs come late.
    await page.waitForFunction(() => performance.getEntriesByType("resource").some((r) => r.name.includes("/assets/") && r.name.endsWith(".js") && r.responseEnd));
    await says(page, "Loading songs…");
    await search(page).pressSequentially(" ho");
    assert.equal(await results(page).count(), 0);
    await results(page).filter({ hasText: "Tum Hi Ho" }).first().waitFor();

    // The songs do not come at all.
    await page.unrouteAll();
    await page.route("**/songs.json", (route) => route.abort());
    await page.goto(base);
    await says(page, "Could not load the songs. Check your connection.");
    await page.locator('[data-songs="failed"]').waitFor();
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    await ready(page);
    assert.equal(await page.getByRole("alert").count(), 0);

    // The same for the next songs.
    await page.route("**/next/*.json", (route) => route.abort());
    await houses(page).first().click();
    await says(page, "Could not load the next songs.");
    assert.equal(await title(page).innerText(), "Kesariya");
    assert.equal(await cards(page).count(), 0);
    await page.getByRole("button", { name: "Try again" }).click();
    await says(page, "Could not load the next songs.");
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    assert.equal((await dealt(page)).length, 5);
  });

  await test("3b", "the page of a song shows it and the next one before the songs are loaded, and a vote then is not lost", async ({ page, calls, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); });
    // How often a clip was stopped before its end
    await page.addInitScript(() => {
      window.cut = 0;
      const { pause } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.pause = function () { if (!this.ended) window.cut++; return pause.call(this); };
    });
    let open;
    const closed = new Promise((r) => { open = r; });
    await page.route("**/songs.json", async (route) => { await closed; await route.continue(); });
    await page.goto(base + songPages.get(TUM_HI_HO));
    await covered(page, 2);
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
    assert.equal(await cards(page).count(), 1);
    assert.equal(await page.locator(".card.empty").count(), 4);
    const first = cards(page).first();
    const [id, name] = [await first.locator("h3").getAttribute("id"), await first.locator("h3").innerText()];
    assert.equal(await first.locator(".reason").innerText(), "Often played with Tum Hi Ho");
    const next = songAt(Number(id.replace("song-", "")));
    assert.deepEqual(lookups(calls), [[TUM_HI_HO, next.id]]);
    // Clip, panel and vote already work.
    await tap(hear(first));
    await stop(first).waitFor();
    await tap(otherApps(first));
    assert.deepEqual(await links(page), searches(next));
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await tap(first.getByRole("button", { name: "Like" }));
    const before = await places(page, ".board *, .card:first-child :is(.front, .hear) *");
    const cut = await page.evaluate(() => window.cut);
    await tap(hear(first));
    await first.locator(".clip.on:not(.waiting)").waitFor();
    open();
    const all = await dealt(page);
    await hear(first).waitFor(); // the clip has come to its end
    assert.equal(await page.evaluate(() => window.cut), cut, "the clip was stopped when the songs came");
    // It stays as it was, and four more come.
    assert.deepEqual([all.length, all[0]], [5, id]);
    assert.equal(await first.getByRole("button", { name: "Liked" }).count(), 1);
    unmoved(before, await places(page, ".board *, .card:first-child :is(.front, .hear) *"));
    await covered(page);
    const asked = lookups(calls);
    assert.deepEqual([asked.length, asked[1].length, new Set(asked.flat()).size], [2, 4, 6], "two calls, and no song in both");
    assert.deepEqual(sent.map(({ kind, from, to, card, src }) => ({ kind, from, to, card, src })), ["clip", "like", "clip"].map((kind) => ({ kind, from: TUM_HI_HO, to: next.id, card: 1, src: "engine" })));
    // The liked song counts: the next five come after it.
    await tap(page.getByRole("button", { name: "Five more" }));
    await dealt(page, all);
    assert((await page.locator(".card .reason").allInnerTexts()).some((reason) => reason.includes(name)), `nothing follows from ${name}`);
  });

  await test("3c", "while the songs are not there, links work by themselves, and what fails can be tried again", async ({ page, tap }) => {
    await page.route("**/songs.json", (route) => route.abort());
    await page.goto(base + songPages.get(TUM_HI_HO));
    await says(page, "Could not load the songs. Check your connection.");
    assert.equal(await cards(page).count(), 1);
    const name = await cards(page).locator("h3").innerText();
    await tap(door(cards(page).first()));
    await shows(page, name);
    await says(page, "Could not load the songs. Check your connection.");
    await tap(page.locator(".brand"));
    await page.getByRole("heading", { name: EXAMPLES }).waitFor();
    await tap(houses(page).first());
    await shows(page, "Kesariya");
    await says(page, "Could not load the songs. Check your connection.");
    await page.unrouteAll();
    await page.route("**/next/*.json", (route) => route.abort());
    await tap(page.getByRole("button", { name: "Try again" }));
    await says(page, "Could not load the next songs.");
    assert.equal(await cards(page).count(), 1);
    await page.unrouteAll();
    await tap(page.getByRole("button", { name: "Try again" }));
    await cards(page).nth(4).waitFor();
    assert.equal(await cards(page).count(), 5);
    assert.equal(await page.getByRole("alert").count(), 0);
  });

  await test("3d", "the pages that the build has drawn are exactly those that the script begins with", async ({ page, base }) => {
    for (const address of ["/", songPages.get(TUM_HI_HO), songPages.get(KESARIYA)]) await asBuilt(page, base + address);
  }, { sites: BOTH });

  await test(4, "links open their song, unknown numbers say so, Back returns to the song before", async ({ page, tap }) => {
    const gone = "We don't have this song any more.";
    // An old link: it gets today's address, which is not a new step.
    await page.goto(base);
    await ready(page);
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await shows(page, "Tum Hi Ho");
    assert.equal(await here(page), songPages.get(TUM_HI_HO));
    await page.goBack();
    await ready(page);
    await page.goForward();
    await shows(page, "Tum Hi Ho");
    await search(page).fill("kesariya");
    await tap(results(page).first());
    assert.deepEqual([await title(page).innerText(), await here(page)], ["Kesariya", songPages.get(KESARIYA)]);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.equal(await here(page), songPages.get(TUM_HI_HO));
    await page.goForward();
    await shows(page, "Kesariya");
    // Going back and forth adds no steps: one step back is still Tum Hi Ho.
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    // A page of a song whose name has changed since, or was cut off, but whose number is whole.
    for (const address of [`/song/an-old-name-${KESARIYA}`, `/song/${KESARIYA}`]) {
      await page.goto(base + address);
      await shows(page, "Kesariya");
      assert.equal(await here(page), songPages.get(KESARIYA));
    }
    await page.goto(`${base}/song/no-song-${NOBODY}`);
    await says(page, gone);
    await page.goto(`${base}/song/no-number`);
    await shows(page, "Page not found");

    await page.goto(`${base}/?song=${NOBODY}`);
    await says(page, gone);
    await ready(page);
    // Our own server hangs: three seconds, not longer.
    await page.route("**/api/new", () => {});
    await page.goto(`${base}/?song=${NOBODY}`);
    await says(page, "Looking for this song…");
    const from = Date.now();
    await says(page, gone);
    const took = Date.now() - from;
    assert(took > 2000 && took < 4000, `it took ${took} milliseconds`);
    await ready(page);
  });

  await test("4c", "an address that asks for something never shows the start page first, and nothing jumps, but the start page itself waits for no script", async ({ page, base }) => {
    const scripts = ({ pathname }) => /^\/assets\/.*\.js$/.test(pathname);
    const start = () => page.locator("#title").filter({ hasText: "Pick a song you love" });
    let go;
    /** Opens the address, with the scripts still on their way */
    const open = async (address) => {
      const come = new Promise((done) => { go = done; });
      await page.unroute(scripts);
      await page.route(scripts, async (route) => { await come; await route.fallback(); });
      await page.goto(base + address, { waitUntil: "commit" });
      await start().waitFor({ state: "attached" });
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    };
    await page.addInitScript(() => {
      window.moved = 0;
      new PerformanceObserver((list) => { for (const one of list.getEntries()) window.moved += one.value; }).observe({ type: "layout-shift", buffered: true });
      // Every frame: does the visitor see the start page?
      window.seen = false;
      const look = () => { const e = document.querySelector(".top.start h1"); if (e && getComputedStyle(e).visibility === "visible") window.seen = true; requestAnimationFrame(look); };
      look();
    });
    const name = page.locator(".brand > span");
    for (const [address, there] of [[`/?song=${TUM_HI_HO}`, "Tum Hi Ho"], ["/?singer=Arijit+Singh", "Songs by Arijit Singh"], ["/?my=songs", "Your songs"]]) {
      await open(address);
      assert.equal(await start().isVisible(), false, `${address} shows the start page`);
      assert.equal(await name.isVisible(), true, `${address} shows nothing at all`);
      const before = await name.boundingBox();
      go();
      await shows(page, there);
      const after = await name.boundingBox();
      for (const side of ["x", "y", "width", "height"]) assert(Math.abs(after[side] - before[side]) < 1, `the name of the site has moved: ${side} ${before[side]}, then ${after[side]}`);
      const { seen, moved } = await page.evaluate(() => ({ seen: window.seen, moved: window.moved }));
      assert.equal(seen, false, `${address} showed the start page for a moment`);
      assert(moved < 0.1, `${address}: the page jumped by ${moved}`);
    }
    for (const address of ["/", "/?utm_source=chat"]) {
      await open(address);
      assert.equal(await start().isVisible(), true, `${address} waits for the script`);
      go();
      await ready(page);
    }
    // A song that we do not have leads to the start page, and that is in sight.
    await open(`/?song=${NOBODY}`);
    go();
    await says(page, "We don't have this song any more.");
    assert.equal(await start().isVisible(), true);
    // Without our scripts the start page is better than nothing.
    await page.unroute(scripts);
    await page.route(scripts, (route) => route.fulfill({ status: 200, contentType: "text/javascript", body: "" }));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await start().waitFor();
  }, { sites: BOTH });

  await test("4b", "Share opens the phone's own window, or copies the link", async ({ page, tap, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await shows(page, "Tum Hi Ho");
    const link = `${base}/song/tum-hi-ho-1073359419`;
    const button = page.locator(".board").getByRole("button", { name: /^(Share|Link copied)$/ }); // it says so itself after the tap
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); });
    await tap(button);
    await says(page, "Link copied");
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), link);
    await page.reload();
    await page.evaluate(() => { Object.defineProperty(navigator, "share", { value: async (what) => { window.shared = what; }, configurable: true }); });
    await tap(button);
    await page.waitForFunction(() => window.shared);
    assert.deepEqual(await page.evaluate(() => window.shared), { title: "Tum Hi Ho | Song Next Door", url: link });
    assert.equal(await page.getByText("Link copied").count(), 0);
  });

  await test(5, "the keyboard alone is enough to search, to choose a song and to use the cards", async ({ page }) => {
    const at = () => page.evaluate(() => { const e = document.activeElement; return `${e.closest(".card")?.querySelector("h3").id ?? ""} ${e.textContent}`; });
    await page.goto(base);
    await ready(page);
    while (!(await search(page).evaluate((e) => e === document.activeElement))) await page.keyboard.press("Tab");
    await page.keyboard.type("kesariya");
    await results(page).first().waitFor();
    await page.keyboard.press("Enter"); // picks the first result
    await shows(page, "Kesariya");
    assert.equal(await results(page).count(), 0);
    while (!(await search(page).evaluate((e) => e === document.activeElement))) await page.keyboard.press("Shift+Tab");
    await page.keyboard.type("tumhi ho");
    await results(page).first().waitFor();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    assert.equal(await page.evaluate(() => document.activeElement.textContent.includes("Tum Hi Ho")), true);
    await page.keyboard.press("Escape");
    assert.equal(await results(page).count(), 0);
    assert.equal(await search(page).evaluate((e) => e === document.activeElement), true);
    await page.keyboard.type(" "); // opens the list again
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await shows(page, "Tum Hi Ho");
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
    const [first, second] = await dealt(page);
    for (let i = 0; i < 20 && (await at()) !== `${first} Like`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.equal(await at(), `${first} Liked`, "the reading position was lost");
    for (let i = 0; i < 20 && (await at()) !== `${second} Skip`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Space");
    assert.equal(await at(), `${second} Skipped`);
    for (let i = 0; i < 40 && (await at()) !== " Five more"; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    const [third] = await dealt(page, [first, second]);
    assert.equal(await at(), " Next songs");
    const name = await page.locator(`#${third}`).innerText();
    for (let i = 0; i < 20 && (await at()) !== `${third} ${name}`; i++) await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await shows(page, name);
    assert.equal(await page.evaluate(() => document.activeElement.id), "title");
  });

  await test(6, "a picked song gets five different songs, each with a reason", async ({ page, tap }) => {
    await page.goto(base);
    await ready(page);
    for (const name of ["Kesariya", "Softly", "Naatu Naatu"]) {
      await tap(houses(page).filter({ hasText: name }));
      const ids = await dealt(page);
      assert.equal(ids.length, 5);
      assert.equal(new Set(ids).size, 5);
      const reasons = await page.locator(".card .reason").allInnerTexts();
      assert.equal(reasons.length, 5);
      for (const reason of reasons) assert.match(reason, REASON);
      await page.goBack();
      await ready(page);
    }
  });

  await test(7, "Like and Skip mark their own card and move nothing; Five more brings songs that were not there before", async ({ page, tap, base }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const seen = await dealt(page);
    await covered(page); // what Apple's answer may move is a matter for test 11b
    const before = await places(page);
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(cards(page).nth(3).getByRole("button", { name: "Skip" }));
    await page.locator(".liked + .card + .skipped").waitFor();
    assert.deepEqual(await cards(page).evaluateAll((all) => all.map((c) => [...c.querySelectorAll("button")].filter((b) => /^(Like|Skip)/.test(b.textContent)).map((b) => b.textContent + (b.ariaDisabled ? " off" : "")).join())),
      ["Like,Skip", "Liked off,Skip off", "Like,Skip", "Like off,Skipped off", "Like,Skip"]);
    unmoved(before, await places(page));
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
    assert.equal(await page.locator(".liked .reason").innerText(), "More like this next.");
    assert.match(await page.locator(".skipped .reason").innerText(), /^Less of .+ next\.$/);
    // There is no way back.
    await cards(page).nth(1).getByRole("button", { name: "Skip" }).dispatchEvent("click");
    assert.equal(await cards(page).nth(1).getByRole("button", { name: "Skipped" }).count(), 0);
    for (let i = 0; i < 4; i++) {
      await tap(page.getByRole("button", { name: "Five more" }));
      const now = await dealt(page, seen);
      assert.equal(now.length, 5);
      seen.push(...now);
    }
    assert.equal(new Set(seen).size, 25);
    assert.equal(await page.locator(".liked, .skipped").count(), 0);
    assert.equal(await title(page).innerText(), "Tum Hi Ho");
  }, { sites: BOTH });

  await test(8, "a tap anywhere on the front of a house, or on its arrow, puts that song on screen, with new cards, and Back returns to the same five at the same place", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    const before = await dealt(page);
    const card = cards(page).nth(4);
    const [id, name] = [before[4], await card.locator("h3").innerText()];
    await card.scrollIntoViewIfNeeded();
    const height = await page.evaluate(() => scrollY);
    await tap(card.locator(".front")); // in the middle of it
    await shows(page, name);
    const after = await dealt(page, before);
    assert.equal(after.length, 5);
    assert(!after.includes(id));
    assert.equal(await here(page), songPages.get(songAt(Number(id.replace("song-", ""))).id));
    assert.equal(await page.evaluate(() => scrollY), 0);
    const second = await cards(page).nth(1).locator("h3").innerText();
    await tap(cards(page).nth(1).locator(".go"));
    await shows(page, second);
    await page.goBack();
    await shows(page, name);
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    assert.deepEqual(await dealt(page), before, "Back brings other songs");
    assert.equal(await page.evaluate(() => scrollY), height, "Back leads to another place");
  });

  await test(9, "names are shown as text, never as page code", async ({ page, tap }) => {
    const evil = "<img src=x onerror=alert(1)>";
    await page.route("**/songs.json", async (route) => {
      const reply = await route.fetch();
      const file = await reply.json();
      const song = file.songs.find(([id]) => id === TUM_HI_HO);
      song[1] = evil;
      file.films[song[2]][0] = `${evil} film`;
      file.singers[song[3][0]] = `${evil} singer`;
      await route.fulfill({ response: reply, json: file });
    });
    page.on("dialog", () => assert.fail("the code ran"));
    await page.goto(base);
    await ready(page);
    await search(page).fill(evil);
    await tap(results(page).filter({ has: page.locator(".name", { hasText: evil }) }).first()); // the evil singer has other songs
    await dealt(page);
    assert.equal(await title(page).innerText(), evil);
    assert.equal(await page.title(), `${evil} | Song Next Door`);
    await page.getByText(`Film: ${evil} film`, { exact: true }).waitFor();
    await page.getByText(`Often played with ${evil}`).first().waitFor();
    assert.equal(await page.locator('img[src="x"]').count(), 0);
  });

  await test(10, "nothing plays before a tap, one clip at a time, and after a clip nothing starts", async ({ page, calls, tap }) => {
    await page.addInitScript(() => {
      window.plays = 0;
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () { window.plays++; return play.call(this); };
    });
    const sounds = () => page.evaluate(() => ({ players: document.querySelectorAll("audio, video").length, plays: window.plays, on: [...document.querySelectorAll("audio")].filter((a) => !a.paused).length }));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const [onScreen, first, second, third] = await songsHere(page);
    await sleep(300);
    assert.deepEqual(await sounds(), { players: 1, plays: 0, on: 0 });
    assert.deepEqual(clips(calls), [], "a clip was loaded before a tap");
    assert.equal(await page.locator("audio").getAttribute("preload"), "none");
    assert.equal(await hear(page).count(), 6);

    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await tap(hear(cards(page).nth(1)));
    await stop(cards(page).nth(1)).waitFor();
    assert.equal(await stop(page).count(), 1, "two clips at a time");
    assert.deepEqual(await sounds(), { players: 1, plays: 2, on: 1 });
    // The pretend clip lasts one second.
    await page.waitForFunction(() => !document.querySelector(".clip.on"));
    await sleep(700);
    assert.deepEqual(await sounds(), { players: 1, plays: 2, on: 0 });

    // A tap on "Stop" stops it.
    await tap(hear(cards(page).nth(2)));
    await tap(stop(cards(page).nth(2)));
    assert.deepEqual(await sounds(), { players: 1, plays: 3, on: 0 });
    assert.equal(await stop(page).count(), 0);
    // So does a page that goes out of sight.
    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await page.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; });
    assert.deepEqual(await sounds(), { players: 1, plays: 4, on: 0 });
    // So do new cards, but only for a clip of the cards before. The song on screen stays, and so does its clip.
    const more = page.getByRole("button", { name: "Five more" });
    let now = await dealt(page);
    await tap(hear(cards(page).nth(0)));
    await stop(cards(page).nth(0)).waitFor();
    await more.dispatchEvent("click");
    now = await dealt(page, now);
    assert.equal((await sounds()).on, 0);
    await tap(hear(board(page)));
    for (let i = 0; i < 100 && !clips(calls).includes(onScreen.id); i++) await sleep(20); // until the browser has asked for it: the end of this test counts it
    await more.dispatchEvent("click");
    await dealt(page, now);
    assert.equal((await sounds()).on, 1);
    assert.equal(await stop(board(page)).count(), 1);
    // And going to another song stops it.
    await door(cards(page).nth(0)).dispatchEvent("click");
    assert.deepEqual(await sounds(), { players: 1, plays: 6, on: 0 });
    assert.deepEqual([...new Set(clips(calls))].sort(), [onScreen, first, second, third].map((s) => s.id).sort(), "a clip of another song");
    // Nothing of all this is kept.
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, sessionStorage.length, (await caches.keys()).length, (await indexedDB.databases()).length, document.cookie]), [0, 0, 0, 0, ""]);
  });

  await test(11, "every cover and clip has Apple's badge with the right link and the words in the same card", async ({ page, calls, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    await tap(cards(page).nth(3).getByRole("button", { name: "Skip" })); // fades, but not what is Apple's
    const songs = await songsHere(page);
    const parts = await page.locator(".board, .card").evaluateAll((all) => all.map((part) => {
      const [cover, badge, picture] = ['img[src*="mzstatic"]', "a.badge", "a.badge img"].map((s) => part.querySelector(s));
      const { width, height } = picture.getBoundingClientRect();
      const box = cover.getBoundingClientRect();
      let seen = 1;
      let filter = "";
      for (let e = picture; e; e = e.parentElement) { const s = getComputedStyle(e); seen *= Number(s.opacity); filter += s.filter.replace("none", ""); }
      return {
        cover: cover.src, whole: box.width >= 88 && Math.abs(box.width - box.height) < 1, clip: part.querySelector(".clip").textContent,
        link: badge.href, badge: picture.getAttribute("src"), alt: picture.alt, high: height >= 30, shape: Math.abs(width / height - 140.62 / 41) < 0.02, seen, filter,
        words: part.innerText.includes("provided courtesy of iTunes"),
      };
    }));
    assert.deepEqual(parts, songs.map(({ id }) => ({
      cover: `https://is1-ssl.mzstatic.com/image/thumb/Music/test/${id}/400x400bb.webp`, whole: true, clip: "Hear a clip",
      link: `https://music.apple.com/in/album/test-song/2?i=${id}&uo=4`, badge: "/apple-music-badge.svg", alt: "Listen on Apple Music", high: true, shape: true, seen: 1, filter: "",
      words: true,
    })));
    assert.deepEqual(lookups(calls), [songs.map((s) => s.id)], "one call for all six songs");
    // The covers of the start view: tests 61 and 61 with a letter in more/wlook.cjs.
  });

  await test("11c", "if Apple ever drops the sharper covers, those that it names itself are shown", async ({ page }) => {
    await page.route("**/400x400bb.webp", (route) => route.fulfill({ status: 404, body: "" }));
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    await page.waitForFunction(() => { const all = [...document.querySelectorAll(".cover img")]; return all.length === 6 && all.every((img) => img.complete && img.naturalWidth); });
    assert.deepEqual([...new Set(await page.locator(".cover img").evaluateAll((all) => all.map((img) => img.src.split("/").pop())))], ["100x100bb.jpg"]);
    // Without any picture: the first letter of the title.
    await page.unrouteAll();
    await page.route(/mzstatic\.com/, (route) => route.fulfill({ status: 404, body: "" }));
    await page.reload();
    await covered(page);
    await page.waitForFunction(() => !document.querySelector(".cover img"));
    assert.equal(await board(page).locator(".cover").innerText(), "T");
  });

  await test("11b", "nothing moves when Apple answers, and what Apple leaves out is missing without a word", async ({ page, base }) => {
    let answer;
    const wait = new Promise((r) => { answer = r; });
    await page.route("https://itunes.apple.com/lookup*", async (route) => {
      const ids = new URL(route.request().url()).searchParams.get("id").split(",");
      const good = (id) => ({ trackId: Number(id), trackViewUrl: `https://music.apple.com/in/album/x/2?i=${id}`, artworkUrl100: `https://is1-ssl.mzstatic.com/${id}/100x100bb.jpg`, previewUrl: `https://audio-ssl.itunes.apple.com/itunes-assets/${id}.m4a` });
      const all = ids.map(good);
      delete all[2].previewUrl;
      all[3].trackViewUrl = "https://music.apple.com.evil.test/x";
      all[4].artworkUrl100 = "https://evil.test/cover.jpg";
      all[5].previewUrl = "http://audio-ssl.itunes.apple.com/x.m4a";
      all.splice(1, 1); // Apple does not know this song
      await wait;
      await route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: "text/javascript", body: JSON.stringify({ resultCount: all.length, results: all }) });
    });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await page.evaluate(() => document.fonts.ready);
    const before = await places(page, LASTING);
    const has = () => page.locator(".board, .card").evaluateAll((all) => all.map((part) => ["img[src*=mzstatic]", ".clip", ".badge", ".courtesy"].map((s) => (part.querySelector(s) ? 1 : 0)).join("")));
    assert.deepEqual(await has(), Array(6).fill("0000"));
    answer();
    await page.locator(".badge").first().waitFor();
    assert.deepEqual(await has(), ["1111", "0000", "1011", "0000", "0111", "1011"]);
    unmoved(before, await places(page, LASTING));
  }, { sites: BOTH });

  await test(12, "the panel for other apps has five right links and nothing of Apple's, and opening it stops a clip", async ({ page, calls, tap }) => {
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    const songs = await songsHere(page);
    const parts = page.locator(".board, .card");
    for (const n of [0, 1, 5]) {
      await tap(hear(parts.nth(n)));
      await stop(parts.nth(n)).waitFor();
      await tap(otherApps(parts.nth(n)));
      await panel(page).waitFor();
      assert.equal(await page.evaluate(() => document.querySelector("audio").paused), true);
      assert.equal(await page.locator(".clip.on").count(), 0);
      assert.deepEqual(await links(page), searches(songs[n]));
      assert.deepEqual((await seen(panel(page))).split("\n").slice(0, 2), [songs[n].name, songs[n].singer]);
      assert.equal(await panel(page).locator(`img, audio, video, ${APPLE}`).count(), 0);
      assert.doesNotMatch(await panel(page).innerText(), /apple|itunes/i);
      // Nor does a cover show beside it: what lies behind the panel is filled completely.
      assert.match(await panel(page).evaluate((d) => { const s = getComputedStyle(d, "::backdrop"); return `${s.backgroundColor} ${s.opacity} ${s.width === `${innerWidth}px` && s.height === `${innerHeight}px`}`; }), /^rgb\([^/]+\) 1 true$/);
      if (n === 1) await page.keyboard.press("Escape");
      else await tap(panel(page).getByRole("button", { name: "Close" }));
      await panel(page).waitFor({ state: "detached" });
      assert.equal(await otherApps(parts.nth(n)).evaluate((b) => b === document.activeElement), true, "the reading position was lost");
    }
    assert.deepEqual(searches(songs[0])[1][1], "https://open.spotify.com/search/Tum%20Hi%20Ho%20Arijit%20Singh");
    assert.equal(lookups(calls).length, 1);
    // The browser's Back does not leave the panel lying over another view.
    await page.goto(base);
    await ready(page);
    await tap(houses(page).first());
    await dealt(page);
    await tap(otherApps(cards(page).nth(1)));
    await panel(page).waitFor();
    await page.goBack();
    await ready(page);
    assert.equal(await panel(page).count(), 0);
  });

  for (const [mode, what] of [["down", "Apple does not answer"], ["busy", "Apple answers 403"]]) {
    await test(13, `${what}: cards, reasons and other apps still work, and there is no second call within 60 seconds`, async ({ page, calls, tap }) => {
      await page.clock.install();
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      const seen = await dealt(page);
      const still = async () => {
        assert.equal(await cards(page).count(), 5);
        for (const reason of await page.locator(".card .reason").allInnerTexts()) assert.match(reason, REASON);
        assert.equal(await page.locator(APPLE).count(), 0);
        assert.equal(await page.locator("[role=alert]").count(), 0);
      };
      await still();
      for (let i = 0; i < 3; i++) {
        await page.clock.fastForward(15_000);
        await tap(page.getByRole("button", { name: "Five more" }));
        seen.push(...(await dealt(page, seen)));
        await still();
      }
      const songs = await songsHere(page);
      await tap(otherApps(cards(page).nth(2)));
      assert.deepEqual(await links(page), searches(songs[3]));
      await tap(panel(page).getByRole("button", { name: "Close" }));
      assert.equal(lookups(calls).length, 1);
      // After the minute it does not ask by itself, but the next cards do.
      await page.clock.fastForward(30_000);
      await sleep(200);
      assert.equal(lookups(calls).length, 1);
      await tap(page.getByRole("button", { name: "Five more" }));
      await dealt(page, seen);
      await still();
      assert.equal(lookups(calls).length, 2);
      assert.equal(lookups(calls)[1][0], TUM_HI_HO, "the song on screen has no cover yet");
    }, { mode });
  }

  await test(14, "moving quickly through many songs makes at most 15 calls to Apple in 60 seconds", async ({ page, calls }) => {
    await page.clock.install();
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    let now = await dealt(page);
    for (let i = 0; i < 20; i++) {
      const button = i % 2 ? page.getByRole("button", { name: "Five more" }) : door(cards(page).first());
      await button.dispatchEvent("click");
      now = await dealt(page, now);
    }
    await sleep(200);
    assert.equal(lookups(calls).length, 15);
    assert.equal(await cards(page).locator(".badge").count(), 0);
    // The last cards wait for their covers. Those that the visitor left behind do not.
    await page.clock.fastForward(61_000);
    await covered(page, 2);
    assert.equal(lookups(calls).length, 16);
    const last = atApple(now); // it may be fewer than five after so many
    assert.deepEqual(lookups(calls)[15].slice(-last.length), last);
  });

  // As the owner's emergency switch builds it. The site must stay useful, with and without full songs.
  for (const [folderName, withFull] of [["without-clips", false], ["without-clips-but-full-songs", true]]) {
    await test(15, `a build without clips makes no call to Apple, ${withFull ? "with" : "without"} full songs`, async ({ page, calls, tubes, tap }) => {
      const folder = build(folderName, ["without-clips", { VITE_FULL: withFull ? "on" : "off" }]);
      if (withFull) writeFileSync(path.join(folder, "data/videos.json"), JSON.stringify(videoList()));
      await otherBuild(page, folder);
      for (const address of ["/", songPages.get(TUM_HI_HO)]) await asBuilt(page, base + address);
      await page.goto(base);
      await ready(page);
      await page.goto(base + songPages.get(TUM_HI_HO));
      const seen = await dealt(page);
      const songs = await songsHere(page);
      await tap((withFull ? more : otherApps)(cards(page).nth(0)));
      const { name, singer } = songs[1];
      assert.deepEqual(await links(page), [...searches(songs[1]), ["Apple Music", `https://music.apple.com/in/search?term=${encodeURIComponent(`${name} ${singer}`)}`, "_blank"]]);
      await tap(panel(page).getByRole("button", { name: "Close" }));
      await tap(page.getByRole("button", { name: "Five more" }));
      assert.equal((await dealt(page, seen)).length, 5);
      await tap(door(cards(page).nth(1)));
      await dealt(page);
      await sleep(300);
      const none = async () => {
        assert.equal(await page.locator(`${APPLE}, .cover, .listen, audio`).count(), 0);
        assert.doesNotMatch(await page.locator("body").innerText(), /apple|itunes|clip/i);
        assert.deepEqual(calls, []);
      };
      await none();
      if (!withFull) return assert.deepEqual(tubes, []);
      // The dock works too. The buttons for the queue come with it.
      await openSong({ page, base });
      await tap(full(board(page)));
      await agree(page, tap);
      await plays(page, songAt(file.songs.findIndex(([id]) => id === TUM_HI_HO)));
      await lineUp(page, tap, 1);
      await tap(dock(page).getByRole("button", { name: "Close" }));
      await none();
      tubes.length = 0; // this build may call YouTube, only its songs come from the server of the site that may not
    }, { sizes: [SIZES[0]] });
  }

  await test(26, "a site without full songs never calls YouTube and does not speak of its player", async ({ page, calls, tubes, tap }) => {
    await page.goto(base);
    await ready(page);
    await page.goto(base + songPages.get(TUM_HI_HO));
    await covered(page);
    // Behind ⋯ stand the visitor's own lists and the other apps, on every site.
    assert.deepEqual([await full(page).count(), await more(page).count(), await page.locator(".dock, .later").count()], [6, 6, 0]);
    await tap(more(board(page)));
    assert.deepEqual(await links(page), searches(songAt(file.songs.findIndex(([id]) => id === TUM_HI_HO))));
    assert.equal(await page.locator(`dialog :is(${APPLE})`).count(), 0);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.doesNotMatch(await page.locator("body").innerText(), /youtube/i);
    for (const [address, heading] of PAGES) {
      await page.goto(base + address);
      assert.equal(await title(page).innerText(), heading);
      assert.equal(await page.locator(".foot p").innerText(), "Free. No login, no adverts.");
      assert.doesNotMatch((await page.locator("body").innerText()).replace(/Song Next Door is not connected with .*?\./, ""), /youtube/i);
    }
    assert.deepEqual(tubes, []);
    assert.deepEqual(calls.filter(({ known }) => !known), []);
  }, { sizes: [SIZES[0]] });
}

async function fullSongTests() {
  const on = { sites: [FULL] };

  await test(27, "nothing from YouTube loads before the notice is answered, nor before a tap on a later visit, and the notice is asked once", async ({ page, tubes, tap, base }) => {
    const stored = () => page.evaluate(() => Object.entries(localStorage).map(([key, value]) => [key, JSON.parse(value)]));
    await openSong({ page, base });
    await covered(page);
    const [song] = await songsHere(page);
    await tap(full(board(page)));
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Full songs play in YouTube's player");
    assert.deepEqual(await dock(page).locator("a").evaluateAll((all) => all.map((a) => [a.textContent, a.href, a.target])), [
      ["Our terms", `${base}/terms`, "_blank"], ["Our privacy page", `${base}/privacy`, "_blank"],
      ["YouTube's Terms of Service", "https://www.youtube.com/t/terms", "_blank"], ["Google's Privacy Policy", "http://www.google.com/policies/privacy", "_blank"],
    ]);
    // "Not now": nothing was loaded, nothing is kept, and the reading position is where it was.
    await tap(dock(page).getByRole("button", { name: "Not now" }));
    assert.equal(await dock(page).count(), 0);
    assert.equal(await full(board(page)).evaluate((b) => b === document.activeElement), true);
    await sleep(300);
    assert.deepEqual([tubes, await stored()], [[], []]);
    await tap(full(board(page)));
    await tap(dock(page).getByRole("button", { name: "Play only this song" }));
    await plays(page, song);
    assert.deepEqual(await stored(), [["song-next-door", { agreed: 1, keep: false, small: false }]]);
    assert.equal(await dock(page).locator(".line .name").innerText(), "Tum Hi Ho");
    await dock(page).getByRole("status").filter({ hasText: "Now playing: Tum Hi Ho" }).waitFor();
    assert.equal(await dock(page).locator(".source").getAttribute("href"), `https://www.youtube.com/watch?v=${videoOf(song.id)}`);
    assert.deepEqual(tubes.map((url) => url.split("?")[0]), ["https://www.youtube.com/iframe_api", `https://www.youtube-nocookie.com/embed/${videoOf(song.id)}`]);
    assert.match(tubes[1], new RegExp(`origin=${encodeURIComponent(base)}`));

    // The next visit: no notice, and still nothing before a tap.
    tubes.length = 0;
    await openSong({ page, base });
    await sleep(300);
    assert.deepEqual(tubes, []);
    await tap(full(board(page)));
    await plays(page, song);
    assert.equal(await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).count(), 0);
    // Another song: the same player, and no second one.
    const [row] = await playable(page);
    await tap(full(cardOf(page, row)));
    await plays(page, songAt(row));
    assert.deepEqual([await page.evaluate(() => window.tubes), await page.locator("iframe").count()], [1, 1]);
  }, on);

  await test(28, "the player is large enough and nothing lies over it, with search results, Up next and More open, in both sizes", async ({ page, size, tap, base }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length);
    const all = async (what) => {
      await page.evaluate(() => scrollTo(0, 0));
      await inSight(page, what);
      // A long list of results ends above the dock.
      await search(page).fill("arijit");
      await results(page).nth(4).waitFor();
      await inSight(page, `${what}, results`);
      await search(page).fill("");
      const small = (await dock(page).getAttribute("class")).includes("small");
      const buttons = await dock(page).locator(".choices button").allInnerTexts();
      assert.deepEqual(buttons, small ? ["Next"] : ["Back", "Next", "Up next", "More"]);
      if (!small) {
        const button = dock(page).getByRole("button", { name: "Up next" });
        await tap(button);
        await upNext(page).locator("li").nth(4).waitFor();
        await inSight(page, `${what}, Up next`);
        const [above, under] = await Promise.all([upNext(page).boundingBox(), dock(page).boundingBox()]);
        assert(above.y >= 0 && above.y + above.height <= under.y, `${what}: "Up next" does not end above the dock`);
        await tap(button); // the same button closes it
        await upNext(page).waitFor({ state: "detached" });
      }
      for (const part of small ? [board(page)] : [board(page), dock(page)]) {
        await tap(more(part));
        await panel(page).waitFor();
        assert.equal(await panel(page).evaluate((d) => d.contains(document.activeElement)), true, "the reading position is not in the panel");
        await inSight(page, `${what}, More`);
        const [above, under] = await Promise.all([panel(page).boundingBox(), dock(page).boundingBox()]);
        assert(above.y >= 0 && above.y + above.height <= under.y, `${what}: the panel does not end above the dock`);
        await page.keyboard.press("Escape");
        await panel(page).waitFor({ state: "detached" });
        assert.equal(await more(part).evaluate((b) => b === document.activeElement), true, "the reading position was lost");
      }
      // The end of the page can be scrolled free of the dock.
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await inSight(page, `${what}, at the end of the page`);
      const [foot, under] = await Promise.all([page.locator(".foot").boundingBox(), dock(page).boundingBox()]);
      assert(foot.y + foot.height <= under.y + 1, `${what}: the end of the page is under the dock`);
    };
    await all("large");
    // A tap beside the panel closes it. So do a tap and Escape that come before the browser has drawn it.
    // The page stays in use beside the panel, and phones move a tap to the nearest link. So the tap goes to the place that is farthest from both.
    // On a phone the panel may need all the room above the dock. Then only its own button closes it.
    await tap(more(dock(page)));
    await panel(page).waitFor();
    const empty = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll("a, button, input, dialog[open], .dock")].map((e) => e.getBoundingClientRect());
      let best = { far: 0 };
      for (let y = 4; y < innerHeight; y += 4) for (let x = 4; x < innerWidth; x += 4) {
        const far = Math.min(...boxes.map((b) => Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom))));
        if (far > best.far && !document.elementFromPoint(x, y)?.closest("a, button, input")) best = { x, y, far };
      }
      return best;
    });
    if (empty.far >= 24) await (size.width < 600 ? page.touchscreen.tap(empty.x, empty.y) : page.mouse.click(empty.x, empty.y));
    else {
      assert(size.width < 600, "there is no room beside the panel on a large screen");
      await tap(panel(page).getByRole("button", { name: "Close" }));
    }
    await panel(page).waitFor({ state: "detached" });
    await shows(page, "Tum Hi Ho");
    for (const quick of ["pointerdown", "keydown"]) {
      assert.equal(await more(dock(page)).evaluate(async (button, kind) => {
        button.click();
        for (let i = 0; i < 20 && !document.querySelector("dialog[open]"); i++) await null;
        const there = Boolean(document.querySelector("dialog[open]"));
        document.body.dispatchEvent(kind === "keydown" ? new KeyboardEvent(kind, { key: "Escape", bubbles: true }) : new PointerEvent(kind, { bubbles: true }));
        return there;
      }, quick), true, "the panel did not open at once");
      await panel(page).waitFor({ state: "detached", timeout: 3000 });
    }
    if (size.width < 600) {
      await tap(dock(page).getByRole("button", { name: "Smaller" }));
      await all("small");
      await tap(dock(page).getByRole("button", { name: "Larger" }));
    } else assert.equal(await dock(page).getByRole("button", { name: "Smaller" }).count(), 0);
    // A phone with its keyboard open, or on its side
    for (const [width, height] of [[size.width, 440], [740, 360], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await sleep(100);
      await inSight(page, `${width} by ${height}`);
    }
    await page.setViewportSize(size);
    assert.equal(await page.evaluate(() => window.tubes), 1, "another size must not start the song again");
  }, on);

  await test(29, "while the dock is open nothing from Apple is on the page, and closing the dock brings it back", async ({ page, calls, tap, base }) => {
    await openSong({ page, base });
    await covered(page);
    const [song] = await songsHere(page);
    await page.evaluate(() => document.fonts.ready);
    const before = await places(page, LASTING);
    await tap(hear(cards(page).nth(1)));
    await stop(cards(page).nth(1)).waitFor();
    await tap(full(board(page)));
    // From the notice on: it speaks of YouTube.
    await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
    const none = async () => {
      assert.equal(await page.locator(APPLE).count(), 0);
      assert.equal(await page.evaluate(() => document.querySelector("audio").paused), true);
      assert.doesNotMatch(await page.locator("body").innerText(), /apple(?!'s India chart)|itunes/i);
    };
    await none();
    assert.equal(await page.locator(".later").count(), 0, "nothing can be queued before the notice is answered");
    unmoved(before, await places(page, LASTING));
    await agree(page, tap);
    await plays(page, song);
    await none();
    // In the room of the clip: the buttons for the queue, for every song that has a video and does not play already.
    assert.equal(await page.locator(".later").count(), (await playable(page)).length);
    unmoved(before, await places(page, LASTING));
    const asked = calls.length;
    const seen = await dealt(page);
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    const now = await dealt(page, seen);
    await tap(more(dock(page)));
    await panel(page).waitFor();
    await sleep(300);
    await none();
    assert.equal(calls.length, asked, "Apple was asked");
    // Closing: the panel goes too, because Apple's covers may not stand beside links to other apps.
    await dock(page).getByRole("button", { name: "Close" }).dispatchEvent("click");
    await covered(page);
    assert.deepEqual([await panel(page).count(), await dock(page).count(), await page.locator("iframe").count()], [0, 0, 0]);
    assert.deepEqual(lookups(calls).at(-1).slice(-atApple(now).length), atApple(now));
    assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue("--dock")), "");
  }, on);

  await test("29b", "the song goes on while the visitor walks through the site, and our other pages open in a tab of their own", async ({ page, tap, base, context }) => {
    await openSong({ page, base });
    const [song] = await songsHere(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, song);
    const colour = (part) => part.evaluate((e) => /\bc\d\b/.exec(e.className)[0]);
    assert.equal(await colour(dock(page)), await colour(board(page)), "the dock is not in the colour of its song");
    const still = async (what) => {
      assert.deepEqual(await page.evaluate(() => [window.tubes, window.played, document.querySelectorAll("iframe").length]), [1, [videoOf(TUM_HI_HO)], 1], what);
      assert.equal(await page.locator(APPLE).count(), 0, what);
      await inSight(page, what);
    };
    const name = await door(cards(page).first()).innerText();
    await door(cards(page).first()).dispatchEvent("click");
    await shows(page, name);
    await dealt(page);
    await still("another song");
    await page.goBack();
    await shows(page, "Tum Hi Ho");
    await still("Back");
    await tap(page.locator(".brand"));
    await ready(page);
    await still("the start view");
    await tap(page.getByRole("link", { name: "தமிழ் Tamil", exact: true }));
    await shows(page, "Tamil songs");
    await still("a list");
    const [other] = await Promise.all([context.waitForEvent("page"), tap(page.locator(".foot").getByRole("link", { name: "About" }))]);
    await other.waitForURL(`${base}/about`);
    await other.close();
    await still("About");
    // The name in the dock leads back to the song.
    await tap(dock(page).locator(".line"));
    await shows(page, "Tum Hi Ho");
    await dealt(page);
    await still("the song itself");
    await tap(dock(page).getByRole("button", { name: "Close" }));
    await covered(page);
    assert.equal(await page.locator('.foot a[target="_blank"]').count(), 0);
  }, on);

  const errors = [2, 5, 100, 101, 150, 153];
  await test(30, "every error of the player is told, leads to the other apps, and does not stop the next song", async ({ page, tap, base }) => {
    const word = dock(page).getByRole("alert").filter({ hasText: "YouTube cannot play this video here." });
    await openSong({ page, base });
    const [song] = await songsHere(page);
    const [row] = await playable(page);
    for (const code of errors) {
      await page.evaluate((c) => { window.fail = c; }, code);
      await tap(full(board(page)));
      if (code === errors[0]) await agree(page, tap);
      await word.waitFor();
      await inSight(page, `error ${code}`);
      await page.evaluate(() => { window.fail = 0; });
      await tap(full(cardOf(page, row)));
      await plays(page, songAt(row));
      assert.equal(await word.count(), 0, `the word about error ${code} is still there`);
    }
    await page.evaluate(() => { window.fail = 150; });
    await tap(full(board(page)));
    await word.waitFor();
    await tap(more(dock(page)));
    assert.deepEqual(await links(page), searches(song));
  }, on);

  await test("30b", "a phone that wants a tap on the player itself: the dock says so, and the word goes when the song plays", async ({ page, tap, base }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    const word = dock(page).getByRole("alert");
    await word.filter({ hasText: "Tap the play button in the video." }).waitFor();
    const before = await dock(page).locator("iframe").boundingBox();
    await page.evaluate(() => window.tube.tap());
    await word.waitFor({ state: "detached" });
    assert.deepEqual(await dock(page).locator("iframe").boundingBox(), before, "the player moved");
  }, { ...on, how: { blocked: true } });

  await test(31, "YouTube cannot be reached or does not answer: the page says so, and everything else works", async ({ page, tap, context, base }) => {
    await page.route("https://www.youtube.com/iframe_api", (route) => route.abort());
    await openSong({ page, base });
    const seen = await dealt(page);
    await tap(full(board(page)));
    await agree(page, tap);
    const word = dock(page).getByRole("alert");
    await word.filter({ hasText: "YouTube cannot be reached." }).waitFor();
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    const now = await dealt(page, seen);
    await tap(more(dock(page)));
    await panel(page).getByRole("link", { name: "Spotify" }).waitFor();
    await page.keyboard.press("Escape");
    // It is back: "Try again" plays the song.
    await page.unroute("https://www.youtube.com/iframe_api");
    await tap(dock(page).getByRole("button", { name: "Try again" }));
    await plays(page, songAt(file.songs.findIndex(([id]) => id === TUM_HI_HO)));
    assert.equal(await word.count(), 0);
    await dock(page).getByRole("button", { name: "Close" }).dispatchEvent("click");
    await covered(page, now.length + 1);

    // The player's own part never answers.
    const other = await context.newPage();
    await other.clock.install();
    await other.route("https://www.youtube-nocookie.com/**", () => {});
    await openSong({ page: other, base });
    await full(board(other)).click();
    await dock(other).locator("iframe").waitFor();
    await other.clock.fastForward(14_000);
    assert.equal(await dock(other).getByRole("alert").count(), 0);
    await other.clock.fastForward(2_000);
    await dock(other).getByRole("alert").filter({ hasText: "The song has not started yet." }).waitFor();
    await other.close();
  }, on);

  await test("31b", "a list of videos that is too old or belongs to other songs is not used, and nothing moves when the list comes", async ({ page, tubes, tap, base }) => {
    let list;
    let come;
    await page.route("**/data/videos.json", async (route) => {
      const good = await (await route.fetch()).json();
      await new Promise((done) => { come = done; });
      await route.fulfill({ json: { ...good, ...list } });
    });
    const day = (back) => new Date(Date.now() - back * 86_400_000).toISOString().slice(0, 10);
    const button = full(board(page));
    for (const [change, works] of [[{ made: day(29) }, true], [{ made: day(31) }, false], [{ version: "0000000000" }, false], [{ made: "" }, false]]) {
      list = change;
      come = undefined;
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await covered(page);
      await page.evaluate(() => document.fonts.ready);
      const before = await places(page, LASTING);
      assert.equal(await button.getAttribute("aria-haspopup"), "dialog");
      while (!come) await sleep(20);
      const came = page.waitForResponse("**/data/videos.json").then((reply) => reply.finished());
      come();
      await came;
      await sleep(200);
      unmoved(before, await places(page, LASTING));
      assert.equal(await button.getAttribute("aria-haspopup"), works ? null : "dialog", JSON.stringify(change));
    }
    // A song without a video leads to the other apps.
    await tap(button);
    await panel(page).getByRole("link", { name: "Spotify" }).waitFor();
    assert.deepEqual([tubes, await dock(page).count()], [[], 0]);
  }, on);

  await test(32, "five songs of the visitor play in order, then our picks, each with its reason, none twice, and the page does not move", async ({ page, tap, base }) => {
    await openSong({ page, base });
    const [first] = await songsHere(page);
    await tap(full(board(page)));
    await agree(page, tap);
    await plays(page, first);
    const own = [first, ...await lineUp(page, tap, 4)];
    await tap(dock(page).getByRole("button", { name: "Up next" }));
    await upNext(page).waitFor();
    assert.deepEqual(await coming(page), own.slice(1).map(({ name }) => ({ name, why: "" })).concat((await coming(page)).slice(4)));
    const before = await places(page, LASTING);
    const names = own.map(({ name }) => name);
    for (const song of own.slice(1)) {
      await page.evaluate(() => window.tube.end());
      await plays(page, song);
    }
    // From here on it is our turn.
    for (let i = 0; i < 12; i++) {
      await upNext(page).locator("li").first().waitFor();
      const [next] = await coming(page);
      assert.match(next.why, REASON);
      const because = /^Often played with (.+)$/.exec(next.why)?.[1];
      if (because) assert(names.includes(because), `"${next.why}": that song was not heard`);
      const count = await page.evaluate(() => { window.tube.end(); return window.played.length; });
      await page.waitForFunction((n) => window.played.length > n, count);
      assert.equal(await dock(page).locator(".line .name").innerText(), next.name);
      names.push(next.name);
    }
    const played = await page.evaluate(() => window.played);
    assert.deepEqual([played.length, new Set(played).size], [17, 17]);
    const songs = played.map((video) => file.songs.findIndex(([id]) => videoOf(id) === video));
    assert(songs.every((row) => hasVideo(row)), "a song without a video was chosen");
    assert.deepEqual(songs.map((row) => file.songs[row][1]), names);
    unmoved(before, await places(page, LASTING));
    assert.equal(await here(page), songPages.get(TUM_HI_HO));
    assert.equal(await page.evaluate(() => window.tubes), 1);
  }, on);

  await test(33, "Back, Next, Up, Remove, Play next, Shuffle, Repeat, and a tap on a song in the list", async ({ page, tap, base }) => {
    await openSong({ page, base });
    const [first] = await songsHere(page);
    await tap(full(board(page)));
    await tap(dock(page).getByRole("button", { name: "Play only this song" }));
    await plays(page, first);
    const [a, b, c] = await lineUp(page, tap, 3);
    // The last one again, with "Play next": it moves to the front, and stands there only once.
    await tap(cardOf(page, c.row).getByRole("button", { name: "Play next" }));
    await cardOf(page, c.row).getByRole("status").filter({ hasText: "It plays after this song." }).waitFor();
    assert.deepEqual(await cardOf(page, c.row).locator(".later button").evaluateAll((all) => all.map((e) => e.textContent + (e.ariaDisabled ? " off" : ""))), ["Plays next off", "In the queue off"]);
    const list = async (songs) => assert.deepEqual((await coming(page)).map(({ name }) => name), songs.map(({ name }) => name));
    const inList = (name, nth) => upNext(page).locator("li").nth(nth).getByRole("button", { name });
    const step = (name) => tap(dock(page).getByRole("button", { name, exact: true }));
    const focus = () => page.evaluate(() => document.activeElement.textContent);
    /** The button that has the reading position, and its song */
    const button = () => page.evaluate(() => [document.activeElement.ariaLabel, document.activeElement.closest("li")?.querySelector(".name").textContent]);
    await step("Up next");
    assert.equal(await focus(), "Up next");
    await list([c, a, b]);
    await tap(inList("Up", 1));
    await list([a, c, b]);
    assert.deepEqual(await button(), ["Up", a.name], "the reading position did not stay with the song and its button");
    await tap(inList("Remove", 1));
    await list([a, b]);
    assert.deepEqual(await button(), ["Remove", b.name]);

    await step("Next");
    await plays(page, a);
    await list([b]);
    await step("Back");
    await plays(page, first);
    await list([a, b]);
    // Later in a song Back begins it again.
    await step("Next");
    await plays(page, a);
    const count = await page.evaluate(() => { window.tube.at = 40; return window.played.length; });
    await step("Back");
    await page.waitForFunction((n) => window.tube.at === 0 && window.played.length === n + 1, count);
    await plays(page, a);

    // Repeat: all songs, then this song, then off.
    await tap(upNext(page).getByRole("button", { name: "Repeat: off" }));
    await page.evaluate(() => window.tube.end());
    await plays(page, b);
    await page.evaluate(() => window.tube.end());
    await plays(page, first);
    await tap(upNext(page).getByRole("button", { name: "Repeat: all songs" }));
    await page.evaluate(() => { window.tube.at = 200; window.tube.end(); });
    await page.waitForFunction(() => window.tube.at === 0);
    await plays(page, first);
    await tap(upNext(page).getByRole("button", { name: "Repeat: this song" }));
    await upNext(page).getByRole("button", { name: "Repeat: off" }).waitFor();

    // A tap on a song plays it, and the others stay.
    await tap(upNext(page).locator("li .line").nth(1));
    await plays(page, b);
    await list([a]);
    // Shuffle: the same songs. There is none with fewer than two.
    assert.equal(await upNext(page).getByRole("button", { name: "Shuffle" }).count(), 0);
    await page.keyboard.press("Escape");
    await upNext(page).waitFor({ state: "detached" });
    assert.equal(await dock(page).getByRole("button", { name: "Up next" }).evaluate((e) => e === document.activeElement), true, "the reading position was lost");
    const seen = await dealt(page);
    await page.getByRole("button", { name: "Five more" }).dispatchEvent("click");
    await dealt(page, seen);
    await lineUp(page, tap, 2);
    await step("Up next");
    const names = (await coming(page)).map(({ name }) => name).sort();
    await tap(upNext(page).getByRole("button", { name: "Shuffle" }));
    assert.deepEqual((await coming(page)).map(({ name }) => name).sort(), names);
    // The visitor said "only this song": after their own songs it is over, until they want more.
    for (const _ of names) {
      const n = await page.evaluate(() => { window.tube.end(); return window.played.length; });
      await page.waitForFunction((x) => window.played.length > x, n);
    }
    assert.deepEqual(await coming(page), []);
    const n = await page.evaluate(() => { window.tube.end(); return window.played.length; });
    await dock(page).getByRole("alert").filter({ hasText: "That was the last song." }).waitFor();
    await inSight(page, "after the last song");
    await tap(dock(page).getByRole("button", { name: "Keep playing" }));
    await page.waitForFunction((x) => window.played.length > x, n);
    assert.equal(await upNext(page).getByRole("switch", { name: "Keep playing similar songs" }).getAttribute("aria-checked"), "true");
    await upNext(page).locator("li").nth(3).waitFor();
    await tap(upNext(page).getByRole("switch"));
    assert.deepEqual(await coming(page), []);
  }, on);

  await test(34, "while nobody looks at the page the next song waits, and begins when they are back", async ({ page, tap, base }) => {
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    const look = (hidden) => page.evaluate((h) => {
      Object.defineProperty(document, "hidden", { configurable: true, value: h });
      Object.defineProperty(document, "visibilityState", { configurable: true, value: h ? "hidden" : "visible" });
      document.dispatchEvent(new Event("visibilitychange"));
    }, hidden);
    await look(true);
    await page.evaluate(() => window.tube.end());
    await sleep(400);
    assert.equal(await page.evaluate(() => window.played.length), 1, "a song began while the page was hidden");
    await look(false);
    await page.waitForFunction(() => window.played.length === 2);
    await look(true);
    await look(false);
    await sleep(200);
    assert.equal(await page.evaluate(() => window.played.length), 2, "coming back must not skip a song");
  }, on);

  await test("34b", "a song that cannot play is passed over, and after three in a row we stop", async ({ page, tap, base }) => {
    await page.clock.install();
    await openSong({ page, base });
    await tap(full(board(page)));
    await agree(page, tap);
    await page.waitForFunction(() => window.played?.length === 1);
    const word = (text) => dock(page).getByRole("alert").filter({ hasText: text }).waitFor();
    const name = () => dock(page).locator(".line .name").innerText();
    await page.evaluate(() => { window.fail = 150; window.tube.end(); });
    const names = [];
    for (const text of ["The next song comes in a moment.", "The next song comes in a moment.", "YouTube could not play three songs in a row."]) {
      await page.clock.runFor(100);
      await word(text);
      await inSight(page, text);
      names.push(await name());
      await page.clock.runFor(4000);
    }
    assert.equal(new Set(names).size, 3);
    assert.equal(await name(), names[2], "it must stop after three");
    // The visitor can go on. A song that plays makes an end of the counting.
    await page.evaluate(() => { window.fail = 0; });
    await tap(dock(page).getByRole("button", { name: "Next", exact: true }));
    await page.clock.runFor(100);
    await page.waitForFunction(() => window.played.length === 2);
    assert.equal(await dock(page).getByRole("alert").count(), 0);
  }, on);
}

/** Runs SQL in the local database and returns the rows. */
const sql = (command, site = PLAIN) => JSON.parse(execFileSync(process.execPath, [...wrangler, "d1", "execute", "DB", "--local", "--persist-to", site.data, "--json", "--command", command], { cwd: root, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }))[0].results;
const PAGES = [["/about", "About"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/nothing-here", "Page not found"]];
/** A song that is only on the chart. Made up, by a singer whom the site knows */
const CHART_SONG = 1999999999;

async function serverTests() {
  await test(16, "Like, Skip, clip and open arrive in the database once, with the right fields, and taps on the song on screen do not", async ({ page, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData())); });
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await dealt(page);
    await covered(page);
    // The links would open other websites. The page must still see the tap.
    await page.evaluate(() => document.addEventListener("click", (e) => { if (e.target.closest("a[target=_blank]")) e.preventDefault(); }, true));
    const why = await page.locator(".card .reason").allInnerTexts();
    const songs = await songsHere(page);
    const card = (n) => cards(page).nth(n - 1);
    const want = [];
    const expected = (kind, n) => want.push({ kind, from_id: TUM_HI_HO, to_id: songs[n].id, card: n, src: why[n - 1].startsWith("Popular") ? "popular" : "engine", version: String(file.version) });

    // The song on screen is on no card: none of this is sent.
    await tap(hear(board(page)));
    await tap(stop(board(page)));
    await tap(board(page).locator(".badge"));
    await tap(otherApps(board(page)));
    await tap(panel(page).getByRole("link", { name: "Spotify" }));
    await tap(panel(page).getByRole("button", { name: "Close" }));

    await tap(card(2).getByRole("button", { name: "Like" }));
    expected("like", 2);
    await card(2).getByRole("button", { name: "Skip" }).dispatchEvent("click"); // is off now
    await tap(card(4).getByRole("button", { name: "Skip" }));
    expected("skip", 4);
    await tap(hear(card(1)));
    expected("clip", 1);
    await tap(stop(card(1)));
    await tap(hear(card(1))); // a second time: sent, but kept once
    await tap(card(3).locator(".badge"));
    expected("open", 3);
    await tap(otherApps(card(5)));
    await tap(panel(page).getByRole("link", { name: "JioSaavn" }));
    expected("open", 5);
    await tap(panel(page).getByRole("button", { name: "Close" }));
    await page.waitForLoadState("networkidle");
    assert.equal(sent.length, 6);
    const { sid } = sent[0];
    assert.match(sid, /^[0-9a-f-]{36}$/);
    assert(sent.every((e) => e.sid === sid));
    assert.deepEqual(sql(`SELECT kind, from_id, to_id, card, src, version FROM events WHERE sid = '${sid}' ORDER BY id`), want);
  });

  sql(`INSERT INTO new_songs VALUES (${CHART_SONG}, 'Dakiya Chaand Ka', 'Arijit Singh & Shreya Ghoshal', 'Dakiya Chaand Ka - Single', 2026, 'Bollywood', 0, 3, ${Date.now()}, ${Date.now()})`);
  await test(17, "a song of Apple's chart is found by search, opens from its link and gets five cards", async ({ page, tap }) => {
    await page.goto(`${base}/?song=${CHART_SONG}`);
    await shows(page, "Dakiya Chaand Ka");
    assert.equal((await dealt(page)).length, 5);
    for (const reason of await page.locator(".card .reason").allInnerTexts()) assert.match(reason, REASON);
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("dakiya chand");
    const found = results(page).filter({ hasText: "Dakiya Chaand Ka" });
    await found.waitFor();
    await tap(found);
    await page.waitForFunction((id) => new URLSearchParams(location.search).get("song") === id, String(CHART_SONG));
    assert.equal((await dealt(page)).length, 5);
  });

  const kannada = file.songs.find((song) => song[5] === "kn");
  const singer = file.singers[kannada[3][0]];
  /** The visitor's browser reads the chart of a language from Apple itself */
  const chartsRead = (calls) => calls.flatMap(({ url }) => CHART.exec(url)?.[1] ?? []).map(Number);
  const KANNADA = 100036;
  const HAADU = { id: CHART_SONG + 1, title: "Hosa Haadu Namma", credit: singer, album: "Hosa Haadu Namma - Single", year: 2026, genre: "Kannada", explicit: true };
  charts.set(KANNADA, [HAADU]);
  await test("17d", "with a Kannada song on screen the browser reads Apple's Kannada chart once, then its songs are on a card and found by search, and their link opens", async ({ page, calls, tap }) => {
    const asked = [];
    page.on("request", (q) => { if (q.url().startsWith(`${base}/api/new`)) asked.push(new URL(q.url()).search); });
    await page.goto(`${base}/?song=${kannada[0]}`);
    const seen = await dealt(page);
    await page.waitForLoadState("networkidle");
    await tap(page.getByRole("button", { name: "Five more" }));
    await dealt(page, seen);
    const card = cards(page).filter({ hasText: "Hosa Haadu Namma" });
    assert.match(await card.locator(".reason").innerText(), /^Lately on Apple's chart of Kannada songs/);
    await card.locator(".explicit").waitFor(); // the chart does not say it, the call for the covers does
    assert.deepEqual(asked, [""], "our server has no chart of a language");
    assert.deepEqual(chartsRead(calls), [KANNADA]);
    await search(page).pressSequentially("hosa haadu namma");
    await tap(results(page).filter({ hasText: "Hosa Haadu Namma" }));
    await shows(page, "Hosa Haadu Namma");
    await page.waitForLoadState("networkidle");
    assert.deepEqual(chartsRead(calls), [KANNADA], "once is enough");
    assert.equal(await here(page), `/?song=${HAADU.id}&chart=kn`);
    await page.reload(); // as whoever gets the link
    await shows(page, "Hosa Haadu Namma");
    assert.equal((await dealt(page)).length, 5);
    // The song has left the chart, or the chart does not come: the link opens all the same.
    for (const answer of [{ json: feed([]) }, { status: 403, body: "" }]) {
      await page.route(CHART, (route) => route.fulfill({ headers: { "access-control-allow-origin": "*" }, ...answer }));
      await page.reload();
      await shows(page, "Hosa Haadu Namma");
      assert.equal((await dealt(page)).length, 5);
      await page.unroute(CHART);
    }
  });

  await test("17e", "a kept song from the Kannada chart is a link after a new start, and nobody hears about it before a tap", async ({ page, calls, tap }) => {
    const asked = [];
    page.on("request", (q) => { if (q.url().startsWith(`${base}/api/new`)) asked.push(new URL(q.url()).search); });
    await page.goto(`${base}/about`);
    const song = { id: HAADU.id, title: "Hosa Haadu Namma", singer: "Somebody", at: 5, chart: "kn" };
    await page.evaluate((song) => localStorage.setItem("song-next-door", JSON.stringify({ agreed: 0, keep: true, small: false, may: "yes", likes: [song], lately: [], lists: [{ id: 7, name: "Mine", made: 5, songs: [song] }] })), song);
    for (const what of ["list-7", "likes"]) {
      await page.goto(`${base}/?my=${what}`);
      const line = page.locator(".lines a.line").filter({ hasText: "Hosa Haadu Namma" });
      await line.waitFor();
      await page.waitForLoadState("networkidle");
      assert.equal(await line.getAttribute("href"), `/?song=${song.id}&chart=kn`);
      assert.doesNotMatch(await line.innerText(), /not on this site|not in our list/i);
      assert.deepEqual([chartsRead(calls), lookups(calls).flat().filter((id) => id === song.id)], [[], []]);
    }
    await tap(page.locator(".lines a.line").filter({ hasText: "Hosa Haadu Namma" }));
    await shows(page, "Hosa Haadu Namma");
    assert.deepEqual(chartsRead(calls), [KANNADA]);
    assert(asked.every((search) => search === ""), `asked our server for ${asked}`);
  });

  for (const [what, answer] of [["Apple refuses it", { status: 403, body: "" }], ["it makes no sense", { body: "<html>" }], ["it has a new form", { json: { feed: { entry: { id: 5 } } } }], ["it is empty", { json: feed([]) }], ["it never answers", null]]) {
    await test("17f", `the chart of a language, and ${what}: five cards, covers and "Five more" as ever, and nothing looks broken`, async ({ page, calls, tap }) => {
      await page.route(CHART, (route) => { calls.push({ url: route.request().url(), known: true }); if (answer) return route.fulfill({ headers: { "access-control-allow-origin": "*" }, ...answer }); });
      await page.goto(`${base}/?song=${kannada[0]}`);
      const seen = await dealt(page);
      await page.locator(".card .cover img").first().waitFor();
      await tap(page.getByRole("button", { name: "Five more" }));
      assert.equal((await dealt(page, seen)).length, 5);
      await page.locator(".card .cover img").first().waitFor();
      assert.deepEqual(chartsRead(calls), [KANNADA], "asked again");
      assert.equal(await page.locator("[role=alert]").count(), 0);
    }, { sizes: [SIZES[0]] });
  }

  await test("17c", "whoever types before the songs of the chart have come still gets them, and nothing that is already listed moves", async ({ page, tap }) => {
    let come;
    const wait = new Promise((done) => { come = done; });
    await page.route("**/api/new", async (route) => { await wait; await route.continue(); });
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("dakiya chand");
    await page.waitForFunction(() => document.querySelector(".found button, .found p"));
    const before = await results(page).allInnerTexts();
    assert(before.every((text) => !text.includes("Dakiya Chaand Ka")));
    come();
    const found = results(page).filter({ hasText: "Dakiya Chaand Ka" });
    await found.waitFor();
    assert.deepEqual((await results(page).allInnerTexts()).slice(0, before.length), before);
    await tap(found);
    await shows(page, "Dakiya Chaand Ka");
  });

  await test("16b", "on an address without https, where browsers leave out some functions, the page works and votes are kept", async ({ page, tap }) => {
    const sent = [];
    page.on("request", (q) => { if (q.url() === `${base}/api/event`) sent.push(JSON.parse(q.postData()).sid); });
    await page.addInitScript(() => { delete Crypto.prototype.randomUUID; delete Navigator.prototype.clipboard; delete Navigator.prototype.share; });
    await page.goto(`${base}/?song=${TUM_HI_HO}`, { timeout: 10_000 });
    await page.locator(".card h3").first().waitFor({ timeout: 10_000 });
    await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
    await tap(board(page).getByRole("button", { name: "Share" }));
    await page.getByText("Copy this link:").waitFor();
    await page.waitForLoadState("networkidle");
    assert.equal(sql(`SELECT count(*) AS n FROM events WHERE sid = '${sent[0]}'`)[0].n, 1);
  });

  await test("17b", "with our own server down everything else works, and nothing looks broken", async ({ page, tap }) => {
    await page.route("**/api/**", (route) => route.abort());
    await page.goto(base);
    await ready(page);
    await search(page).pressSequentially("tumhi ho");
    await tap(results(page).filter({ hasText: "Tum Hi Ho" }).first());
    const seen = await dealt(page);
    await covered(page);
    await tap(cards(page).nth(0).getByRole("button", { name: "Like" }));
    await tap(cards(page).nth(1).getByRole("button", { name: "Skip" }));
    await tap(hear(cards(page).nth(2)));
    await stop(cards(page).nth(2)).waitFor();
    await tap(page.getByRole("button", { name: "Five more" }));
    assert.equal((await dealt(page, seen)).length, 5);
    // The question that comes with the first like is read aloud as an alert too. Nothing else may be one.
    assert.deepEqual((await page.getByRole("alert").allInnerTexts()).filter((text) => !text.startsWith("Keep this on your ")), []);
  });
}

/** A small phone with the bars of its browser: this much of a page is in sight */
const SMALL_PHONE = [{ width: 360, height: 650 }];
/** Short and long titles, one singer and five, a film with many songs and none */
const MANY = ["Tum Hi Ho", "Kesariya", "Deewani Mastani", "Husn", "Kashmir Main Tu Kanyakumari", "Vaathi Coming", "Teri Baaton Mein Aisa Uljha Jiya Title Song", "Softly", "Naatu Naatu", "Lag Ja Gale Se Phir"];

async function lookTests() {
  await test(21, "on a small phone the next song's clip button is in sight, and the page is not long", async ({ page, base }) => {
    // One of the five cards is drawn at random from 50 songs. This draw gives a Hindi song a tall one, so the longest page is measured every time, not by chance.
    await page.addInitScript(() => { Math.random = () => 0.14; });
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      const { clip, length } = await page.evaluate(() => ({ clip: document.querySelector(".card .clip").getBoundingClientRect().bottom, length: document.documentElement.scrollHeight - document.querySelector(".nav").offsetHeight })); // the menu lies over the end of the page, and has its room there
      assert(clip <= (name === "Kesariya" ? 590 : 650), `${name}: the clip button of the next song ends at ${clip} pixels`); // the menu takes the last 60 of the window
      assert(length < 1900, `${name}: the page is ${length} pixels long`);
    }
  }, { sizes: SMALL_PHONE, sites: BOTH });

  await test("21b", "on tablets and laptops the song on screen stays low too, and no text leaves its house", async ({ page, size, base }) => {
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      const { wall, length, out } = await page.evaluate(() => {
        const out = [...document.querySelectorAll(".sign, .clip, .badge, .courtesy, .choices > *")].filter((e) => {
          const [text, house] = [document.createRange(), e.closest(".wall").getBoundingClientRect()];
          text.selectNodeContents(e);
          const { left, right } = text.getBoundingClientRect();
          return left < right && (left < house.left - 1 || right > house.right + 1);
        });
        return { wall: document.querySelector(".board").offsetHeight, length: document.documentElement.scrollHeight, out: out.map((e) => e.textContent || e.className) };
      });
      assert(wall <= 420, `${name}: the wall of the song on screen is ${wall} pixels high`);
      assert(length < 1900, `${name}: the page is ${length} pixels long`);
      assert.deepEqual(out, [], `${name} at ${size.width}`);
    }
  }, { sizes: [768, 1024, 1152, 1440].map((width) => ({ width, height: 800 })), sites: BOTH });

  await test(22, "songs from one film share a colour, songs from two films never do, and a house keeps its colour when it is entered", async ({ page }) => {
    const colour = (e) => /c\d/.exec(e.className)[0];
    for (const name of MANY) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      for (let i = 0, seen = []; i < 3; i++) {
        seen = [...seen, ...(await dealt(page, seen))];
        const walls = await page.locator(".board, .card").evaluateAll((all, at) => all.map((e) => ({ film: e.matches(".card") ? Number(e.querySelector("h3").id.replace("song-", "")) : at, colour: /c\d/.exec(e.className)[0] })), file.songs.findIndex(([n]) => n === id));
        for (const wall of walls) wall.film = file.songs[wall.film][2] === -1 ? `song ${wall.film}` : file.songs[wall.film][2];
        for (const a of walls) for (const b of walls) assert.equal(a.colour === b.colour, a.film === b.film, `${name}: ${JSON.stringify(walls)}`);
        if (i < 2) await page.getByRole("button", { name: "Five more" }).click();
      }
      const before = await cards(page).nth(2).evaluate(colour);
      await door(cards(page).nth(2)).click();
      await page.waitForFunction((t) => document.querySelector("h1")?.textContent !== t, name);
      assert.equal(await board(page).evaluate(colour), before);
    }
  }, { sizes: SMALL_PHONE });

  await test(23, "nothing lies over a button or a link: each can be tapped up to its edges", async ({ page, base }) => {
    const covering = () => page.evaluate(() => {
      const bad = [];
      for (const e of document.querySelectorAll("main :is(a, button), .foot a, .top :is(a, input)")) {
        if (!e.checkVisibility() || (e.closest("main") && e.closest(".card .sign"))) continue; // the front of a house is tested below
        e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
        for (const { left, right, top, bottom } of e.getClientRects()) {
          // Up to its round corners: so far inside of them
          const round = Math.min(parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0, (right - left) / 2, (bottom - top) / 2);
          const by = Math.max(2, 1.5 + round * 0.3);
          for (const [x, y] of [[left + by, top + by], [right - by, top + by], [left + by, bottom - by], [right - by, bottom - by], [(left + right) / 2, (top + bottom) / 2]]) {
            const hit = document.elementFromPoint(x, y);
            if (!e.contains(hit)) bad.push(`${e.textContent.trim().slice(0, 30) || e.className}: ${hit?.tagName} ${hit?.className} ${hit?.textContent.trim().slice(0, 30)}`);
          }
        }
      }
      for (const front of document.querySelectorAll(".card .front")) {
        front.scrollIntoView({ block: "center" });
        const { left, right, top, bottom } = front.getBoundingClientRect();
        const link = front.querySelector("h3 a");
        for (let y = top + 2; y < bottom - 1; y += 8) for (let x = left + 2; x < right - 1; x += 8) {
          const hit = document.elementFromPoint(x, y);
          if (!link.contains(hit) && !hit?.closest(".reason button")) bad.push(`front of ${link.textContent}: ${hit?.tagName} ${hit?.className}`);
        }
      }
      return [...new Set(bad)];
    });
    for (const name of MANY.slice(0, 5)) {
      const [id] = file.songs.find(([, title]) => title === name);
      await page.goto(base + songPages.get(id));
      await dealt(page);
      await covered(page);
      assert.deepEqual(await covering(), [], name);
    }
    for (const address of ["/", "/?language=Hindi", "/about", "/privacy", "/terms"]) {
      await page.goto(base + address);
      if (address.length < 3 || address.includes("?")) await page.locator('[data-songs="open"]').waitFor();
      assert.deepEqual(await covering(), [], address);
    }
  }, { sites: BOTH });

  await test(24, "nothing moves by itself, and nothing turns for people who ask for less movement", async ({ page, tap }) => {
    const moving = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    await page.route(/\/itunes-assets\//, () => {}); // this clip never comes, so its button goes on waiting
    await page.goto(`${base}/?song=${TUM_HI_HO}`);
    await covered(page);
    assert.equal(await moving(), 0);
    await tap(hear(board(page)));
    await page.locator(".clip.waiting").waitFor();
    assert.equal(await moving(), 1);
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await moving(), 0);
  });

  await test(25, "every song has a page of its own, and says there what a chat shows of its link", async ({ page }) => {
    assert.equal(songPages.size, file.songs.length + file.moved.length);
    // A song that had a wrong number stands at its old address too
    for (const [old, now] of file.moved) assert.equal(readFileSync(path.join(PLAIN.folder, `${songPages.get(old)}.html`), "utf8"), readFileSync(path.join(PLAIN.folder, `${songPages.get(now)}.html`), "utf8"));
    const meta = (html, name) => new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(html)?.[1];
    const reply = await page.request.get(base + songPages.get(TUM_HI_HO));
    const html = await reply.text();
    assert.equal(reply.status(), 200);
    assert.match(reply.headers()["content-type"], /^text\/html/);
    assert.equal(meta(html, "og:title"), "Tum Hi Ho by Arijit Singh");
    assert.match(meta(html, "og:description"), /^Songs next door: Sunn Raha Hai, .+, .+$/);
    // All others, from the files
    const plain = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, "&");
    const wrong = file.songs.filter(([id, title, , singers]) => {
      const head = readFileSync(path.join(PLAIN.folder, `${songPages.get(id)}.html`), "utf8").slice(0, 3000);
      const name = [title, file.singers[singers[0]]].filter(Boolean).join(" by ");
      return plain(meta(head, "og:title") ?? "") !== name || !plain(head).includes(`<title>${title} | Song Next Door</title>`) || meta(head, "robots") !== "noindex";
    });
    assert.deepEqual(wrong.map(([, title]) => title), []);
  }, { sizes: SMALL_PHONE });
}

/** No serious accessibility fault, and nothing wider than the window. */
async function fine({ page, size }, what) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  assert.deepEqual(bad.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`), [], what);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  assert(wide <= 0, `${what} is ${wide} pixels too wide at ${size.width}`);
}

async function wholeSiteTests() {
  await test(18, "no serious accessibility fault on any page, in light and in dark", async (v) => {
    const { page, tap } = v;
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await page.goto(base);
      await ready(page);
      await fine(v, `start, ${colorScheme}`);
      await search(page).fill("tum");
      await results(page).first().waitFor();
      await fine(v, `search, ${colorScheme}`);
      await page.keyboard.press("Escape");
      await tap(page.getByRole("link", { name: "Marathi" }));
      await shows(page, "Marathi songs");
      await fine(v, `list, ${colorScheme}`);
      await page.goto(`${base}/?song=${TUM_HI_HO}`);
      await dealt(page);
      await covered(page);
      await tap(cards(page).nth(1).getByRole("button", { name: "Like" }));
      await tap(cards(page).nth(2).getByRole("button", { name: "Skip" }));
      await fine(v, `song, ${colorScheme}`);
      await tap(otherApps(cards(page).nth(0)));
      await fine(v, `panel, ${colorScheme}`);
      for (const [address, heading] of PAGES) {
        await page.goto(base + address);
        assert.equal(await title(page).innerText(), heading);
        await fine(v, `${heading}, ${colorScheme}`);
      }
    }
  });

  await test("18c", "the same with full songs: the notice, the dock and what opens beside it", async (v) => {
    const { page, tap, base } = v;
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await openSong({ page, base });
      await covered(page);
      await fine(v, `song, ${colorScheme}`);
      await tap(more(cards(page).nth(0)));
      await fine(v, `panel, ${colorScheme}`);
      await page.keyboard.press("Escape");
      await tap(full(board(page)));
      if (colorScheme === "light") {
        await page.getByRole("heading", { name: "Full songs play in YouTube's player" }).waitFor();
        await fine(v, "notice, light");
        await page.emulateMedia({ colorScheme: "dark" });
        await fine(v, "notice, dark");
        await page.emulateMedia({ colorScheme });
        await agree(page, tap);
      }
      await page.waitForFunction(() => window.played?.length);
      await lineUp(page, tap, 1);
      await fine(v, `dock, ${colorScheme}`);
      await tap(more(dock(page)));
      await fine(v, `panel above the dock, ${colorScheme}`);
      await tap(dock(page).getByRole("button", { name: "Up next" }));
      await upNext(page).locator("li").first().waitFor();
      await fine(v, `Up next, ${colorScheme}`);
      for (const [address] of PAGES.slice(0, 3)) {
        await page.goto(base + address);
        await fine(v, `${address}, ${colorScheme}`);
        assert.equal(await page.locator(".foot p").innerText(), "Free. No login, no adverts of our own."); // YouTube's player may show some
      }
    }
  }, { sites: [FULL] });

  await test("18b", "About, Privacy and Terms open from the start page, and lead back", async ({ page, tap, base }) => {
    for (const [address, heading] of PAGES.slice(0, 3)) {
      await page.goto(base);
      await ready(page);
      await tap(page.locator(".foot").getByRole("link", { name: heading }));
      await page.waitForURL(base + address);
      assert.equal(await title(page).innerText(), heading);
      assert.equal(await page.title(), `${heading} | Song Next Door`);
      assert.doesNotMatch(await page.content(), /%[A-Z]+%|<!--/);
      await tap(page.getByRole("link", { name: "Pick a song" }));
      await ready(page);
    }
  }, { sites: BOTH });

  for (const [number, what, address] of [[19, "the first view", "/"], ["19b", "the page of a song", songPages.get(TUM_HI_HO)]]) {
    await test(number, `${what}, without the list of all songs, is less than 200 KB`, async ({ page, context, base }) => {
      const cdp = await context.newCDPSession(page);
      const files = new Map();
      await cdp.send("Network.enable");
      cdp.on("Network.responseReceived", ({ requestId, response }) => files.set(requestId, { address: response.url, size: 0 }));
      cdp.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => { const f = files.get(requestId); if (f) f.size = encodedDataLength; });
      await page.goto(base + address);
      await page.locator('[data-songs="open"]').waitFor();
      await page.waitForLoadState("networkidle");
      const own = [...files.values()].filter(({ address }) => address.startsWith(base) && !address.includes("/data/"));
      const total = own.reduce((sum, { size }) => sum + size, 0);
      assert(own.length >= 4 && total > 10_000 && total < 200_000, `${own.length} files, ${total} bytes`);
      console.log(`    ${own.length} files, ${Math.round(total / 1000)} KB; the songs are ${Math.round([...files.values()].filter(({ address }) => address.includes("/data/")).reduce((sum, { size }) => sum + size, 0) / 1000)} KB more`);
    }, { sites: BOTH });
  }

  await test(20, "with the processor slowed 4 times, every typed letter shows its songs within 50 ms", async ({ page, context }) => {
    await page.goto(base);
    await ready(page);
    await page.waitForLoadState("networkidle");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const times = await page.evaluate(async (texts) => {
      const box = document.querySelector("#q");
      const times = [];
      box.focus();
      for (const text of texts) {
        for (let n = 1; n <= text.length; n++) {
          const typed = text.slice(0, n);
          await new Promise((done) => setTimeout(done, 20));
          const start = performance.now();
          box.value = typed;
          box.dispatchEvent(new InputEvent("input", { bubbles: true }));
          // The page draws in a microtask. Asking for a size makes the browser lay the list out.
          await Promise.resolve();
          await Promise.resolve();
          document.querySelector(".found")?.getBoundingClientRect();
          const ms = performance.now() - start;
          const list = () => document.querySelector(".found")?.textContent ?? "";
          const there = list();
          await new Promise((done) => setTimeout(done, 30));
          times.push({ typed, ms, late: list() !== there, shown: document.querySelectorAll(".found button").length });
        }
      }
      return times;
    }, ["tum hi ho", "kesariya", "arijit singh", "aashiqui 2", "तुम ही हो", "vaathi coming"]);
    assert.deepEqual(times.filter(({ late }) => late), [], "the list still changed after it was measured");
    const slow = times.filter(({ ms }) => ms > 50);
    assert.deepEqual(slow, []);
    assert(times.filter(({ shown }) => shown > 0).length > times.length / 2, "most letters should show songs");
    const sorted = times.map(({ ms }) => ms).sort((a, b) => a - b);
    console.log(`    ${times.length} letters: ${sorted[Math.floor(sorted.length / 2)].toFixed(1)} ms in the middle, ${sorted.at(-1).toFixed(1)} ms at most`);
  }, { sizes: [SIZES[0]] });
}

/**
 * Browser tests that stand in files of their own: more/<name>.cjs exports async (kit) => { await kit.test(35, "what must be true", async ({ page, tap, base }) => { … }); }
 * Each part of the site has its own file, so that they can be written side by side.
 */
const MORE = ["wmine", "wyour", "whistory", "wlists", "wshare", "wdecades", "wplay", "wmixes", "wradio", "wsuggest", "wnumbers", "wsleep", "wsearch", "wkeys", "wappjson", "wrelated", "wtaste", "wresume", "wimport", "photo", "wspeed", "wrepair", "wwrong", "wglue", "wlarge", "wpages", "wusual", "moved", "world", "wlook", "wdock", "wmix", "wfind", "walong", "wvisitors", "wwhy", "wask", "wvoice", "wmcp", "wlearn"];
/** What the tests above use, for those files */
const kit = {
  test, visitor, sound, fine, open, end, build, otherBuild, asBuilt, sleep,
  SIZES, SMALL_PHONE, PLAIN, FULL, BOTH, PAGES, TUM_HI_HO, KESARIYA, NOBODY, APPLE, LASTING, REASON, CHART_SONG,
  search, results, title, seen, says, ready, houses, cards, dealt, places, unmoved, here, door, shows, songAt, songsHere,
  lookups, clips, hear, stop, board, covered, full, otherApps, panel, links, searches,
  sql, more, dock, upNext, cardOf, playable, openSong, agree, plays, inSight, coming, lineUp, hasVideo, videoOf, videoList,
  /** songs.json, and the address of each song's page by Apple's number */
  get file() { return file; },
  get songPages() { return songPages; },
};

/** First of all: without a browser everything else would be for nothing. */
async function begin() {
  const { CHROMIUM_PATH } = process.env;
  try {
    // A pretend microphone that beeps, for more/wvoice.cjs. A page still has to ask for it
    browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream"], ...(CHROMIUM_PATH ? { executablePath: CHROMIUM_PATH } : {}) });
  } catch (e) {
    if (!/executable doesn't exist/i.test(e.message)) throw e;
    throw new Error(CHROMIUM_PATH ? `there is no Chromium at CHROMIUM_PATH: ${CHROMIUM_PATH}`
      : "these tests need the browser Chromium, and this computer does not have the right one yet. Type this once, then start again what you started:\n\n    npx playwright install chromium\n");
  }
}

async function main() {
  await begin();
  await open(PLAIN);
  const { version } = JSON.parse(readFileSync(path.join(PLAIN.folder, "data/version.json"), "utf8"));
  file = JSON.parse(readFileSync(path.join(PLAIN.folder, "data", String(version), "songs.json"), "utf8"));
  songPages = new Map(readdirSync(path.join(PLAIN.folder, "song")).map((name) => [Number(/-(\d+)\.html$/.exec(name)[1]), `/song/${name.replace(".html", "")}`]));

  assert.equal((await fetch(`${base}/nothing-here`)).status, 404);
  assert.equal((await fetch(`${base}/api/nothing`)).status, 404);
  const policy = (await fetch(base)).headers.get("content-security-policy") ?? "";
  assert.match(policy, /^default-src 'self'; connect-src 'self' https:\/\/itunes\.apple\.com; script-src 'self' https:\/\/www\.youtube\.com; frame-src https:\/\/www\.youtube-nocookie\.com;/);
  step("the page, both 404 answers and the security headers are served");

  for (const size of SIZES) {
    const { context, page, errors, calls } = await visitor(PLAIN, size, "ok");
    await page.goto(base);
    await page.locator("h1").waitFor();
    await sound({ page, errors, calls }, size);
    const { violations } = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), []);
    await sound({ page, errors, calls }, size);
    await context.close();
    step(`first view at ${size.width} pixels: fits, no serious accessibility fault, no errors`);
  }
  await pageTests();
  await lookTests();
  await fullSongTests();
  await wholeSiteTests();
  for (const name of MORE) await require(`./more/${name}.cjs`)(kit);
  if (extra) await require(path.resolve(extra))(kit);
  await serverTests(); // last: the chart song that it adds would turn up in the other tests
}

main()
  .catch((e) => { console.error("FAILED ", e.message); process.exitCode = 1; })
  .finally(async () => {
    setTimeout(() => process.exit(), 20_000).unref(); // never hang: whatever still runs then is left alone
    await browser?.close().catch(() => {});
    for (const { server } of [PLAIN, FULL]) end(server);
    // Windows holds the files for a moment after their program has ended. A folder that stays among the temporary files is no fault.
    try { rmSync(store, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* it stays */ }
  });
