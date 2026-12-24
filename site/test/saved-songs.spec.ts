// The search inside the visitor's own lists.
import { describe, expect, it } from "vitest";
import { fits, namesOf, songs } from "../src/saved-songs.tsx";

const HO = namesOf(["Tum Hi Ho", "Aashiqui 2", "Arijit Singh"]);
const TAMIL = namesOf(["வா வாத்தி", "Vaathi", "Shweta Mohan"]);

describe("the search inside a list", () => {
  it("finds a song by title, film or singer, from any word on, in any spelling", () => {
    for (const text of ["t", "tum hi", "Hi Ho", "तुम ही", "ashiqui", "singh", "arijit s", "ARIJEET", "  tum "]) expect(fits(text)(HO), text).toBe(true);
    for (const text of ["um", "hi tum x", "shreya"]) expect(fits(text)(HO), text).toBe(false);
  });
  it("finds words from different names", () => {
    expect(fits("tum arijit")(HO)).toBe(true);
    expect(fits("tum shreya")(HO)).toBe(false);
  });
  it("finds letters that our spelling does not know, as they stand there", () => {
    expect(fits("வாத்தி")(TAMIL)).toBe(true);
    expect(fits("வாத்தி")(HO)).toBe(false);
  });
});

it("counts songs in words", () => {
  expect([0, 1, 24, 1234].map(songs)).toEqual(["0 songs", "1 song", "24 songs", "1,234 songs"]);
});
