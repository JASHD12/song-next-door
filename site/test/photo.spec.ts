// Songs from a screenshot: what is made of the pixels and of the words that the reader finds. The reader itself runs in browser tests 129 to 129d.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { type Library, openLibrary } from "../src/library.ts";
import { clean, evenOut, looksHindi, sizeFor, songsIn, TALL, wholeTitles, withHindi, type Word } from "../src/photo.ts";
import { once } from "../src/reader/pictures.ts";
import type { SongFile } from "../src/types.ts";

/** Words of 30 pixels, one after the other. More than one space is a gap */
const line = (text: string, left: number, top: number, sure = 0.95): Word[] => {
  const words: Word[] = [];
  for (const { 0: word, index } of text.matchAll(/\S+/g)) words.push({ text: word, sure, first: !words.length, left: left + index * 15, right: left + (index + word.length) * 15, top, bottom: top + 30 });
  return words;
};
const lines = (words: Word[]) => songsIn(words).map(({ title, singer, film }) => [title, singer, film].filter(Boolean));

describe("the files of the reader", () => {
  it("are those of the projects named in LICENSES.txt", () => {
    const sums: Record<string, string> = {
      "tesseract-0.11.0.wasm.gz": "3822dc6ee83d507f2bd2f83b97a3dd5dabf3ea71a9836d951602c9054615137e", "eng-4.1.0.traineddata.gz": "7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2",
      "hin-4.1.0.traineddata.gz": "4c73ffc59d497c186b19d1e90f5d721d678ea6b2e277b719bee4e2af12271825",
    };
    const folder = new URL("../public/reader/", import.meta.url);
    const sum = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
    const files = readdirSync(folder).filter((name) => name !== "LICENSES.txt");
    expect(files.sort()).toEqual(Object.keys(sums).sort());
    const packed = files.map((name) => readFileSync(new URL(name, folder)));
    for (const [i, name] of files.entries()) expect(sum(gunzipSync(packed[i] ?? "")), name).toBe(sums[name]);
    expect(sum(readFileSync(new URL("../src/reader/engine.js", import.meta.url)))).toBe("ed6b39d775484081affa3d21bf491f705673c2a3fd616b2f7bce9020ed8eba13");
    // The gate allows 6 MB in all
    expect(packed.reduce((all, { length }) => all + length, 0)).toBeLessThan(4_000_000);
  });

  it("the worker may load nothing and send nothing, and only it may start the engine", () => {
    const [page = "", worker = ""] = readFileSync(new URL("../public/_headers", import.meta.url), "utf8").split("/assets/reading-*");
    expect(page).not.toContain("wasm-unsafe-eval");
    expect(worker).toMatch(/^\n {2}! Content-Security-Policy\n {2}Content-Security-Policy: default-src 'none'; script-src 'wasm-unsafe-eval'\n/);
  });
});

describe("the picture", () => {
  it("gets the size that the reader likes, and a very long one is cut", () => {
    expect(sizeFor(1080, 2400)).toEqual({ width: 900, height: 2000, upTo: 2400 });
    expect(sizeFor(1280, 800)).toEqual({ width: 2000, height: 1250, upTo: 800 });
    expect(sizeFor(100, 100)).toEqual({ width: 250, height: 250, upTo: 100 });
    expect(sizeFor(1000, 50_000)).toMatchObject({ width: 900, upTo: 1000 * TALL });
  });

  const [WIDE, HIGH] = [240, 240];
  const paint = (ground: number, parts: [left: number, top: number, wide: number, high: number, shade: number][]) => {
    const data = new Uint8ClampedArray(4 * WIDE * HIGH).fill(ground);
    for (const [left, top, wide, high, shade] of parts) for (let y = top; y < top + high; y++) data.fill(shade, 4 * (y * WIDE + left), 4 * (y * WIDE + left + wide));
    return data;
  };
  const at = (data: Uint8ClampedArray, x: number, y: number) => data[4 * (y * WIDE + x)] ?? -1;

  it("becomes dark on white, from dark and from light screens", () => {
    for (const [ground, ink] of [[10, 250], [250, 10], [30, 150], [255, 110]] as const) {
      const data = paint(ground, [[100, 100, 4, 20, ink]]);
      evenOut(data, WIDE, HIGH);
      expect(at(data, 101, 110), `${ink} on ${ground}`).toBeLessThan(60);
      expect(at(data, 20, 20)).toBe(255);
      expect(data[4 * 5000 + 3]).toBe(255);
    }
  });

  it("loses covers and long lines, keeps letters, and notices words whose letters are joined", () => {
    const data = paint(255, [[10, 10, 90, 90, 0], [150, 30, 4, 25, 0], [150, 150, 60, 4, 0], [155, 150, 4, 28, 0], [190, 150, 4, 28, 0]]);
    const { joined } = clean(data, WIDE, HIGH);
    expect([at(data, 50, 50), at(data, 151, 40), at(data, 160, 151)]).toEqual([255, 0, 0]);
    expect(joined).toEqual([{ left: 150, top: 150, right: 210, bottom: 178 }]);
  });
});

describe("Hindi", () => {
  const joined = [{ left: 100, top: 200, right: 200, bottom: 230 }, { left: 210, top: 200, right: 300, bottom: 230 }];
  it("is looked for only where the first reader is not sure", () => {
    expect(looksHindi(joined, line("Tum Hi Ho", 100, 100))).toBe(true);
    expect(looksHindi(joined, line("Tum Hi Ho and more", 100, 200))).toBe(false);
    expect(looksHindi(joined, line("AR sera fam", 100, 200, 0.4))).toBe(true);
    expect(looksHindi([], [])).toBe(false);
  });
  it("takes the place of what the first reader made of it, and nothing else does", () => {
    const first = [...line("Kesariya", 100, 100), ...line("AR sera", 100, 200, 0.4)];
    const text = (words: Word[]) => words.map((word) => word.text).join(" ");
    expect(text(withHindi(first, line("मेरे ढोलना", 100, 200)))).toBe("Kesariya मेरे ढोलना");
    expect(text(withHindi(first, line("मेरे ढोलना", 100, 200, 0.4)))).toBe("Kesariya AR sera");
    expect(text(withHindi(first, line("0॥ 7२", 100, 200)))).toBe("Kesariya AR sera");
  });
});

describe("songs in the words of a picture", () => {
  it("a title with its singer below it, without the time, the cover, the number and the words of the app", () => {
    expect(lines([
      ...line("9:41        4G 80%", 40, 10), ...line("Road trip", 300, 100), ...line("32 songs • 2 hr 46 min", 300, 145),
      ...line("1    Tum Hi Ho             4:22", 40, 300), ...line("Arijit Singh", 115, 340),
      ...line("2    Kesariya              4:28", 40, 420), ...line("Pritam, Arijit Singh", 115, 460),
      ...line("Home     Search     Library", 100, 1900),
    ])).toEqual([["Tum Hi Ho", "Arijit Singh"], ["Kesariya", "Pritam, Arijit Singh"]]);
  });
  it("a mark for explicit songs, the word Song, a film behind a dot that was misread, and a pipe that is an I", () => {
    expect(lines([
      ...line("Pinnak", 100, 100), ...line("@ SAMBATA « Pinnak", 100, 140),
      ...line("Battak", 100, 240), ...line("Song + Raga, Wamp * 4:25", 100, 280),
      ...line("Girl | Need You", 100, 380), ...line("Arijit Singh", 100, 420),
    ])).toEqual([["Pinnak", "SAMBATA • Pinnak"], ["Battak", "Raga, Wamp"], ["Girl I Need You", "Arijit Singh"]]);
  });
  it("a table of a laptop, with its menu beside it", () => {
    const row = (top: number, ...cells: string[]) => cells.flatMap((cell, i) => line(cell, [400, 1000, 1500, 1900][i] ?? 0, top));
    expect(lines([...line("Home", 27, 100), ...line("Library", 27, 170), ...row(200, "MVP", "Shubh", "MVP", "3:23"), ...row(290, "Dil Haareya", "Anirudh Ravichander", "Jailer 2", "5:15"), ...row(380, "Fanaa", "A. R. Rahman", "Yuva", "2:34")]))
      .toEqual([["MVP", "Shubh", "MVP"], ["Dil Haareya", "Anirudh Ravichander", "Jailer 2"], ["Fanaa", "A. R. Rahman", "Yuva"]]);
  });
  it("nothing in a picture without a list, and page code stays text", () => {
    expect(lines([])).toEqual([]);
    expect(lines([...line("Hello", 100, 100), ...line("Home   Search", 100, 900)])).toEqual([]);
    expect(lines([...line("<b>Paper</b>", 100, 100), ...line("<img src=x>", 100, 140)])).toEqual([["<b>Paper</b>", "img src=x>"]]);
  });
  it("counts a song once that stands in two pictures", () => {
    const song = { title: "Kesariya", singer: "Pritam, Arijit Singh" };
    expect(once([song, { title: "Kesariya", singer: "Pritam, Arijit Si…" }, { title: "Kesariya", singer: "Sonu Nigam" }, { title: "केसरिया", singer: "प्रीतम, अ" }])).toHaveLength(3);
  });
});

describe("titles that the app has cut off", () => {
  let lib: Library;
  beforeAll(async () => {
    const data = new URL("../public/data/", import.meta.url);
    const { version } = JSON.parse(readFileSync(new URL("version.json", data), "utf8")) as { version: string };
    lib = await openLibrary(JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile);
  });
  const whole = (title: string, singer: string) => wholeTitles(lib, [{ title, singer }])[0]?.title;
  it("are completed if one song of ours begins so and has that singer", () => {
    expect(whole("Raaz Aankhein T...", "Arijit Singh")).toBe("Raaz Aankhein Teri");
    expect(whole("Raaz Aankhein T…", "Somebody Else")).toBe("Raaz Aankhein T");
    expect(whole("Raa...", "Arijit Singh"), "too short to say").toBe("Raa");
    expect(whole("Kesariya (From \"Brahm...", "Arijit Singh")).toBe("Kesariya");
    expect(whole("Kesariya", "Arijit Singh")).toBe("Kesariya");
  });
});
