// The papers for the stores, app/store/ and RELEASES.md: every text fits into its field, promises what the app has, and names proof that is there.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import results from "../../docs/results.json";
import eas from "../eas.json";
import { LANGUAGES } from "./data.ts";
import { LINE, NAME } from "./settings.ts";

const main = path.join(__dirname, "../..");
const text = (name: string) => readFileSync(path.join(main, name), "utf8");
const PAPERS = [...readdirSync(path.join(main, "app/store")).filter((file) => file.endsWith(".md")).map((file) => `app/store/${file}`), "app/RELEASES.md"];

/** The boxes to copy that have a mark above them, such as <!-- at most 80 characters --> */
const boxes = PAPERS.flatMap((paper) => [...text(paper).matchAll(/<!-- at most (\d+) (characters|bytes)[^>]*-->\n\s*```\n([\s\S]*?)\n\s*```/g)].map(([, most, unit, words]) =>
  ({ paper, most: Number(most), size: unit === "bytes" ? Buffer.byteLength(words ?? "") : (words ?? "").length, words: words ?? "" })));
const descriptions = boxes.filter(({ words }) => words.startsWith(LINE));

it("every text fits into its field", () => {
  expect(boxes.map(({ paper }) => path.basename(paper)).sort()).toEqual([
    ...Array(3).fill("android.md"), ...Array(4).fill("ios.md"), ...Array(2).fill("release.md"), ...Array(4).fill("review-notes.md"),
  ]);
  expect(boxes.filter(({ size, most }) => size > most || size < most / 10)).toEqual([]);
  expect(boxes.filter(({ words }) => words === NAME)).toHaveLength(1);
  // The last cell of the five pictures is their alt text, the one before it the line above them, which pictures.cjs reads
  const pictures = [...text("app/store/pictures.md").matchAll(/^\| \d \|[^|]*\| `([^`]+)` \| ([^|]+) \|$/gm)].map(([, line, alt]) => ({ line: line ?? "", alt: alt ?? "" }));
  expect(pictures).toHaveLength(5);
  expect(pictures.filter(({ line, alt }) => line.length > 45 || alt.length > 140)).toEqual([]);
});

it("what listeners read names no other company, and nothing that a store refuses", () => {
  const forListeners = boxes.filter(({ paper }) => !paper.endsWith("review-notes.md"));
  // Dashes and emojis too: neither is our style, and Google refuses the second
  const words = /spotify|youtube|jiosaavn|gaana|amazon|apple|itunes|google|liked songs|\bfree\b|\bbest app\b|\btop\b|#1|https?:|[–—]|\p{Extended_Pictographic}/iu;
  expect(forListeners.filter((box) => words.test(box.words))).toEqual([]);
  expect(forListeners.filter(({ paper, words: said }) => paper.endsWith("ios.md") && /android|play store/i.test(said))).toEqual([]);
});

it("both descriptions say the same, with the languages of the app and measured numbers", () => {
  expect(descriptions).toHaveLength(2);
  expect(descriptions[0]?.words.toLowerCase()).toBe(descriptions[1]?.words.toLowerCase());
  const said = descriptions[0]?.words ?? "";
  const names = LANGUAGES.filter(([code]) => code !== "wo").map(([, name]) => name); // international songs are no language, and have a sentence of their own
  expect(said).toContain(`\n${names.slice(0, -1).join(", ")} and ${names.at(-1)}. And international songs.`);
  const { data: { plays, listeners }, international } = results;
  const [ours, foreign] = [plays, international.plays].map((n) => (n / 1e6).toFixed(1));
  expect(said).toContain(`${ours} million plays of Indian songs and ${foreign} million of international ones, by ${listeners.toLocaleString("en-US")} people`);
  // No other number may come in without a place that proves it: 180 days is in worker/src/chart.ts
  expect(said.match(/\d[\d.,]*/g)?.map((number) => number.replace(/[.,]$/, ""))).toEqual([ours, foreign, listeners.toLocaleString("en-US"), "180"]);
  const server = text("worker/src/chart.ts");
  expect(server).toContain("KEEP_TAPS = 180 * DAY");
  expect(server).toContain('"DELETE FROM events WHERE at < ?").bind(now - KEEP_TAPS)');
});

it("the notes for Apple name everything that the website can change", () => {
  const notes = boxes.filter(({ paper, most }) => paper.endsWith("review-notes.md") && most !== 500);
  expect(notes.filter(({ words }) => /nothing else can be changed/i.test(words))).toEqual([]);
  const first = notes.find(({ most }) => most === 4000)?.words ?? "";
  for (const loaded of ["/app.json", "a newer song list", "lists of next songs", "new songs of Apple's India chart"]) expect(first).toContain(loaded);
});

it("every file that the papers name as proof is there", () => {
  const named = PAPERS.flatMap((paper) => [...text(paper).matchAll(/`((?:app|site|worker|docs|check|tools)\/[\w./()[\],+-]*|HANDOVER[\w-]*\.md)`/g)].map(([, file]) => file ?? ""));
  expect(named.length).toBeGreaterThan(50);
  expect([...new Set(named)].filter((file) => !existsSync(path.join(main, file)))).toEqual([]);
});

it("the table of uploads can be read, and Expo takes its numbers from app.config.ts", () => {
  const rows = text("app/RELEASES.md").split("\n").filter((line) => /^\| ?\d/.test(line));
  expect(rows.filter((row) => !/^\| \d{4}-\d\d-\d\d \| (Android|iPhone) \| \d+ \| \d+\.\d+\.\d+ \|/.test(row))).toEqual([]);
  expect(eas.cli.appVersionSource).toBe("local");
});
