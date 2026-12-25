// What a card says about its reason, and what a tap on it explains
import { describe, expect, it } from "vitest";
import { addChart } from "../src/library.ts";
import type { Card } from "../src/rank.ts";
import type { Reason } from "../src/types.ts";
import { explained } from "../src/explain.ts";
import { cardReason } from "../src/why.ts";
import { factsOf, nextFacts } from "../src/words.ts";
import { ROW, small } from "./small.ts";

describe("the reason on a card", async () => {
  const lib = await small();
  const [fresh] = addChart(lib, [{ id: 1, title: "New Duet", credit: "Zoya & Asha", album: "New Duet - Single", year: 2026, genre: "Bollywood", explicit: false }]) as [number];
  const card = (row: number, reason: Reason, because: number, src: Card["src"] = "engine"): Card => ({ row, reason, because, src });
  const [NO, YES] = [() => false, () => true];
  const both = (c: Card, here: number, liked = NO) => [cardReason(lib, c, here, liked), explained(lib, c, here, liked)];

  it("about the song on screen: as in section 7.4, and a tap says what it means and where we know it from", () => {
    expect(both(card(ROW.otherSinger, 0, ROW.first), ROW.first)).toEqual(["Often played with First Song", "At least three listeners who share their music history in public played this song and “First Song” close together."]);
    expect(both(card(ROW.sameFilm, 1, ROW.first), ROW.first)).toEqual(["Same film: Big Film", "This song and “First Song” are both from the film Big Film."]);
    expect(both(card(ROW.duet, 2, ROW.first), ROW.first)).toEqual(["Also by Asha", "Asha is named on this song and on “First Song”."]);
    expect(both(card(ROW.otherSinger, 3, ROW.first), ROW.first)).toEqual(["Fans of Asha also play Chand", "At least five listeners who share their music history in public play both Asha and Chand."]);
    expect(both(card(ROW.sameFilm, 4, -1, "popular"), ROW.first)).toEqual(["Popular in Hindi", "One of the best-known Hindi songs among the listeners who share their music history in public."]);
  });
  it("about a song that the visitor liked: it says so", () => {
    expect(cardReason(lib, card(ROW.otherSinger, 0, ROW.first), ROW.tamil, YES)).toBe("You liked First Song. Often played with it");
    expect(cardReason(lib, card(ROW.duet, 2, ROW.first), ROW.tamil, YES)).toBe("You liked First Song. Also by Asha");
    // On its own page that needs no words
    expect(cardReason(lib, card(ROW.duet, 2, ROW.first), ROW.first, YES)).toBe("Also by Asha");
    expect(cardReason(lib, card(ROW.sameFilm, 4, ROW.first), ROW.tamil, YES)).toBe("Popular in Hindi");
  });
  it("about an earlier song of the visit: it names that song, for the one on screen has nothing to do with it", () => {
    const [says, more] = both(card(ROW.duet, 2, ROW.first), ROW.tamil);
    expect([says, more]).toEqual(["Also by Asha, like First Song", "Asha is named on this song and on “First Song”. “First Song” is one of your last songs."]);
    expect(cardReason(lib, card(ROW.sameFilm, 1, ROW.first), ROW.tamil, NO)).toBe("Same film as First Song");
    expect(cardReason(lib, card(ROW.duet, 1, ROW.sameAlbum), ROW.tamil, NO)).toBe("Same album as Album Song");
    expect(cardReason(lib, card(ROW.otherSinger, 5, ROW.first), ROW.tamil, NO)).toBe("In Hindi, like First Song");
    expect(cardReason(lib, card(ROW.tamil, 5, ROW.otherSinger), ROW.first, NO)).toBe("From the 2010s, like Other Song");
  });
  it("a guess says that it is one, and what the two songs have in common", () => {
    const few = "Too few listeners who share their music history in public played this song and “First Song” together for us to be sure.";
    expect(both(card(ROW.duet, 5, ROW.first), ROW.first)).toEqual(["Also in Hindi, also from the 2000s", `${few} Both are in Hindi and from the 2000s.`]);
    expect(both(card(ROW.lonely, 5, ROW.first), ROW.first)).toEqual(["Only our guess", `${few} So this is only a guess.`]);
  });
  it("a song from Apple's chart", () => {
    expect(both(card(fresh, 2, ROW.first, "new"), ROW.first)).toEqual([
      "Lately on Apple's India chart, also by Asha",
      "This song was on Apple's India chart lately, and Asha is named on it and on “First Song”. We do not know yet which songs people play with it.",
    ]);
  });
  it("whoever is named in the reason is named on the card too, beside the main singer", () => {
    const facts = factsOf(lib, ROW.duet); // by Bela and Asha
    const here = factsOf(lib, ROW.tamil);
    expect(nextFacts(facts, here, "Also by Asha")).toEqual(["Small Album", "Bela, Asha", "2005", "Hindi"]);
    expect(nextFacts(facts, here, "Also by Asha, like First Song")).toContain("Bela, Asha");
    expect(nextFacts(facts, here, "You liked First Song. Also by Asha")).toContain("Bela, Asha");
    expect(nextFacts(facts, here, "Lately on Apple's India chart, also by Asha")).toContain("Bela, Asha");
    for (const reason of ["Also by Bela", "Often played with Asha", "Fans of Asha also play Bela"]) expect(nextFacts(facts, here, reason), reason).toContain("Bela");
  });
});
