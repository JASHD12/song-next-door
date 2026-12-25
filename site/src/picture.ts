// "Share as a picture": the visitor's songs in numbers, painted on this device as a street of houses. No covers, no photos, and
// nothing of it is sent to us. Loaded only when somebody taps the button: see numbers.tsx.
import type { Fact } from "./numbers.ts";
import { ADDRESS, NAME } from "./settings.ts";
import { OWN } from "./start.tsx";

export const WIDE = 1080;
export const HIGH = 1920;
/** The walls by day and their feet, as in style.css: the picture is the same in dark mode, because others see it too */
export const WALLS: [wall: string, foot: string][] = [["#ffb3c6", "#ff8fab"], ["#ff9b55", "#f5813a"], ["#bddb82", "#a3c95f"], ["#6bb8ea", "#4ba3dd"], ["#5ecaa8", "#3fb591"], ["#cbb0f2", "#b491e8"]];
export const INK = "#1c1436";
export const YELLOW = "#ffc31f";

/** Between two houses, and from the edge of a house to its words */
const GAP = 8;
const PAD = 40;
const TOP = 190;
const FOOT = 150;
/** The width of a door */
const DOOR = 48;
/** The height of a singer or a film with its number */
const NAME_LINE = 62;
/** The least height of a language with its bar */
const BAR = 50;
/** Letters that the font of our titles does not have come from the device, which knows how to join them */
const POSTER = "Anek, Until, system-ui, sans-serif";
const PLAIN = "system-ui, sans-serif";
/** The widths of the letters, as the words that a canvas understands: 125, 100 and 75 of 100 */
const STRETCH = ["expanded", "normal", "condensed"];
const poster = (size: number, stretch = "normal") => `800 ${stretch} ${size}px ${POSTER}`;

/** A line above the large words, a line below them, and the least height of the large words themselves */
const OVER = 42;
const UNDER = 39;
const BIG = 90;
/** The street from top to bottom: two houses side by side, or one alone */
const STREET: Fact["about"][][] = [["songs", "months"], ["singers"], ["languages", "decades"], ["films"], ["oldest", "newest"], ["lists"]];

/** All ways to break the words into so many lines, the best one: its longest line is the shortest. */
function broken(words: string[], lines: number, width: (text: string) => number): { lines: string[]; widest: number } {
  const text = words.join(" ");
  if (lines === 1) return { lines: [text], widest: width(text) };
  let best = { lines: [text], widest: Infinity };
  for (let i = 1; i <= words.length - lines + 1; i++) {
    const first = words.slice(0, i).join(" ");
    const rest = broken(words.slice(i), lines - 1, width);
    const widest = Math.max(width(first), rest.widest);
    if (widest < best.widest) best = { lines: [first, ...rest.lines], widest };
  }
  return best;
}

type Pen = CanvasRenderingContext2D;

/** Paints words as large as the room allows. Returns the height that they took. */
function paint(pen: Pen, text: string, x: number, y: number, width: number, height: number): number {
  // Letters of India stand higher above the line and hang lower below it.
  const [line, base] = /[^\u0000-\u024f\u2000-\u206f]/.test(text) ? [1.35, 1] : [0.92, 0.77];
  const words = text.split(/\s+/);
  let best = { filled: 0, size: 0, stretch: "normal", lines: [text] };
  for (const stretch of STRETCH) {
    pen.font = poster(100, stretch);
    for (let n = 1; n <= Math.min(4, words.length); n++) {
      const { lines, widest } = broken(words, n, (part) => pen.measureText(part).width);
      const size = Math.min((width / widest) * 98, height / n / line);
      const filled = size * widest * size * Math.sqrt(n);
      if (filled > best.filled) best = { filled, size, stretch, lines };
    }
  }
  pen.font = poster(best.size, best.stretch);
  best.lines.forEach((part, i) => pen.fillText(part, x, y + (i * line + base) * best.size));
  return best.lines.length * line * best.size;
}

/** Plain words in lines of this width, two at most */
function wrapped(pen: Pen, text: string, width: number, size: number): string[] {
  pen.font = `600 ${size}px ${PLAIN}`;
  const lines: string[] = [""];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (pen.measureText(longer).width <= width || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return [lines[0]!, ...(lines.length > 1 ? [lines.slice(1).join(" ")] : [])].map((line) => cut(pen, line, width));
}
function write(pen: Pen, lines: string[], x: number, y: number, size: number): void {
  pen.font = `600 ${size}px ${PLAIN}`;
  lines.forEach((line, i) => pen.fillText(line, x, y + (i * 1.3 + 1) * size));
}

/** The text, or its beginning if it is too long */
function cut(pen: Pen, text: string, width: number): string {
  if (pen.measureText(text).width <= width) return text;
  const letters = [...text];
  while (letters.length && pen.measureText(`${letters.join("")}…`).width > width) letters.pop();
  return `${letters.join("").trimEnd()}…`;
}

/** The same closed door as in the houses of the page: 40 by 60 */
function door(pen: Pen, x: number, y: number, size: number, foot: string): void {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 40, size / 40);
  pen.fillStyle = INK;
  pen.fill(new Path2D("M0 60V20a20 20 0 0 1 40 0v40z"));
  pen.fillStyle = foot;
  pen.fill(new Path2D("M5 60V20A15 15 0 0 1 19 5v55zM21 60V5a15 15 0 0 1 14 15v40z"));
  pen.fillStyle = INK;
  pen.fill(new Path2D("M13 36a2 2 0 1 0 4 0a2 2 0 1 0-4 0M23 36a2 2 0 1 0 4 0a2 2 0 1 0-4 0"));
  pen.restore();
}

/** Singers or films with their numbers */
function names(pen: Pen, all: Fact["names"], x: number, y: number, width: number, foot: string): void {
  all.forEach(({ name, songs }, i) => {
    const top = y + i * NAME_LINE;
    pen.fillStyle = foot;
    pen.fillRect(x - PAD, top, width + 2 * PAD, NAME_LINE - GAP / 2);
    pen.fillStyle = INK;
    pen.font = `600 32px ${PLAIN}`;
    pen.fillText(cut(pen, name, width - 100), x, top + 41);
    pen.textAlign = "end";
    pen.font = poster(42);
    pen.fillText(String(songs), x + width, top + 44);
    pen.textAlign = "start";
  });
}

/** Each language in its own letters, with a bar */
function tongues(pen: Pen, bars: Fact["bars"], x: number, y: number, width: number, height: number, wall: string): void {
  const most = Math.max(...bars.map(({ songs }) => songs));
  const room = Math.max(2, Math.floor(height / BAR));
  // If there is no room for all, the last line says how many more there are.
  const all = bars.length > room ? bars.slice(0, room - 1) : bars;
  const high = Math.min(80, height / (all.length < bars.length ? all.length + 1 : all.length));
  if (all.length < bars.length) write(pen, [`and ${bars.length - all.length} more`], x, y + all.length * high + 4, 30);
  all.forEach(({ key, name, songs }, i) => {
    const top = y + i * high;
    pen.fillStyle = INK;
    pen.font = `700 34px ${PLAIN}`;
    pen.fillText(cut(pen, OWN[key] ?? name, 170), x, top + high / 2 + 12);
    const long = Math.max(74, ((width - 185) * songs) / most);
    pen.fillRect(x + 185, top + 4, long, high - 10);
    pen.fillStyle = wall;
    pen.textAlign = "end";
    pen.font = poster(38);
    pen.fillText(String(songs), x + 185 + long - 14, top + high / 2 + 13);
    pen.textAlign = "start";
  });
}

/** A house for each decade, as high as it has songs */
function decades(pen: Pen, bars: Fact["bars"], x: number, y: number, width: number, height: number, wall: string): void {
  const most = Math.max(...bars.map(({ songs }) => songs));
  const step = Math.min(130, width / bars.length);
  const [above, below] = [44, 38];
  bars.forEach(({ key, songs }, i) => {
    const left = x + i * step;
    const wide = step - GAP;
    pen.textAlign = "center";
    pen.fillStyle = INK;
    pen.font = poster(Math.min(30, step / 2.2), "condensed");
    pen.fillText(`${key.slice(2)}s`, left + wide / 2, y + height - 6);
    if (songs) {
      const high = Math.max(8, ((height - above - below) * songs) / most);
      const top = y + height - below - high;
      pen.fillRect(left, top, wide, high);
      pen.font = poster(Math.min(38, step / 1.8), "condensed");
      pen.fillText(String(songs), left + wide / 2, top - 10);
      const [open, arch] = [wide * 0.4, Math.min(high * 0.6, wide * 0.7)];
      pen.fillStyle = wall;
      pen.beginPath();
      pen.roundRect(left + (wide - open) / 2, top + high - arch, open, arch, [open / 2, open / 2, 0, 0]);
      pen.fill();
    }
    pen.textAlign = "start";
  });
}

/** named: so many singers or films may stand below the large words */
function house(pen: Pen, fact: Fact, colour: number, x: number, y: number, width: number, height: number, named: number): void {
  const [wall, foot] = WALLS[colour % WALLS.length]!;
  pen.save();
  pen.beginPath();
  pen.rect(x, y, width, height);
  pen.clip(); // nothing is ever painted on the house next door
  pen.fillStyle = wall;
  pen.fillRect(x, y, width, height);
  pen.fillStyle = INK;
  const [left, room] = [x + PAD, width - 2 * PAD];
  const over = wrapped(pen, fact.over, room, 32);
  write(pen, over, left, y + 24, 32);
  let top = y + 24 + over.length * OVER + 10;
  const end = y + height;
  const { bars } = fact;
  if (bars.length) {
    top += paint(pen, fact.big, left, top, room, Math.max(BIG, (end - top) * 0.3)) + 22;
    if (fact.about === "languages") tongues(pen, bars, left, top, room, end - top - 22, wall);
    else decades(pen, bars, left, top, room, end - top - 18, wall);
  } else {
    // From below: the names, the line above them, and the large words get what is left.
    const rows = first(fact.names, named);
    const list = rows.length * NAME_LINE;
    const under = below(pen, fact, room);
    const line = end - list - (under.length * UNDER + 24);
    write(pen, under, left, line, 30);
    paint(pen, fact.big, left, top, room, (list ? line : Math.min(line, end - 1.5 * DOOR)) - top - 8);
    if (list) names(pen, rows, left, end - list, room, foot);
    else door(pen, x + width - PAD - DOOR, end - 1.5 * DOOR, DOOR, foot);
  }
  pen.restore();
}

/** The lines below the large words, beside the door. That a song was liked or listed says little to somebody else. */
const below = (pen: Pen, fact: Fact, width: number): string[] => (fact.about === "songs" ? [] : wrapped(pen, fact.under, width - DOOR - 30, 30));

/** So many names at most. Those with the same number stand there together or not at all. */
const first = (names: Fact["names"], most: number) => names.slice(0, most).filter(({ songs }) => songs > (names[most]?.songs ?? 0));

/** So high a house must be */
function need(pen: Pen, fact: Fact, width: number, named: number): number {
  const front = 24 + OVER + 10 + BIG;
  if (fact.about === "languages" && fact.bars.length) return front + 44 + Math.min(4, fact.bars.length) * BAR;
  if (fact.bars.length) return front + 44 + 180;
  return front + Math.max(below(pen, fact, width - 2 * PAD).length * UNDER + 32, 1.5 * DOOR + 8) + first(fact.names, named).length * NAME_LINE;
}

/** Our name with its house, as at the top of every page */
function brand(pen: Pen): void {
  const top = HIGH - FOOT;
  pen.fillStyle = "#fff";
  pen.fillRect(0, top, WIDE, FOOT);
  pen.save();
  pen.translate(PAD, top + 22);
  pen.scale(1.95, 1.95);
  pen.translate(-10, -8);
  for (const [colour, path] of [
    [INK, "M10 56V25a17 17 0 0 1 34 0v31z"], [YELLOW, "M15 56V25a12 12 0 0 1 24 0v31z"], [INK, "M21 26v17l14-8.5z"],
    [INK, "M39 25c0-3 0-6-2-9 9 1 18 5 18 15v31l-16-6z"], ["#ff8fab", "M42 26c0-2 0-4-.6-6 6 1.5 10 5 10 11v25.5L42 53z"], [INK, "M44.2 42a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0"],
  ] as const) {
    pen.fillStyle = colour;
    pen.fill(new Path2D(path));
  }
  pen.restore();
  pen.fillStyle = INK;
  pen.font = poster(68);
  pen.fillText(NAME, PAD + 112, top + 97);
  const site = ADDRESS.replace(/^https:\/\//, "");
  if (!site) return;
  const used = PAD + 112 + pen.measureText(NAME).width + 40;
  pen.font = `600 28px ${PLAIN}`;
  pen.textAlign = "end";
  pen.fillText(cut(pen, site, WIDE - PAD - used), WIDE - PAD, top + 95);
  pen.textAlign = "start";
}

/** all: what the visitor says about their songs, from facts(…, true). null: this browser cannot draw it */
export async function picture(all: Fact[]): Promise<File | null> {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext("2d");
  if (!pen) return null;
  await document.fonts.load(poster(100)).catch(() => { /* then the device's own bold letters */ });
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, WIDE, HIGH);
  pen.fillStyle = YELLOW;
  pen.fillRect(0, 0, WIDE, TOP);
  pen.fillStyle = INK;
  paint(pen, "My songs in numbers", PAD, 30, WIDE - 2 * PAD, TOP - 50);

  // As many names as there is room for. If one is still too many, the last row stays away: the large words must stay large.
  let rows = STREET.map((about) => about.flatMap((what) => all.filter((fact) => fact.about === what))).filter((houses) => houses.length);
  let named = 4;
  const wide = (houses: Fact[]) => (WIDE - GAP * (houses.length - 1)) / houses.length;
  const high = () => rows.map((houses) => Math.max(...houses.map((fact) => need(pen, fact, wide(houses), named))));
  const room = () => HIGH - TOP - FOOT - GAP * (rows.length + 1);
  const whole = () => high().reduce((sum, n) => sum + n, 0);
  while (rows.length > 1 && whole() > room()) {
    if (named > 1) named--;
    else rows = rows.slice(0, -1);
  }
  const more = room() / whole();
  const heights = high();
  let [y, colour] = [TOP + GAP, 0];
  rows.forEach((houses, i) => {
    const height = i < rows.length - 1 ? Math.round(heights[i]! * more) : HIGH - FOOT - GAP - y;
    houses.forEach((fact, k) => house(pen, fact, colour++, k * (wide(houses) + GAP), y, wide(houses), height, named));
    y += height + GAP;
  });
  brand(pen);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
  return blob && new File([blob], "my-songs-in-numbers.png", { type: "image/png" });
}
