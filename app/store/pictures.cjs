// Draws the pictures for the stores, with the Playwright of the website (npm ci in the main folder):
//   node app/store/pictures.cjs                             icon-512.png and wide.png, both for Google. Again only after a change of the sign or the colours
//   node app/store/pictures.cjs <folder> android [bars]     1 to 5 (.png or .jpg) as taken from the phone, each under its line of pictures.md: folder/android/1.png …
//   node app/store/pictures.cjs <folder> iphone [bars]      the same for Apple, in both of its sizes
// bars: so many pixels are cut off above and below, where the phone has its own bars. Without it nothing is cut off.
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const { font, read, street } = require("../../tools/street.cjs");

const sign = read("public/icon.svg");
const [, name] = /^export const NAME = "([^"]*)"/m.exec(read("src/settings.ts"));
const lines = [...readFileSync(path.join(__dirname, "pictures.md"), "utf8").matchAll(/^\| (\d) \|[^|]*\| `([^`]+)` \| [^|]+ \|$/gm)].map(([, , line]) => line);

const SIZES = { android: [["", 1080, 1920]], iphone: [["-large", 1320, 2868], ["-medium", 1206, 2622]] };

// The sky is a clear violet, that of Home by night at its top. Google advises against black and dark grey, which run into its own page
const base = `<style>
  ${font}
  * { box-sizing: border-box; } body { margin: 0; width: 100vw; height: 100vh; overflow: hidden; background: linear-gradient(200deg, #6a4fd0, #3b2894 45%, #2a1d6b); color: #fff6e6; font: 800 16px/1 Anek; text-align: center; }
</style>`;

/** The name stands in the middle, because Google cuts the edges off in some places. Closed doors, because Google does not want the icon once more */
const wide = `${base}<style>
  h1 { position: absolute; inset: 38px 0 auto; margin: 0; font-size: 116px; line-height: .88; } svg { position: absolute; inset: 0; }
</style><svg width="1024" height="500">${street}</svg>
<h1>${name.replace(" ", "<br>")}</h1>`;

/** The square sign up to its edges: Google rounds the corners itself */
const icon = sign.replace(' rx="12"', "").replace("translate(-.5 -3)", "translate(7 5) scale(.77)").replace("<svg ", '<svg width="512" height="512" ');

/** The line takes 15% of the picture. Google allows 20%. The screen below it is whole, without a drawn phone around it */
const framed = (line) => `${base}<style>
  body { display: grid; grid-template-rows: 15vh 1fr; } p { align-self: center; margin: 0; padding: 1.2vh 6vw 0; font-size: 7.4vw; text-wrap: balance; }
  div { min-height: 0; padding-bottom: 2.4vh; } canvas { display: block; height: 100%; max-width: 92vw; margin: 0 auto; border-radius: 3vw; }
</style><p>${line}</p><div><canvas></canvas></div>`;
/** The screen as it was taken, without the phone's bars, painted in one go at the size at which it is seen */
const paint = async ([source, bars]) => {
  const picture = new Image();
  picture.src = source;
  await picture.decode();
  const canvas = document.querySelector("canvas");
  const [width, height] = [picture.naturalWidth, picture.naturalHeight - 2 * bars];
  canvas.style.aspectRatio = `${width} / ${height}`;
  const seen = canvas.getBoundingClientRect();
  Object.assign(canvas, { width: Math.round(seen.width), height: Math.round(seen.height) });
  const pen = canvas.getContext("2d");
  pen.imageSmoothingQuality = "high";
  pen.drawImage(picture, 0, bars, width, height, 0, 0, canvas.width, canvas.height);
};
const taken = (folder, number) => ["png", "jpg"].map((kind) => [path.join(folder, `${number}.${kind}`), kind === "png" ? "png" : "jpeg"]).filter(([file]) => existsSync(file)).map(([file, kind]) => `data:image/${kind};base64,${readFileSync(file).toString("base64")}`)[0];

(async () => {
  const [folder, phone, bars = 0] = process.argv.slice(2);
  if (folder && !SIZES[phone]) throw new Error("Say which phone: android or iphone");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const draw = async (html, width, height, file, screen) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    if (screen) await page.evaluate(paint, screen);
    await page.screenshot({ path: file });
    await page.close();
    console.log(path.relative(process.cwd(), file), `${width} × ${height}`);
  };
  if (folder) {
    const to = path.join(folder, phone);
    mkdirSync(to, { recursive: true });
    for (const [i, line] of lines.entries()) {
      const screen = taken(folder, i + 1);
      if (!screen) throw new Error(`${folder} has no picture ${i + 1}`);
      for (const [end, width, height] of SIZES[phone]) await draw(framed(line), width, height, path.join(to, `${i + 1}${end}.png`), [screen, Number(bars)]);
    }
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
