// Browser tests 129 to 129d: a playlist from a screenshot. The pictures in ../pictures are invented: no app looks like that. kit has everything that the tests in ../run.cjs use: see the list there.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

module.exports = async (kit) => {
  const { test, fine, says, shows, SIZES, FULL } = kit;
  const picture = (name) => ({ name, mimeType: "image/png", buffer: readFileSync(path.join(__dirname, "../pictures", name)) });
  const button = (page, name) => page.getByRole("button", { name, exact: true });
  const names = (page) => page.locator(".lines .name").allTextContents();
  const open = async (page, base, address = "/?my=bring") => {
    const asks = page.waitForRequest(`${base}/api/new`);
    page.on("filechooser", () => {}); // from now on: a listener that comes together with the key press misses every second window of the browser
    await page.goto(base + address);
    await shows(page, "Bring your songs");
    await asks;
  };
  const choose = async (page, tap, files) => {
    const chooser = page.waitForEvent("filechooser");
    await tap(button(page, "From a screenshot"));
    await (await chooser).setFiles(files);
  };
  /** Everything that the page and its workers ask for from now on. The context hears both */
  const watch = (page) => { const asked = []; page.context().on("request", (r) => asked.push({ method: r.method(), url: r.url(), body: r.postData() ?? "" })); return asked; };
  const reader = (asked) => asked.map(({ url }) => new URL(url).pathname).filter((name) => name.startsWith("/reader/")).sort();
  /** A slow machine reads a picture in ten seconds */
  const SLOW = { timeout: 60_000 };
  const LATIN = ["/reader/eng-4.1.0.traineddata.gz", "/reader/tesseract-0.11.0.wasm.gz"];

  await test(129, "a screenshot of a playlist becomes a list: read on the device, nothing of it is sent, and wrong lines can be taken out", async ({ page, base, size, tap, errors }) => {
    const asked = watch(page);
    await open(page, base);
    await says(page, "The picture stays on your device.");
    assert.deepEqual(reader(asked), [], "the reader came before a picture was chosen");
    await fine({ page, size }, "the page to bring songs");
    // Whatever runs in the worker cannot reach anybody, not even us
    const locked = page.waitForEvent("worker").then((worker) => worker.evaluate((address) => fetch(address).then(() => "sent", () => "refused"), `${base}/?stolen=1`));
    asked.length = 0;
    await choose(page, tap, picture("playlist.png"));
    await page.getByRole("heading", { name: "We have 4 of your 6 songs" }).waitFor(SLOW);
    assert.equal(await locked, "refused", "the worker can send something");
    const complaints = errors.splice(0).filter((text) => !text.includes("stolen=1"));
    assert.deepEqual(complaints, []);
    await says(page, "We read 6 songs in your picture. 4 found, 2 not here yet.");
    const all = ["Tum Hi Ho", "Kesariya", "Chaiyya Chaiyya", "Kabira"];
    assert.deepEqual(await names(page), all);
    // Outside text stays text
    assert.deepEqual(await page.locator(".missing li").count(), 2);
    assert.equal(await page.locator(".missing b, .missing img").count(), 0);
    for (const colorScheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme });
      await fine({ page, size }, `what was read, ${colorScheme}`);
    }
    await tap(button(page, "Take out Kesariya"));
    await says(page, "1 song taken out.");
    assert.deepEqual(await names(page), ["Tum Hi Ho", "Chaiyya Chaiyya", "Kabira"]);
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Take out Chaiyya Chaiyya");
    await tap(button(page, "Put back what I took out"));
    assert.deepEqual(await names(page), all);
    await tap(button(page, "Take out Kabira"));
    await page.getByLabel("Name of the list").fill("From a picture");
    await tap(button(page, "Make a list of 3 songs"));
    await shows(page, "From a picture");
    assert.deepEqual(await names(page), all.slice(0, 3));

    // Only files were fetched, from our own address, and no request has a body or a word of the picture
    assert.deepEqual(reader(asked), LATIN);
    for (const { method, url, body } of asked) {
      const { origin, pathname, search } = new URL(url);
      assert(method === "GET" && body === "" && origin === base && search === "" && /^\/(assets|reader|data|icon\.svg|art\.svg)/.test(pathname), `${method} ${url} was asked for`);
    }
    assert.equal(await page.evaluate(() => localStorage.length), 0);
  });

  await test("129b", "Hindi letters, two pictures at a time with a song in both, and pasted pictures, however early they come", async ({ page, base, tap }) => {
    const asked = watch(page);
    await open(page, base);
    await choose(page, tap, [picture("playlist.png"), picture("hindi.png")]);
    await page.getByRole("heading", { name: /^We have \d+ of your 9 songs$/ }).waitFor(SLOW);
    await says(page, "We read 9 songs in your pictures. 7 found, 2 not here yet. Some stand there more than once. Your new list has each song once.");
    const found = await names(page);
    assert.equal(found.filter((name) => name === "Tum Hi Ho").length, 1);
    assert(found.includes("Channa Mereya"), `${found}`);
    assert.deepEqual(reader(asked), ["/reader/eng-4.1.0.traineddata.gz", "/reader/hin-4.1.0.traineddata.gz", "/reader/tesseract-0.11.0.wasm.gz"]);

    // A picture may come in the same moment as the field for it
    await page.evaluate((base64) => {
      const seen = new MutationObserver(() => {
        const field = document.querySelector("#paste");
        if (!field) return;
        seen.disconnect();
        const data = new DataTransfer();
        data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "image.png", { type: "image/png" }));
        field.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      });
      seen.observe(document.body, { childList: true, subtree: true });
    }, picture("playlist.png").buffer.toString("base64"));
    await tap(button(page, "Bring another list"));
    await page.getByRole("heading", { name: "We have 4 of your 6 songs" }).waitFor(SLOW);

    await tap(button(page, "Bring another list"));
    const paste = (text) => page.evaluate(([base64, text]) => {
      const data = new DataTransfer();
      data.items.add(new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], "image.png", { type: "image/png" }));
      if (text) data.setData("text/plain", text);
      document.querySelector("#paste").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    }, [picture("playlist.png").buffer.toString("base64"), text]);
    await paste("Kesariya"); // cells of a spreadsheet come as text and as a picture of them: the text counts
    assert.equal(await page.locator(".reading").count(), 0);
    await paste("");
    await page.getByRole("heading", { name: "We have 4 of your 6 songs" }).waitFor(SLOW);
  }, { sizes: [SIZES[0]] });

  await test("129c", "no picture, a broken one, too many, a reader that does not load, and Stop", async ({ page, base, tap }) => {
    await open(page, base);
    await choose(page, tap, { name: "a.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") });
    await says(page, "Choose pictures only, each of at most 25 MB.");
    const broken = { name: "broken.png", mimeType: "image/png", buffer: Buffer.from("no picture") };
    await page.route("**/reader/eng*", (route) => route.abort());
    await choose(page, tap, broken);
    await says(page, "The reader for pictures did not load. Check your connection and try again.");
    await page.unroute("**/reader/eng*");
    await choose(page, tap, broken);
    await page.getByText("This browser cannot open your picture. Try a screenshot saved as PNG or JPEG.").waitFor(SLOW);
    // Held back, so that "Stop" is there to be tapped
    let go = () => {};
    const held = new Promise((done) => { go = done; });
    await page.route("**/reader/eng*", async (route) => { await held; await route.continue().catch(() => {}); });
    await choose(page, tap, picture("playlist.png"));
    await says(page, "Getting the reader for pictures…");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Stop");
    await tap(button(page, "Stop"));
    await page.waitForFunction(() => document.activeElement?.id === "from-picture");
    go();
    await page.unroute("**/reader/eng*", { behavior: "ignoreErrors" });
    await page.waitForTimeout(500);
    assert.equal(await page.locator(".which, .lines, .reading").count(), 0, "it went on after Stop");
    await choose(page, tap, [broken, picture("playlist.png"), ...Array(4).fill(broken)]);
    await page.getByText("We read the first 5 pictures. Bring the others after these. 4 of the pictures could not be opened.").waitFor(SLOW);
    await page.getByRole("heading", { name: "We have 4 of your 6 songs" }).waitFor();
  }, { sizes: [SIZES[0]] });

  await test("129d", "small phones, letters twice as large, the keyboard alone, and the site with full songs", async ({ page, base, size }) => {
    if (size.width === 320) {
      const session = await page.context().newCDPSession(page);
      await session.send("Page.setFontSizes", { fontSizes: { standard: 32 } });
    }
    await open(page, base);
    await fine({ page, size }, "the page to bring songs, large");
    await page.locator("#from-picture").focus();
    const chooser = page.waitForEvent("filechooser");
    await page.keyboard.press("Enter");
    await (await chooser).setFiles(picture("playlist.png"));
    await page.getByRole("heading", { name: "We have 4 of your 6 songs" }).waitFor(SLOW);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "came");
    await fine({ page, size }, "what was read, large");
    await page.locator(".lines li").first().getByRole("button").focus();
    for (const left of [3, 2, 1, 0]) {
      await page.keyboard.press("Enter");
      await page.waitForFunction((n) => document.querySelectorAll(".lines li").length === n && document.activeElement?.id.startsWith(n ? "out-" : "all-back"), left);
    }
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelectorAll(".lines li").length === 4);
  }, { sites: [FULL], sizes: [{ width: 320, height: 640 }, SIZES[1]] });
};
