// Draws sharing.png, touch-icon.png and the icons for home screens into site/public. Run it only after a change of the name,
// the line, the sign or the colours: node tools/pictures.cjs
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const site = path.join(__dirname, "../site");
const settings = readFileSync(path.join(site, "src/settings.ts"), "utf8");
const setting = (name) => new RegExp(`^export const ${name} = "([^"]*)"`, "m").exec(settings)[1];
const font = readFileSync(path.join(site, "public/fonts/anek-latin.woff2")).toString("base64");
// Phones cut icons to their own shape, so these have no round corners, and more room around the door.
const icon = readFileSync(path.join(site, "public/icon.svg"), "utf8").replace(' rx="12"', "").replace("translate(-.5 -3)", "translate(7 5) scale(.77)");
const walls = [...readFileSync(path.join(site, "src/style.css"), "utf8").matchAll(/\.c\d \{ --wall: (#\w+); --foot: (#\w+); \}/g)].slice(0, 6);
const door = (foot) => `<svg viewBox="0 0 40 60"><path d="M0 60V20a20 20 0 0 1 40 0v40z" fill="#14204a"/><path d="M5 60V20A15 15 0 0 1 19 5v55zM21 60V5a15 15 0 0 1 14 15v40z" fill="${foot}"/><g fill="#14204a"><circle cx="15" cy="36" r="2"/><circle cx="25" cy="36" r="2"/></g></svg>`;
// WhatsApp may show only the square in the middle, so the name fits into that.
const street = `<style>
  @font-face { font-family: Anek; src: url(data:font/woff2;base64,${font}); font-weight: 800; font-stretch: 75% 125%; }
  body { margin: 0; width: 1200px; height: 630px; display: grid; grid-template-rows: 1fr 214px; background: #ffc31f; color: #14204a; font: 800 126px/.9 Anek; text-align: center; }
  div { align-self: center; padding-top: 14px; } p { margin: 34px 0 0; font-size: 42px; line-height: 1; font-stretch: 100%; }
  ul { margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; list-style: none; background: #ffc31f; }
  li { display: grid; align-content: end; justify-content: center; } svg { display: block; width: 104px; }
</style><div>${setting("NAME").replace(" ", "<br>")}<p>${setting("LINE")}</p></div>
<ul>${walls.map(([, wall, foot]) => `<li style="background:${wall}">${door(foot)}</li>`).join("")}</ul>`;

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const draw = async (html, width, height, file) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(site, "public", file) });
  };
  await draw(street, 1200, 630, "sharing.png");
  for (const [size, file] of [[180, "touch-icon.png"], [192, "icon-192.png"], [512, "icon-512.png"]]) {
    await draw(`<style>body{margin:0}svg{display:block;width:${size}px}</style>${icon}`, size, size, file);
  }
  await browser.close();
})();
