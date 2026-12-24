// What can be read off the code itself: tests 24, 26 and 27 of HANDOVER-APP.md. Apple's things are only on the song page, always whole, and nothing keeps them.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";

const SRC = path.join(__dirname, "..");
/** The code of the app, without comments, and without tests and what is only there for them: test/ and the pretend phone in whole/ */
const CODE = (readdirSync(SRC, { recursive: true }) as string[])
  .map((name) => name.replaceAll(path.sep, "/"))
  .filter((name) => /\.tsx?$/.test(name) && !/\.test\.tsx?$|^(test|whole)\//.test(name))
  .map((name): [name: string, code: string] => [name, readFileSync(path.join(SRC, name), "utf8").replace(/\/\*.*?\*\//gs, "").replace(/(^|\s)\/\/.*$/gm, "")]);

/** The files that match */
const having = (what: RegExp) => CODE.filter(([, code]) => what.test(code)).map(([name]) => name).sort();
/** The song page and its cards, in one file or in several */
const SONG_PAGE = /^(pages\/song|parts\/card)[\w-]*(\/|\.tsx?$)/;

it("the scan sees the code, and no comments", () => {
  expect(having(/expo-image/)).toContain("apple/listen.tsx");
  expect(having(/Apple's own file as it is/)).toEqual([]);
  expect(CODE.length).toBeGreaterThan(30);
  // Nothing of the app takes anything from the pretend phone
  expect(having(/(from|require\(|import\()\s*["'][./]+\/whole\//)).toEqual([]);
});

it("24: cover, clip and badge are drawn on the song page and its cards alone, and only the song page asks Apple", () => {
  for (const name of having(/<(Cover|Listen)\b[^>]*\bid=/)) expect(name).toMatch(SONG_PAGE);
  for (const name of having(/\bclips\s*\.\s*want\s*\(/)) expect(name).toMatch(SONG_PAGE);
  expect(having(/\bclips\s*\.\s*start\s*\(/)).toEqual(["apple/listen.tsx"]);
  expect(having(/apple-music-badge/)).toEqual(["apple/listen.tsx"]);
  // Not even an address of Apple's pictures or sounds is written elsewhere. artworkUrl without a number is no name of Apple's: expo-audio calls the picture on the lock screen so
  for (const name of having(/mzstatic|artworkUrl\d|previewUrl|audio-ssl/)) expect(name).toMatch(/^apple\//);
});

it("26: every file with a cover also has clip, badge and courtesy line, for the same songs", () => {
  const songs = (code: string, part: string) => [...code.matchAll(new RegExp(`<${part}\\b[^>]*?\\bid=\\{([^}]*)\\}`, "g"))].map(([, id]) => id).sort();
  for (const [name, code] of CODE) expect([name, songs(code, "Cover")]).toEqual([name, songs(code, "Listen")]);
});

it("27: nothing loads ahead of a tap, nothing is kept, and no clip gets to the lock screen", () => {
  // Songs of artists who said yes may do some of this, in the folder player/. Their player and Apple's clips never meet
  for (const name of having(/downloadFirst|\bpreload\b|setActiveForLockScreen|\bprefetch|cacheDirectory|Paths\.cache/)) expect(name).not.toMatch(/^apple\/|^pages\/song|^parts\//);
  for (const [name, code] of CODE.filter(([file]) => file.startsWith("player/"))) expect([name, /apple\/(clips|parts|listen)|\bclips\s*\.\s*(track|start)\b/.test(code)]).toEqual([name, false]);
  for (const [name, code] of CODE.filter(([file]) => file.startsWith("apple/"))) {
    const images = code.match(/<Image\b[^>]*>/g) ?? [];
    expect([name, images.filter((image) => !image.includes('cachePolicy="none"') || image.includes("placeholder"))]).toEqual([name, []]);
    expect([name, /ImageBackground|useImage\b|loadAsync|cachePolicy="(?!none")/.test(code)]).toEqual([name, false]);
  }
});
