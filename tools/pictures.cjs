// Draws sharing.png, touch-icon.png and the icons for home screens into site/public. Run it only after a change of the name,
// the line, the sign or the colours: node tools/pictures.cjs
const path = require("node:path");
const { chromium } = require("playwright");
const { brand, colour, css, font, read, street } = require("./street.cjs");

const site = path.join(__dirname, "../site");
const settings = read("src/settings.ts");
const setting = (name) => new RegExp(`^export const ${name} = "([^"]*)"`, "m").exec(settings)[1];
// Phones cut icons to their own shape, so these have no round corners, and more room around the door.
const sign = read("public/icon.svg");
const icon = sign.replace(' rx="12"', "").replace("translate(-.5 -3)", "translate(7 5) scale(.77)");
/** The sky of the start page by night, as it stands in style.css */
const [, sky] = /^\.start \{[^}]*background: (radial-gradient\(.*\));/m.exec(css);
// WhatsApp may show only the square in the middle, so sign and name fit into that.
const [pick, get] = setting("LINE").split(/(?<=\.) /);
const sharing = `<style>
  ${font}
  body { position: relative; margin: 0; width: 1200px; height: 630px; overflow: hidden; background: ${sky}, ${colour("page")}; color: ${colour("ink")}; font: 800 132px/.88 Anek; text-align: center; }
  h1 { margin: 0; padding-top: 34px; font: inherit; } h1 svg { width: 86px; margin: 0 26px 0 0; vertical-align: -14px; }
  p { margin: 30px 0 0; font-size: 68px; line-height: 1; font-stretch: 75%; } p span { color: ${colour("yellow")}; }
  .street { position: absolute; left: 0; bottom: 0; }
</style><h1><svg viewBox="10 8 45 54">${brand(colour("ink"))}</svg>${setting("NAME").replace(" ", "<br>")}</h1><p>${pick} <span>${get}</span></p>
<svg class="street" width="1200" height="236" viewBox="0 298.600 1024 201.400">${street}</svg>`;

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const draw = async (html, width, height, file) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(site, "public", file) });
  };
  await draw(sharing, 1200, 630, "sharing.png");
  for (const [size, file] of [[180, "touch-icon.png"], [192, "icon-192.png"], [512, "icon-512.png"]]) {
    await draw(`<style>body{margin:0}svg{display:block;width:${size}px}</style>${icon}`, size, size, file);
  }
  await browser.close();
})();
