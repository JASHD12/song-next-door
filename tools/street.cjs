// The street at night, for our drawn pictures: tools/pictures.cjs (sharing.png) and app/store/pictures.cjs (Google's wide picture) take it from here.
// Font, colours and patterns are read from the website, so a picture drawn again has its look of that day.
const { readFileSync } = require("node:fs");
const path = require("node:path");

const read = (file) => readFileSync(path.join(__dirname, "../site", file), "utf8");
const css = read("src/style.css");
const art = read("public/art.svg");

exports.read = read;
exports.css = css;
/** A colour by night, as the top of style.css names it. light: by day, if it has another one there */
const colour = (name, light) => new RegExp(`--${name}: (#\\w+)`).exec((light && css.slice(css.indexOf("\n.light {"))) || css)[1];
exports.colour = colour;
exports.font = `@font-face { font-family: Anek; src: url(data:font/woff2;base64,${readFileSync(path.join(__dirname, "../site/public/fonts/anek-latin.woff2")).toString("base64")}); font-weight: 800; font-stretch: 75% 125%; }`;

/** The sign as at the head of the site (Brand in site/src/app.tsx), with a frame of this colour: icon.svg paints it for a yellow ground. A picture of 10 8 45 54 */
exports.brand = (frame) => {
  const [arch, room, dark, leaf, knob] = [...read("public/icon.svg").matchAll(/<(?:path|circle)[^>]*>/g)].map(([shape]) => shape.replace(/ fill="#\w+"/, ""));
  const [, play, edge] = /d="(.*z)(M39.*)"/.exec(dark);
  const paint = (shape, fill) => shape.replace("/>", ` fill="${fill}"/>`);
  return [[arch, frame], [room, colour("yellow")], [`<path d="${play}"/>`, colour("on-yellow")], [`<path d="${edge}"/>`, frame], [leaf, "#ff8fab"], [knob, colour("on-yellow")]].map(([shape, fill]) => paint(shape, fill)).join("");
};

/** The website's own colours by night, such as wall and glow, of the film colours 0 to 5 */
const colours = [0, 1, 2, 3, 4, 5].map((n) => Object.fromEntries([...css.matchAll(new RegExp(`^\\.c${n} \\{([^}]*)\\}`, "gm"))].flatMap(([, said]) => [...said.matchAll(/--(\w+): (#\w{6})/g)].map(([, key, colour]) => [key, colour]))));
/** A pattern of the website's artwork, in the colours of a house */
const pattern = (id, colour) => new RegExp(`<symbol id="${id}"[^>]*>(.*?)</symbol>`, "s").exec(art)[1].replace(/var\(--(\w+)\)/g, (_, key) => colour[key]);

/** One house of the street: wall, a pattern of our artwork in its gable, and a closed door with light around it. 160 wide, its foot at 500 */
const house = (n, x, height, id) => {
  const c = colours[n];
  return `<g transform="translate(${x} ${500 - height})">
    <clipPath id="h${x}"><path d="M0 ${height}V80a80 80 0 0 1 160 0V${height}z"/></clipPath>
    <linearGradient id="w${x}" x2=".4" y2="1"><stop stop-color="${c.rim}"/><stop offset="1" stop-color="${c.wall}"/></linearGradient>
    <g clip-path="url(#h${x})"><rect width="160" height="${height}" fill="url(#w${x})"/><g transform="translate(20) scale(1.17)">${pattern(id, c)}</g></g>
    <g transform="translate(47 ${height - 96})"><path d="M0 96V33a33 33 0 0 1 66 0v63z" fill="${c.tint}"/><path d="M7 96V33A26 26 0 0 1 31.500 7v89zM34.500 96V7A26 26 0 0 1 59 33v63z" fill="${c.wall}"/><g fill="${c.tint}"><circle cx="25" cy="58" r="3.500"/><circle cx="41" cy="58" r="3.500"/></g></g>
  </g>`;
};
/** Six houses on a picture of 1024 × 500 */
exports.street = [[0, 168, "t2010-1"], [3, 200, "t1990"], [2, 184, "t2000"], [1, 184, "t2010"], [5, 200, "t2020-2"], [4, 168, "t1970"]].map(([n, height, id], i) => house(n, 14 + i * 167, height, id)).join("");
