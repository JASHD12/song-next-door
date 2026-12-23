// Draws site/public/sharing.png and site/public/touch-icon.png. Run it only after a change of the name or the line: node tools/pictures.cjs
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const site = path.join(__dirname, "../site");
const settings = readFileSync(path.join(site, "src/settings.ts"), "utf8");
const setting = (name) => new RegExp(`^export const ${name} = "([^"]*)"`, "m").exec(settings)[1];
const font = readFileSync(path.join(site, "public/fonts/yatra-one-latin.woff2")).toString("base64");
const icon = readFileSync(path.join(site, "public/icon.svg"), "utf8");
const board = `<style>
  @font-face { font-family: Yatra; src: url(data:font/woff2;base64,${font}); }
  body { margin: 0; width: 1200px; height: 630px; box-sizing: border-box; padding: 40px; background: #17150f; font-family: Yatra; color: #17150f; }
  div { height: 100%; box-sizing: border-box; padding: 56px 64px; border-radius: 24px; background: #ffc31f; display: flex; flex-direction: column; justify-content: space-between; }
  h1 { margin: 0; font: 158px/.98 Yatra; } p { margin: 0; font-size: 52px; }
</style><div><h1>${setting("NAME").replace(" ", "<br>")}</h1><p>${setting("LINE")}</p></div>`;

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const draw = async (html, width, height, file) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(site, "public", file) });
  };
  await draw(board, 1200, 630, "sharing.png");
  await draw(`<style>body{margin:0;background:#ffc31f}svg{display:block;width:180px}</style>${icon}`, 180, 180, "touch-icon.png");
  await browser.close();
})();
