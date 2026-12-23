// One form for every spelling. The same rules as engine/nextsong/search.py; check/fold.json keeps both equal.

// Hindi letters to one Latin sound each. The silent sign and dots vanish.
const HINDI: Record<string, string> = {
  "अ": "a", "आ": "a", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u", "ऋ": "ri", "ए": "e", "ऐ": "e", "ओ": "o", "औ": "o", "ऑ": "o",
  "ा": "a", "ि": "i", "ी": "i", "ु": "u", "ू": "u", "ृ": "ri", "े": "e", "ै": "e", "ो": "o", "ौ": "o", "ॉ": "o",
  "ं": "n", "ँ": "n", "ः": "", "्": "", "़": "",
  "क": "k", "ख": "k", "ग": "g", "घ": "g", "ङ": "n", "च": "c", "छ": "c", "ज": "j", "झ": "j", "ञ": "n",
  "ट": "t", "ठ": "t", "ड": "d", "ढ": "d", "ण": "n", "त": "t", "थ": "t", "द": "d", "ध": "d", "न": "n",
  "प": "p", "फ": "f", "ब": "b", "भ": "b", "म": "m", "य": "y", "र": "r", "ल": "l", "ळ": "l", "व": "v",
  "श": "s", "ष": "s", "स": "s", "ह": "h",
};
// Latin spellings of one sound, applied one after the other. Consonants first: "पहला" is p-h, not an English "ph".
const CONSONANTS = [
  ["chh", "c"], ["ch", "c"], ["sh", "s"], ["ph", "f"], ["th", "t"], ["dh", "d"], ["bh", "b"], ["kh", "k"],
  ["gh", "g"], ["jh", "j"], ["w", "v"], ["z", "j"], ["x", "ks"], ["q", "k"], ["ck", "k"],
] as const;
const VOWELS = [
  ["ee", "i"], ["ii", "i"], ["oo", "u"], ["uu", "u"], ["ou", "o"], ["au", "o"], ["ai", "e"], ["ei", "e"], ["ey", "e"], ["ia", "iya"],
] as const;

const PLAIN = /^[\0-\x7f]*$/;
const known = new Map<string, string>();

function foldWord(word: string): string {
  let out = word.toLowerCase();
  const plain = PLAIN.test(out);
  if (!plain) out = out.normalize("NFD");
  for (const [from, to] of CONSONANTS) out = out.replaceAll(from, to);
  if (!plain) out = Array.from(out, (c) => HINDI[c] ?? c).join("");
  for (const [from, to] of VOWELS) out = out.replaceAll(from, to);
  // Two equal letters in a row become one. Digits stay: "Track 11" is not "Track 1".
  return out.replace(/[^a-z0-9]+/g, "").replace(/([a-z])\1+/g, "$1");
}

/**
 * "Tumhi Ho", "tum hi ho" and "तुम ही हो" all become "tumhiho". Only a-z and 0-9 are left.
 * Opening the site folds about 40,000 texts made of far fewer words, so every word is worked out once and kept.
 */
export function fold(text: string): string {
  let out = "";
  for (const word of text.split(" ")) {
    let folded = known.get(word);
    if (folded === undefined) {
      if (known.size > 50_000) known.clear();
      known.set(word, (folded = foldWord(word)));
    }
    const first = folded.charAt(0);
    out += first >= "a" && out.endsWith(first) ? folded.slice(1) : folded;
  }
  return out;
}

/** The first letter, then only the consonants: vowels are where spellings differ most. */
export const bones = (folded: string): string => folded.slice(0, 1) + folded.slice(1).replace(/[aeiouyhn]/g, "");

/** Every two neighbouring letters, plus a mark for the first letter. */
export function pairsOf(folded: string): Set<string> {
  const out = new Set<string>(["^" + folded.slice(0, 1)]);
  for (let i = 0; i < folded.length - 1; i++) out.add(folded.slice(i, i + 2));
  return out;
}
