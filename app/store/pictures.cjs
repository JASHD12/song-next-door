// Draws the pictures for the stores, with the Playwright of the website (npm ci in the main folder):
//   node app/store/pictures.cjs                       icon-512.png and wide.png, both for Google. Again only after a change of the sign or the colours
//   node app/store/pictures.cjs <folder> android      1.png to 5.png as taken from the phone, each under its line of pictures.md: folder/android/1.png …
//   node app/store/pictures.cjs <folder> iphone       the same for Apple, in both of its sizes
const { mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const site = path.join(__dirname, "../../site");
const read = (file) => readFileSync(path.join(site, file), "utf8");
const sign = read("public/icon.svg");
const font = readFileSync(path.join(site, "public/fonts/anek-latin.woff2")).toString("base64");
const [, name] = /^export const NAME = "([^"]*)"/m.exec(read("src/settings.ts"));
const walls = [...read("src/style.css").matchAll(/\.c\d \{ --wall: (#\w+); --foot: (#\w+); \}/g)].slice(0, 6);
const lines = [...readFileSync(path.join(__dirname, "pictures.md"), "utf8").matchAll(/^\| (\d) \|[^|]*\| `([^`]+)` \| [^|]+ \|$/gm)].map(([, , line]) => line);

const SIZES = { android: [["", 1080, 1920]], iphone: [["-large", 1320, 2868], ["-medium", 1206, 2622]] };

const base = `<style>
  @font-face { font-family: Anek; src: url(data:font/woff2;base64,${font}); font-weight: 800; font-stretch: 75% 125%; }
  * { box-sizing: border-box; } body { margin: 0; width: 100vw; height: 100vh; overflow: hidden; background: #ffc31f; color: #14204a; font: 800 16px/1 Anek; text-align: center; }
</style>`;
const door = (foot) => `<svg viewBox="0 0 40 60"><path d="M0 60V20a20 20 0 0 1 40 0v40z" fill="#14204a"/><path d="M5 60V20A15 15 0 0 1 19 5v55zM21 60V5a15 15 0 0 1 14 15v40z" fill="${foot}"/><g fill="#14204a"><circle cx="15" cy="36" r="2"/><circle cx="25" cy="36" r="2"/></g></svg>`;

/** The name stands in the middle, because Google cuts the edges off in some places */
const wide = `${base}<style>
  body { display: grid; grid-template-rows: 1fr 190px; } h1 { align-self: center; margin: 14px 0 0; font-size: 118px; line-height: .9; }
  ul { margin: 0; padding: 0; display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; list-style: none; } li { display: grid; align-content: end; justify-content: center; } svg { display: block; width: 92px; }
</style><h1>${name.replace(" ", "<br>")}</h1><ul>${walls.map(([, wall, foot]) => `<li style="background:${wall}">${door(foot)}</li>`).join("")}</ul>`;

/** The square sign up to its edges: Google rounds the corners itself */
const icon = sign.replace(' rx="12"', "").replace("translate(-.5 -3)", "translate(7 5) scale(.77)").replace("<svg ", '<svg width="512" height="512" ');

/** The line takes 14% of the picture. Google allows 20% */
const framed = (line, picture) => `${base}<style>
  body { display: grid; grid-template-rows: 14vh 1fr; } p { align-self: center; margin: 0; padding: 1vh 6vw 0; font-size: 7.4vw; text-wrap: balance; } img { display: block; width: 86vw; margin: 0 auto; border-radius: 3vw 3vw 0 0; }
</style><p>${line}</p><div><img src="data:image/png;base64,${readFileSync(picture).toString("base64")}"></div>`;

(async () => {
  const [folder, phone] = process.argv.slice(2);
  if (folder && !SIZES[phone]) throw new Error("Say which phone: android or iphone");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const draw = async (html, width, height, file) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: file });
    await page.close();
    console.log(path.relative(process.cwd(), file), `${width} × ${height}`);
  };
  if (folder) {
    const to = path.join(folder, phone);
    mkdirSync(to, { recursive: true });
    for (const [i, line] of lines.entries()) for (const [end, width, height] of SIZES[phone]) await draw(framed(line, path.join(folder, `${i + 1}.png`)), width, height, path.join(to, `${i + 1}${end}.png`));
  } else {
    await draw(wide, 1024, 500, path.join(__dirname, "wide.png"));
    // Google wants the icon with an alpha channel, though nothing in it is transparent. A canvas keeps that channel, a picture of a page does not
    const page = await browser.newPage();
    const made = await page.evaluate(async (svg) => {
      const picture = new Image();
      picture.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await picture.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
      canvas.getContext("2d").drawImage(picture, 0, 0);
      return canvas.toDataURL("image/png").split(",")[1];
    }, icon);
    writeFileSync(path.join(__dirname, "icon-512.png"), Buffer.from(made, "base64"));
  }
  await browser.close();
})();
