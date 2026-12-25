// For order_time.py: how long order.ts needs in Chromium. Reads questions as order_run.ts does, writes the milliseconds.
// node lab/order_time.cjs <times slower>. CHROMIUM_PATH as in e2e/run.cjs.
const { readFileSync } = require("node:fs");
const { stripTypeScriptTypes } = require("node:module");
const path = require("node:path");
const { chromium } = require("playwright");

(async () => {
  const questions = readFileSync(0, "utf8").trim().split("\n").map((line) => JSON.parse(line));
  const code = stripTypeScriptTypes(readFileSync(path.join(__dirname, "order.ts"), "utf8"));
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    const measure = async (some) => {
      const page = await browser.newPage();
      await page.addScriptTag({ type: "module", content: `${code}\nwindow.arrange = arrange;` });
      await page.waitForFunction(() => window.arrange);
      await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.argv[2] ?? 1) });
      const times = await page.evaluate((all) => all.map(({ step, pull }) => { const start = performance.now(); window.arrange(step, pull); return performance.now() - start; }), some);
      await page.close();
      return times;
    };
    // A visitor orders one list, not two hundred. So 20 lists get a new page each, where the browser has not made the code fast yet.
    const first = [];
    for (const one of questions.slice(0, 20)) first.push(...await measure([one]));
    process.stdout.write(JSON.stringify({ first, all: await measure(questions) }));
  } finally {
    await browser.close();
  }
})();
