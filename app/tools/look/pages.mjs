// Pictures of the app's pages, on sheets. look.mjs calls it.
//   "/library"                                   the page as it opens, light and dark. A long page goes on in the pictures beside it, four screens at most
//   "/library>New playlist>Name=Rainy days"      after a tap on "New playlist", and with "Rainy days" typed into the field "Name"
//   "/song/1073359419>scroll 600"                further down. Also: "back", "wait 2000"
// In the environment: WIDTH=412, TEXT=2 (the phone's text size), CLIPS=off, LIBRARY=new | empty | few, OFFLINE=1, OLD=1 (the app must be updated), DARK=no | only, LOOK_OUT=/file.png
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";

const HIGH = 780;
const SCREENS = 4;
const { WIDTH, TEXT, CLIPS, LIBRARY, OFFLINE, OLD, DARK } = process.env;
const ASKED = { width: Number(WIDTH || 360), text: Number(TEXT || 1), clips: CLIPS !== "off", library: LIBRARY || "few", offline: Boolean(OFFLINE), old: Boolean(OLD), schemes: DARK === "no" ? ["light"] : DARK === "only" ? ["dark"] : ["light", "dark"] };

/** One tap, one text or one wish of the way to a picture. "js look.app.visit.rows" answers with the value */
async function step(page, words) {
  const [name, typed] = words.split(/=(.*)/s);
  const [wish, number] = words.split(" ");
  if (wish === "js") return JSON.stringify(await page.evaluate(words.slice(3)));
  if (words === "back") await page.goBack();
  else if (wish === "wait") await page.waitForTimeout(Number(number));
  else if (wish === "scroll") await page.evaluate((by) => { for (const box of globalThis.scrollers()) box.scrollTop += by; }, Number(number));
  else {
    // In the panel that lies on top, if there is one
    const panels = page.locator("[aria-modal=true]").filter({ visible: true });
    const top = (await panels.count()) ? panels.last() : page.locator("#root");
    const there = (exact) => top.getByLabel(name, { exact }).or(top.getByPlaceholder(name, { exact })).or(top.getByText(name, { exact })).filter({ visible: true }).first();
    if (typed === undefined) await ((await there(true).count()) ? there(true) : there(false)).click({ timeout: 4000 });
    else await top.getByLabel(name).or(top.getByPlaceholder(name)).and(top.locator("input, textarea")).filter({ visible: true }).first().fill(typed, { timeout: 4000 });
  }
  await page.waitForTimeout(450);
}

/** Faults that a program can see: targets that are too small, words that nobody can read, things that stand out over the side */
async function faults(page) {
  const seen = await page.evaluate(() => {
    const all = [];
    const name = (it) => (it.getAttribute("aria-label") ?? it.textContent ?? "").slice(0, 40);
    const inSight = (it) => { const { width, height } = it.getBoundingClientRect(); return width > 0 && height > 0 && !it.closest("[aria-hidden=true], [inert]") && it.checkVisibility({ visibilityProperty: true }); };
    const sideways = (it) => { for (let box = it.parentElement; box; box = box.parentElement) if (box.scrollWidth > box.clientWidth && /auto|scroll/.test(getComputedStyle(box).overflowX)) return true; return false; };
    for (const it of document.querySelectorAll("#root ~ div:not(#look) *, #root *")) {
      if (!inSight(it)) continue;
      const { width, height, left, right } = it.getBoundingClientRect();
      if (it.matches("a, button, input, textarea, [role=button], [role=link], [role=switch], [role=checkbox], [role=radio], [role=tab], [role=slider]") && (width < 47.5 || height < 47.5)) all.push(`${Math.round(width)} by ${Math.round(height)}, under 48: ${name(it)}`);
      if (it.childElementCount === 0 && it.textContent && (right > innerWidth + 1 || left < -1) && !sideways(it)) all.push(`stands out over the side: ${name(it)}`);
    }
    return all;
  });
  const { violations } = await new AxeBuilder({ page }).exclude("#look").withRules(["color-contrast", "button-name", "link-name", "label", "aria-input-field-name"]).analyze().catch(() => ({ violations: [] }));
  return [...new Set([...seen, ...violations.flatMap(({ id, nodes }) => nodes.map(({ any, html }) => `${id}: ${id === "color-contrast" ? `${any[0]?.data?.contrastRatio} ` : ""}${html.replace(/<[^>]*>/g, "").slice(0, 40) || html.slice(0, 80)}`))])];
}

/** The pictures of one page: [{ name, png, width, height }]. What went wrong on the way goes to `said` */
async function pictures(browser, base, address, asked, said) {
  const [at, ...steps] = address.split(">").map((part) => part.trim());
  const context = await browser.newContext({ viewport: { width: asked.width, height: HIGH }, colorScheme: asked.schemes[0], deviceScaleFactor: 1, hasTouch: true, locale: "en-IN", reducedMotion: "reduce" });
  await context.addInitScript((look) => {
    if (!localStorage.getItem("look")) localStorage.setItem("look", JSON.stringify(look));
    // The boxes that scroll up and down and are in sight, the largest last
    globalThis.scrollers = () => [...([...document.querySelectorAll("[aria-modal=true]")].at(-1) ?? document.querySelector("#root")).querySelectorAll("*")].filter((box) => box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY) && box.clientHeight > 200 && box.checkVisibility({ visibilityProperty: true }) && !box.closest("[aria-hidden=true]")).slice(-1);
  }, { text: asked.text, clips: asked.clips, offline: asked.offline, old: asked.old, library: asked.library });
  const page = await context.newPage();
  const say = (words) => { const line = `${address}: ${words.replace(/\s+/g, " ").slice(0, 260)}`; if (!said.includes(line)) said.push(line); };
  page.on("pageerror", (e) => say(`ERROR ${e.message}`));
  page.on("console", (line) => { if (line.type() === "error" && !/unique "key"|ERR_|Failed to load/.test(line.text())) say(`the console says: ${line.text()}`); });
  const all = [];
  // A page that draws itself again without end answers nobody
  const late = setTimeout(() => { say("ERROR the page did not answer for 40 seconds. Does it draw itself again and again?"); void context.close(); }, 40_000);
  try {
    await page.goto(base + at);
    await page.waitForFunction(() => globalThis.look.ready, null, { timeout: 20_000 }).catch(() => say("the songs did not open"));
    await page.waitForTimeout(1500);
    for (const words of steps) await step(page, words).then((answer) => answer && say(answer),(e) => say(`no "${words}" to tap or to fill (${e.message.split("\n")[0]})`));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wide > 0) say(`the page is ${wide} wider than the screen`);
    for (const colorScheme of asked.schemes) {
      if (colorScheme !== asked.schemes[0]) {
        // In the browser, react-native-web begins to listen for the change a moment after a row is there: new rows would miss it and stay light. A phone has no such gap
        await page.waitForTimeout(1500);
        await page.emulateMedia({ colorScheme });
        await page.waitForTimeout(700);
      }
      for (const fault of await faults(page)) say(`${colorScheme === "dark" ? "dark: " : ""}${fault}`);
      const more = steps.some((words) => words.startsWith("scroll")) ? 0 : await page.evaluate(() => Math.max(0, ...globalThis.scrollers().map((box) => box.scrollHeight - box.clientHeight)));
      all.push({ name: `${address} ${colorScheme}`, height: HIGH, png: await page.screenshot() });
      // The rest of a long page: the same page on a screen as long as itself
      if (more > 24) {
        const height = Math.min(HIGH + more, HIGH * SCREENS);
        await page.setViewportSize({ width: asked.width, height });
        await page.waitForTimeout(300);
        const png = await page.screenshot();
        for (let top = HIGH; top < height - 8; top += HIGH) all.push({ name: `… from ${top}`, top, height: Math.min(HIGH, height - top), png });
        await page.setViewportSize({ width: asked.width, height: HIGH });
      }
    }
    const { out } = await page.evaluate(() => ({ out: globalThis.look.out.filter((words) => words.startsWith("http")) }));
    for (const call of out) say(`would have called ${call}`);
  } catch (e) { say(`ERROR ${e.message.split("\n")[0]}`); }
  clearTimeout(late);
  await context.close().catch(() => {});
  return all;
}

/** Puts pictures on a sheet, four beside each other */
async function paste(browser, shots, width, file, columns = 4, scale = 1) {
  const page = await browser.newPage({ viewport: { width: columns * (width * scale + 12) + 12, height: 400 } });
  const words = (text) => text.replace(/[<&]/g, "");
  await page.setContent(`<style>body{margin:12px;background:#777;font:14px/20px sans-serif;color:#fff;display:grid;grid-template-columns:repeat(${columns},${width * scale}px);gap:12px;align-items:start}figure{margin:0}
    figcaption{height:20px;overflow:hidden;white-space:nowrap}div{background-repeat:no-repeat;background-size:${width * scale}px auto}</style>${shots.map(({ name, png, top = 0, height, row }) => (
    `<figure${row ? ' style="grid-column:1"' : ""}><figcaption>${words(name)}</figcaption><div style="height:${height * scale}px;background-position:0 -${top * scale}px;background-image:url(data:image/png;base64,${png.toString("base64")})"></div></figure>`)).join("")}`);
  await page.waitForTimeout(200);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, await page.screenshot({ fullPage: true }));
  await page.close();
  console.log(`Sheet: ${file}`);
}

async function open(serve, work) {
  const server = await serve(0);
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"], ...(process.env.CHROMIUM_PATH && { executablePath: process.env.CHROMIUM_PATH }) });
  try { await work(browser, `http://127.0.0.1:${server.address().port}`); } finally { await browser.close(); server.close(); }
}

/** Three pages at a time, in the order in which they were asked for */
async function each(list, work) {
  const done = [];
  const queue = [...list.entries()];
  await Promise.all([1, 2, 3].map(async () => { for (let next = queue.shift(); next; next = queue.shift()) done[next[0]] = await work(next[1]); }));
  return done;
}

export const sheet = ({ pages, serve, out }) => open(serve, async (browser, base) => {
  const said = [];
  // Two rows on a sheet: more of them are too small to read. The pictures of a long page begin a row of their own, and so do its dark ones if there are many
  const sheets = [[]];
  for (const all of await each(pages, (address) => pictures(browser, base, address, ASKED, said))) {
    const rows = all.length > 4 ? [all.slice(0, all.length / 2), all.slice(all.length / 2)] : [all];
    for (const row of rows) {
      const last = sheets.at(-1);
      const beside = last.length && last.at(-1).length + row.length <= 4;
      if (beside) last.at(-1).push(...row);
      else if (last.length < 2) last.push([...row]);
      else sheets.push([[...row]]);
    }
  }
  for (const [i, rows] of sheets.entries()) await paste(browser, rows.flatMap((row) => row.map((shot, at) => ({ ...shot, row: at === 0 }))), ASKED.width, i === 0 ? out : out.replace(/(\.\w+)?$/, `-${i + 1}$1`));
  for (const line of said) console.log(line);
});

/** One listener's way from Welcome to a playlist, and every page of the app */
const WAY = ["/", "/search", "/search>Search=tum hi", "/song/1073359419", "/song/1073359419>scroll 700", "/song/1073359419>Add to playlist", "/library", "/playlist/2"];
const WHOLE = ["/", "/search", "/search>Search=arijit", "/list?singer=Arijit%20Singh", "/song/1073359419", "/library", "/liked", "/playlist/2", "/history", "/settings", "/artist-song/test000002", "/player", "/welcome"];

/** Three sheets for people who want to see the app: all of it in light, all of it in dark, and one listener's way */
export const whole = ({ serve, folder }) => open(serve, async (browser, base) => {
  const said = [];
  const first = async (list, asked) => (await each(list, (address) => pictures(browser, base, address, { ...ASKED, ...asked }, said))).flatMap((all) => all.slice(0, 1));
  await paste(browser, await first(WHOLE, { schemes: ["light"] }), ASKED.width, path.join(folder, "light.png"), 5);
  await paste(browser, await first(WHOLE, { schemes: ["dark"] }), ASKED.width, path.join(folder, "dark.png"), 5);
  const [welcome, ...others] = WAY;
  await paste(browser, [...await first([welcome], { schemes: ["light"], library: "new" }), ...await first(others, { schemes: ["light"] })], ASKED.width, path.join(folder, "way.png"), 4);
  for (const line of said) console.log(line);
});
