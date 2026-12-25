// Browser tests 52 and 52 with a letter behind it: songs from another app, and an own list for another app. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { existsSync, readFileSync } = require("node:fs");
const path = require("node:path");

const KEY = "song-next-door";

module.exports = async (kit) => {
  const { test, fine, says, shows, songAt, here, SIZES, TUM_HI_HO, KESARIYA } = kit;
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const field = (page) => page.getByLabel("Your list, one song in each line");
  const names = (page, part) => page.locator(`${part} .name`).allTextContents();
  /** Everything that the page asks for from now on */
  const watch = (page) => { const asked = []; page.on("request", (r) => asked.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`)); return asked; };
  /** What of it is more than a file of the page itself: the song data, the scripts and styles of its later parts, and its icon, for which the browser may ask again at any time. Such a file is there, and nothing hangs on its address. */
  const sent = (asked, base) => {
    const { folder } = kit.BOTH.find((site) => site.base === base);
    return asked.filter((line) => {
      const [, method, address, body] = /^(\S+) (\S+) ([^]*)$/.exec(line);
      const { origin, pathname } = new URL(address);
      const own = address === base + pathname && origin === base && (pathname === "/icon.svg" || pathname === "/art.svg" || pathname.startsWith("/data/") || pathname.startsWith("/assets/")) && existsSync(path.join(folder, pathname));
      return !own || method !== "GET" || body !== "";
    });
  };
  const open = async (page, base) => {
    // The page asks for the chart just before its heading is there, but we may hear of that a little later. A test that listens from then on must not take it for something new.
    const asks = page.waitForRequest(`${base}/api/new`);
    await page.goto(`${base}/?my=bring`);
    await shows(page, "Bring your songs");
    await asks;
  };
  const paste = async (page, tap, text) => {
    await field(page).fill(text);
    await tap(button(page, "Find my songs"));
  };

  await test(52, "a pasted list becomes a list of one's own: found songs, one to choose, and those that we do not have", async ({ page, base, size, tap }) => {
    const sure = [7, 40, 12, 20, 77, 900, 41].map(songAt);
    const lines = [
      ...sure.slice(0, 3).map(({ name, singer }, i) => `${i + 1}. ${name} - ${singer} 4:0${i}`),
      "Tum Hi Ho (Remix) - Arijit Singh",
      ...sure.slice(3).map(({ name, singer }) => `${singer} – ${name}`),
      "Xqzt Wvvk - Nobody <b>At All</b>", "Zzyzx Qwrt - Somebody",
    ];
    await open(page, base);
    await fine({ page, size }, "the page to bring songs");
    const asked = watch(page);
    await tap(button(page, "Find my songs"));
    await says(page, "There is no list yet. Paste one, or open a file.");
    await paste(page, tap, lines.join("\n"));
    const heading = page.getByRole("heading", { name: "We have 7 of your 10 songs" });
    await heading.waitFor();
    assert.equal(await heading.evaluate((h) => h === document.activeElement), true, "the reading position is lost");
    await says(page, "For 1 more we need your help below.");
    assert.deepEqual(await names(page, ".lines"), sure.map(({ name }) => name));
    assert.deepEqual(await page.locator(".missing li").allInnerTexts(), ["Xqzt Wvvk · Nobody <b>At All</b>", "Zzyzx Qwrt · Somebody"]);
    assert.equal(await page.locator(".missing b").count(), 0);
    // The one that is not sure: up to three to choose from, nothing chosen for the visitor.
    const choices = page.getByRole("group", { name: "Tum Hi Ho (Remix) · Arijit Singh" }).getByRole("checkbox");
    assert(await choices.count() <= 3 && await choices.count() > 0);
    assert.equal(await page.locator('.which [aria-checked="true"]').count(), 0);
    await button(page, "Make a list of 7 songs").waitFor();
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine({ page, size }, `what we have found, ${colorScheme}`);
    }
    await tap(choices.filter({ hasText: "Aashiqui 2" }).first());
    await button(page, "Make a list of 8 songs").waitFor();
    const all = [...sure.slice(0, 3), { name: "Tum Hi Ho" }, ...sure.slice(3)].map(({ name }) => name);
    assert.deepEqual(await names(page, ".lines"), all, "the chosen song stands where it stood in the list");
    await page.getByLabel("Name of the list").fill("From my old phone");
    await tap(button(page, "Make a list of 8 songs"));
    await shows(page, "From my old phone");
    assert.match(await here(page), /^\/\?my=list-\d+$/);
    assert.deepEqual(await names(page, ".lines"), all);
    assert.equal(await page.evaluate(() => localStorage.length), 0, "something was stored before a yes");
    // Nothing of it went anywhere.
    assert.deepEqual(sent(asked, base), [], "something was sent");
    const secret = ["Xqzt", "Zzyzx", "phone", ...sure.map(({ name }) => encodeURIComponent(name))];
    assert.deepEqual(asked.filter((line) => secret.some((word) => line.includes(word))), []);
  }, { sites: kit.BOTH });

  await test("52b", "files: a table, one with page code in it, one that is no text, one that is too large, and 1,000 lines", async ({ page, base, size, tap }) => {
    const choose = async (name, content) => {
      const chooser = page.waitForEvent("filechooser");
      await tap(button(page, "Open a file"));
      await (await chooser).setFiles({ name, mimeType: "text/csv", buffer: Buffer.from(content) });
    };
    await open(page, base);
    const asked = watch(page);
    await choose("Songs for Goa.csv", `Track Name,Artist Name(s),Album Name\nTum Hi Ho,"Mithoon, Arijit Singh",Aashiqui 2\n<script>document.title = "taken"</script>,<img src=x onerror="document.title = 1">,\nKesariya,"Pritam, Arijit Singh",Brahmastra`);
    await page.getByRole("heading", { name: "We have 2 of your 3 songs" }).waitFor();
    assert.deepEqual(await names(page, ".lines"), ["Tum Hi Ho", "Kesariya"]);
    assert.deepEqual(await page.locator(".missing li").allInnerTexts(), ['<script>document.title = "taken"</script> · <img src=x onerror="document.title = 1">']);
    assert.equal(await page.locator("main :is(script, img)").count(), 0);
    assert.equal(await page.title(), "Bring your songs | Song Next Door");
    assert.equal(await page.getByLabel("Name of the list").inputValue(), "Songs for Goa");
    await tap(button(page, "Bring another list"));
    await choose("film.mp4", Buffer.alloc(1_000_001, 65));
    await says(page, "This file is larger than 1 MB. Open one with a single list.");
    await choose("table.xlsx", Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0, 0]));
    await says(page, "There is no text in this file that we can read. Save the list as text first, or as a .csv file.");
    await choose("empty.txt", "\n - \n");
    await says(page, "We could not find a song in this. Write one song in each line, first its title, then its singer.");

    // 1,000 lines: more than one list holds, so there are two.
    const many = Array.from({ length: 1000 }, (_, i) => songAt(3 * i));
    await paste(page, tap, many.map(({ name, singer }) => `${name}\t${singer}`).join("\n"));
    await page.getByRole("heading", { name: /^We have (all )?[\d,]+ (of your 1,000 )?songs$/ }).waitFor();
    const count = await page.locator(".lines li").count();
    assert(count > 950, `only ${count} of 1,000 songs were found`);
    await says(page, "One list takes 500 songs, so you get 2 lists.");
    await page.getByLabel("Name of the list").fill("Many");
    await tap(button(page, `Make a list of ${count} songs`));
    await shows(page, "Your songs");
    assert.equal(await here(page), "/?my=songs");
    assert.deepEqual(sent(asked, base), [], "something was sent");
  });

  await test("52d", "a list that is longer than we read says so, and never that we have all of it", async ({ page, base, tap }) => {
    await open(page, base);
    const lines = Array.from({ length: 1001 }, () => "Kesariya - Arijit Singh");
    await paste(page, tap, lines.join("\n"));
    await page.getByRole("heading", { name: "We have the first 1,000 songs", exact: true }).waitFor();
    await says(page, "Your list is longer than we can read at a time. Bring the songs after the first 1,000 as another list.");
    await tap(button(page, "Bring another list"));
    await paste(page, tap, ["Xqzt Wvvk - Nobody", ...lines].join("\n"));
    await page.getByRole("heading", { name: "We have 999 of the first 1,000 songs", exact: true }).waitFor();
    await tap(button(page, "Bring another list"));
    await paste(page, tap, lines.slice(1).join("\n"));
    await page.getByRole("heading", { name: "We have all 1,000 songs", exact: true }).waitFor();
    assert.equal(await page.getByText("Your list is longer").count(), 0);
  }, { sizes: [SIZES[0]] });

  await test("52c", "an own list can be taken along: as lines, and as a table without formulas", async ({ page, base, tap, context }) => {
    const [first, second] = [TUM_HI_HO, KESARIYA];
    const songs = [{ id: first, title: "Tum Hi Ho", singer: "Arijit Singh", at: 1 }, { id: second, title: "Kesariya", singer: "Arijit Singh", at: 1 }, { id: 8_999_999_999, title: '=HYPERLINK("https://example.com")', singer: "@somebody", at: 1 }];
    await page.addInitScript(([key, text]) => localStorage.setItem(key, text), [KEY, JSON.stringify({ may: "yes", lists: [{ id: 7, name: "Road / trip: <1>", made: 1, songs }] })]);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: base });
    await page.goto(`${base}/?my=list-7`);
    await shows(page, "Road / trip: <1>");
    await tap(button(page, "Copy as text"));
    await button(page, "Copied").waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'Tum Hi Ho - Arijit Singh\nKesariya - Arijit Singh\n=HYPERLINK("https://example.com") - @somebody');
    const download = page.waitForEvent("download");
    await tap(button(page, "Save as a table"));
    const file = await download;
    assert.equal(file.suggestedFilename(), "Road trip 1.csv");
    const table = readFileSync(await file.path(), "utf8");
    assert.deepEqual(table.split("\r\n"), ['\ufeff"Title","Artist","Album"', '"Tum Hi Ho","Arijit Singh","Aashiqui 2"', '"Kesariya","Arijit Singh","Brahmastra"', `"'=HYPERLINK(""https://example.com"")","'@somebody",""`, ""]);
    // Without the right to copy: the lines stand there, chosen, to be copied by hand.
    await page.reload();
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error("no")); });
    await tap(button(page, "Copy as text"));
    const box = page.getByLabel("Copy these lines:");
    await box.waitFor();
    assert.equal(await box.evaluate((e) => e === document.activeElement && e.selectionEnd - e.selectionStart === e.value.length), true);
  }, { sizes: [SIZES[0]] });
};
