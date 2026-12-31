// In which language does the help card come when our server has asked for it? By the letters and the usual small words of the wish. It decides nothing else.
import type { Tongue } from "./danger.ts";

/** Hindi words in Latin letters that are no English ones. "main", "to", "me", "is", "the", "are" are both, so they are not here */
const HINGLISH = /(?<![\p{L}\p{M}])(?:hai|hain|hoon|hun|nahi|nahin|nhi|mujhe|muje|mujhko|mera|meri|mere|kya|kyun|kyu|kuch|kuchh|koi|sab|sabko|ab|bas|aur|gaana|gaane|gana|gane|geet|ka|ki|ke|ko|se|mein|par|wala|wale|wali|raha|rahi|rahe|gaya|gayi|karna|karta|karti|chahiye|chahta|chahti|suna|sunao|sunna|lagao|zindagi|jeena|jeene|dil|mann|yaar|aaj|kal|raat|liye|khud|apni|apna|tha|thi|hota|hoti|jaana|jana|bina|ek|phir|hua|hui|kaash|ne|na|pe|apne|haath|thoda|dunga|dungi|loon|lun|lagta|lagti|sakta|sakti)(?![\p{L}\p{M}])/giu;
export function tongueOf(wish: string): Tongue {
  if (/[\u0900-\u097f]/.test(wish)) return "hi";
  const found = wish.match(HINGLISH)?.length ?? 0, words = wish.trim().split(/\s+/).length;
  // "Songs from Dil Chahta Hai" is English, and a wish of two words with one of them is not
  return found >= 3 || found / words >= 0.34 ? "hi-Latn" : "en";
}
