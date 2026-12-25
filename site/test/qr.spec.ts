// The squares of our QR codes are those of the standard. The examples were drawn with another program, qrcodegen for Python (Project Nayuki, MIT
// licence), from the same text and with the mask that ours has chosen: any mask is right, and only how well a camera reads it differs.
// 100 more codes, of every version, were compared in the same way by hand, and read with zxing.
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { qrCode, roomFor } from "../src/qr.ts";

const HEAD = "https://listen.song-nextdoor.workers.dev/?my=along#";
const tail = (count: number) => Array.from({ length: count }, (_, i) => "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".charAt((i * i * 7 + i * 3 + 5) % 36)).join("");
const drawn = (code: boolean[][] | null) => (code ?? []).map((row) => row.map(Number).join("")).join("\n");
const short = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 24);

const SMALL = `
#######...#.#.#######
#.....#.....#.#.....#
#.###.#.#.#...#.###.#
#.###.#.....#.#.###.#
#.###.#..#.##.#.###.#
#.....#..###..#.....#
#######.#.#.#.#######
........#.#..........
###.#####.#.###...#..
...#....##.#.#.#.#.##
###.#.##.#.#....#..##
#..#.#.#...###..##...
#.#.#.#...##..##....#
........##...###.#.##
#######.#...#.....###
#.....#.#.#..#.....##
#.###.#.#.#.###.#.#.#
#.###.#..#.#.#...###.
#.###.#.##.#....#.#.#
#.....#.######.#..##.
#######.##.#..#.##.##`.trim();

describe("QR codes", () => {
  it("draws a small one square for square", () => {
    expect(drawn(qrCode("ab", tail(9), 25)).replaceAll("0", ".").replaceAll("1", "#")).toBe(SMALL);
  });
  it.each([
    [5, 78, "0add10bdf362e41e8ad0db25"], [7, 148, "6eda3c1e1301ff00bcd1b92a"], [10, 318, "15cff5622fa85a2074027480"], [14, 590, "9332f964256e4e350231f01b"],
    [18, 968, "ff6b166d3cd5be2e46ac3ea1"], [20, 1171, "a18cb665d1b878caf9a00cf8"], [25, 1775, "5e52923c30399134b989b530"],
  ])("draws a full one of version %i", (version, count, hash) => {
    expect(roomFor(HEAD, version)).toBe(count);
    const code = qrCode(HEAD, tail(count), 25);
    expect(code).toHaveLength(17 + 4 * version);
    expect(short(drawn(code))).toBe(hash);
  });
  it("takes the next version for one sign more, and none above the largest", () => {
    expect(qrCode(HEAD, tail(roomFor(HEAD, 10) + 1), 25)).toHaveLength(17 + 4 * 11);
    expect(qrCode(HEAD, tail(roomFor(HEAD, 10) + 1), 10)).toBeNull();
  });
});
