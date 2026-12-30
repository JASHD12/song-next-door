// One sheet with everything that a store or a phone's home screen shows of the app, to look at before an upload. With the Playwright of the website:
//   node app/store/sheet.cjs <picture>.png
// The icon stands there as Android cuts it: only the middle 72 of its 108 parts, in the masks that phones have, by day and by night, and down to 48 pixels.
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const url = (file) => `data:image/png;base64,${readFileSync(path.join(__dirname, file)).toString("base64")}`;
const [front, lines] = ["icon-front", "icon-one-colour"].map((name) => url(`../assets/${name}.png`));
const ground = /backgroundColor: "(#\w+)" \},/.exec(readFileSync(path.join(__dirname, "../app.config.ts"), "utf8"))[1];

const SHAPES = { circle: "50%", squircle: "38%", rounded: "22%", square: "0" };
const cut = (shape, size) => `<i style="width:${size}px;height:${size}px;border-radius:${SHAPES[shape]};background:${ground}"><img src="${front}"></i>`;
/** Android's themed icon: the one-colour picture as a stencil, in two tones of the wallpaper */
const themed = (size, ink, paper) => `<i style="width:${size}px;height:${size}px;border-radius:50%;background:${paper}"><b style="background:${ink};-webkit-mask:url(${lines}) center/100% 100%"></b></i>`;
const row = (name, icons) => `<section><h3>${name}</h3><p>${icons}</p></section>`;
const screen = (kind, ink, paper) => `<article class="${kind}">
  ${row("In the masks of phones", Object.keys(SHAPES).map((shape) => cut(shape, 144)).join(""))}
  ${row("96, 48 and 24 pixels", [96, 48, 24].flatMap((size) => ["circle", "squircle"].map((shape) => cut(shape, size))).join(""))}
  ${row("In one colour, for themed icons", [144, 96, 48].map((size) => themed(size, ink, paper)).join(""))}
</article>`;

const page = `<style>
  * { box-sizing: border-box; } body { margin: 0; width: 2200px; padding: 40px; background: #e9e6ef; color: #1c1436; font: 20px/1.3 system-ui, sans-serif; } h2 { margin: 36px 0 14px; font-size: 28px; } h2:first-child { margin-top: 0; } h3 { margin: 0 0 12px; font-size: 18px; font-weight: 500; }
  .screens { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; } article { display: grid; gap: 24px; padding: 28px; border-radius: 20px; } .day { background: #fff; } .night { background: #121118; color: #fff; }
  section p { display: flex; align-items: center; gap: 24px; margin: 0; } i { position: relative; flex: none; overflow: hidden; } i > * { position: absolute; inset: -25%; width: 150%; height: 150%; }
  .top { display: flex; gap: 40px; align-items: flex-start; } figure { margin: 0; } figcaption { margin-top: 8px; } .store { width: 256px; border-radius: 30%; } .phones { display: grid; grid-template-columns: repeat(5, 1fr); gap: 20px; } .phones img { display: block; width: 100%; }
</style>
<h2>Icon on the phone</h2>
<div class="screens">${screen("day", "#33456b", "#d8e2ff")}${screen("night", "#d8e2ff", "#33456b")}</div>
<h2>Google Play: icon and wide picture</h2>
<div class="top"><figure><img src="${url("icon-512.png")}" width="256"><figcaption>As uploaded, at half its size</figcaption></figure><figure><img class="store" src="${url("icon-512.png")}"><figcaption>As the store rounds it</figcaption></figure>
<figure><img src="${url("icon-512.png")}" width="48" style="border-radius:30%"><figcaption>48 pixels</figcaption></figure><figure><img src="${url("wide.png")}" width="1024"><figcaption>1024 × 500</figcaption></figure><figure><img src="${url("wide.png")}" width="320"><figcaption>Small</figcaption></figure></div>
<h2>Google Play: the five pictures of the phone, each 1080 × 1920</h2>
<div class="phones">${[1, 2, 3, 4, 5].map((n) => `<img src="${url(`shots/android/${n}.png`)}">`).join("")}</div>`;

(async () => {
  const [to] = process.argv.slice(2);
  if (!to) throw new Error("Say where the sheet goes: node app/store/sheet.cjs sheet.png");
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const tab = await browser.newPage({ viewport: { width: 2200, height: 1000 } });
  await tab.setContent(page);
  await tab.screenshot({ path: to, fullPage: true });
  await browser.close();
})();
