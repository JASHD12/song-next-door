// Draws the app's icons into app/assets, from the website's sign with the open door. Run it only after a change of the sign or
// its colours, with the Playwright of the website (npm ci in the folder above): node app/tools/pictures.cjs
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { brand, colour } = require("../../tools/street.cjs");

const sign = readFileSync(path.join(__dirname, "../../site/public/icon.svg"), "utf8");
const [, ground] = /<rect [^>]*fill="(#\w+)"/.exec(sign);
const [, door] = /<g transform="[^"]+">(.*)<\/g>/s.exec(sign);
const INK = "#14204a";
const SIZE = 1024;

/** The door, so many times as large as in icon.svg. x and y: its point that comes to lie in the middle. On whole pixels, or a thin line shows below the doorway */
const place = (times, x, y, shapes = door) => `<g transform="translate(${Math.round(SIZE / 2 - x * times)} ${Math.round(SIZE / 2 - y * times)}) scale(${times})">${shapes}</g>`;
// Android cuts icons into a circle or another shape, and only the middle 66 of 108 parts are safe from it. So the door fits into a circle of that size.
const front = (shapes) => place(9, 32.7, 35.6, shapes);

const pictures = {
  // Square and without transparency: the iPhone rounds the corners itself, and Apple refuses icons with an alpha channel
  "icon.png": `<rect width="${SIZE}" height="${SIZE}" fill="${ground}"/>${place(12, 32.5, 35)}`,
  "icon-front.png": front(),
  // For Android's themed icons, which paint it themselves: only the dark lines of the door, and nothing between them
  "icon-one-colour.png": `<mask id="lines">${front(door.replace(/#\w{6}/g, (colour) => (colour === INK ? "#fff" : "#000")))}</mask><rect width="${SIZE}" height="${SIZE}" mask="url(#lines)"/>`,
  // While the app starts, on the colour of the page: the sign as at the head of the website. Android 12 and newer cut it into the same circle as icons
  "start-light.png": front(brand(colour("ink", true))),
  "start-dark.png": front(brand(colour("ink"))),
  // At the head of Home: the door alone, three times as large as in icon.svg
  "sign.png": `<g transform="scale(3) translate(-10 -8)">${door}</g>`,
};
const sizes = { "sign.png": { width: 135, height: 162 } };

(async () => {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage();
  for (const [file, shapes] of Object.entries(pictures)) {
    const { width, height } = sizes[file] ?? { width: SIZE, height: SIZE };
    await page.setViewportSize({ width, height });
    await page.setContent(`<style>body { margin: 0; } svg { display: block; }</style><svg width="${width}" height="${height}">${shapes}</svg>`);
    await page.screenshot({ path: path.join(__dirname, "../assets", file), omitBackground: true });
  }
  await browser.close();
})();
