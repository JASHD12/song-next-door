// Paints a title as large as its wall allows: short titles in wide letters, long ones in narrow letters.
// It counts with the known widths of the letters instead of measuring the page, because the song pages are made during the
// build, where there is no page to measure.

/** Anek Latin at weight 800: the widths of the letters from space to ~, in hundredths of their size, at three settings of the typeface. */
const LETTERS: [stretch: 125 | 100 | 75, widths: number[]][] = [
  [125, [26,32,51,73,73,100,85,26,42,42,48,66,29,45,31,64,80,46,66,68,75,72,76,66,77,76,31,31,66,67,66,64,104,84,81,73,83,74,71,84,86,34,54,79,68,101,86,87,77,87,79,73,76,85,81,110,81,78,72,39,64,39,59,57,42,67,74,61,74,68,48,67,72,32,33,70,32,109,72,71,74,74,50,62,53,72,67,98,69,67,62,42,31,42,68]],
  [100, [20,27,43,59,55,80,69,22,34,34,40,51,24,37,25,47,62,38,51,52,59,56,59,50,59,59,26,26,51,52,51,47,86,64,62,53,63,55,53,64,66,29,42,62,51,81,66,65,60,65,62,55,57,65,62,87,61,60,55,32,47,32,47,44,36,54,58,45,58,54,39,54,58,27,28,56,27,87,58,56,58,58,40,48,41,58,54,79,55,54,48,35,27,35,56]],
  [75, [14,22,35,46,36,60,53,18,26,26,33,37,20,28,20,31,45,30,35,36,43,39,42,35,42,42,20,20,37,37,37,30,68,43,43,34,45,37,35,43,47,23,28,45,34,62,50,46,43,46,44,36,38,46,44,65,42,42,37,26,31,26,34,31,31,40,43,32,43,40,29,40,44,22,22,42,22,64,44,42,43,43,30,33,29,44,40,61,40,40,34,29,22,29,43]],
];
/** Height of a line, in letter sizes. The same as in style.css */
const LINE = 0.92;
/** Leaves a little room, because browsers round */
const SAFE = 0.98;

/** The least width in which the words fit on so many lines. */
function least(words: number[], space: number, lines: number): number {
  let first = words[0] ?? 0;
  if (lines === 1) return words.reduce((sum, word) => sum + space + word);
  let best = Infinity;
  for (let i = 1; i < words.length; i++) {
    best = Math.min(best, Math.max(first, least(words.slice(i), space, lines - 1)));
    first += space + (words[i] ?? 0);
  }
  return best;
}

/**
 * The classes for a title: w<width of the letters> and s<their size, in hundredths of the wall's width>, in steps of a half.
 * room: how high the title may be, as a part of the wall's width.
 */
export function sign(title: string, room: number): string {
  let best = { filled: 0, stretch: 75, size: 0 };
  for (const [stretch, widths] of LETTERS) {
    const width = (text: string) => [...text].reduce((sum, c) => sum + (widths[c.charCodeAt(0) - 32] ?? widths[78] ?? 0), 0) / 100;
    const words = title.split(/\s+/).map(width);
    for (let lines = 1; lines <= Math.min(3, words.length); lines++) {
      const widest = least(words, width(" "), lines);
      const size = Math.min(SAFE / widest, room / lines / LINE);
      // How much of the wall is painted. One line of large letters is better than two of small ones that cover as much.
      const filled = size * widest * size * Math.sqrt(lines);
      if (filled > best.filled) best = { filled, stretch, size };
    }
  }
  return `w${best.stretch} s${Math.floor(best.size * 200) / 2}`.replace(".", "-");
}
