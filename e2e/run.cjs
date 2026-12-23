// Browser tests against the built site and a local copy of the server. Run "npm run build" first; "npm run check" does it all.
// Needs Chromium once: npx playwright install chromium. A machine that already has one: CHROMIUM_PATH=/path/to/chromium
const assert = require("node:assert/strict");
const { execFileSync, spawn } = require("node:child_process");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { AxeBuilder } = require("@axe-core/playwright");
const { chromium } = require("playwright");
const { fakeApple } = require("./fake-apple.cjs");

const root = path.join(__dirname, "..");
const store = mkdtempSync(path.join(tmpdir(), "song-e2e-"));
const port = process.env.E2E_PORT ?? "8790";
const base = `http://localhost:${port}`;
const wrangler = [path.join(root, "node_modules/wrangler/bin/wrangler.js")];
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const step = (text) => console.log(`ok  ${text}`);
const SIZES = [{ width: 360, height: 740 }, { width: 1280, height: 800 }];

let server;
let browser;

/** A fresh visitor. `errors` and `calls` fill up while the page is used. */
async function visitor(size, mode) {
  const context = await browser.newContext({ viewport: size, isMobile: size.width < 600, hasTouch: size.width < 600 });
  const calls = await fakeApple(context, base, mode);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  return { context, page, errors, calls };
}

async function main() {
  assert(await fetch(base).then(() => false, () => true), `port ${port} is in use. Stop that server or set E2E_PORT, or this would test the wrong copy`);
  execFileSync(process.execPath, [...wrangler, "d1", "migrations", "apply", "DB", "--local", "--persist-to", store], { cwd: root, env, stdio: "pipe" });
  server = spawn(process.execPath, [...wrangler, "dev", "--persist-to", store, "--port", port], { cwd: root, env, stdio: "ignore", detached: true });
  for (let i = 0; ; i++) {
    if (await fetch(`${base}/api/health`).then((r) => r.ok, () => false)) break;
    assert(i < 120, "the local server did not start");
    await new Promise((r) => setTimeout(r, 250));
  }

  assert.equal((await fetch(`${base}/nothing-here`)).status, 404);
  assert.equal((await fetch(`${base}/api/nothing`)).status, 404);
  const policy = (await fetch(base)).headers.get("content-security-policy") ?? "";
  assert.match(policy, /^default-src 'self'; connect-src 'self' https:\/\/itunes\.apple\.com;/);
  step("the page, both 404 answers and the security headers are served");

  browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const size of SIZES) {
    const { context, page, errors, calls } = await visitor(size, "ok");
    await page.goto(base);
    await page.locator("h1").waitFor();
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(wide <= 0, `the page is ${wide} pixels too wide at ${size.width}`);
    const { violations } = await new AxeBuilder({ page }).analyze();
    assert.deepEqual(violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id), []);
    assert.deepEqual(calls.filter((c) => !c.known), [], "the page called an unknown address");
    assert.deepEqual(errors, []);
    await context.close();
    step(`first view at ${size.width} pixels: fits, no serious accessibility fault, no errors`);
  }
  // NEXT: search, picks, clips, likes and the rest. See "Browser tests" in HANDOVER.md.
}

main()
  .catch((e) => { console.error("FAILED ", e.message); process.exitCode = 1; })
  .finally(async () => {
    await browser?.close();
    if (server) try { process.kill(-server.pid); } catch { /* already gone */ }
    rmSync(store, { recursive: true, force: true });
  });
