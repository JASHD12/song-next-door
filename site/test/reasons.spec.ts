// One test for every row of the table in section 7.4 of HANDOVER.md.
import { describe, expect, it } from "vitest";
import { addChart } from "../src/library.ts";
import { type Card, five } from "../src/rank.ts";
import type { Reason } from "../src/types.ts";
import { reasonText } from "../src/words.ts";
import { ROW, small } from "./small.ts";

describe("reasons", async () => {
  const lib = await small();
  const chart = (id: number, title: string, credit: string, genre: string) => ({ id, title, credit, album: `${title} - Single`, year: 2026, genre, explicit: false });
  const [ashaAgain, stranger, odia] = addChart(lib, [chart(1, "New Duet", "Zoya & Asha", "Bollywood"), chart(2, "New Pop", "Somebody", "Pop"), chart(3, "New Odia", "Someone", "Odia")]) as [number, number, number];
  const says = (row: number, reason: Reason, because: number, src: Card["src"] = "engine") => reasonText(lib, { row, reason, because, src });

  it("0: often played with", () => expect(says(ROW.otherSinger, 0, ROW.first)).toBe("Often played with First Song"));
  it("1: same film, when it is surely a film", () => expect(says(ROW.sameFilm, 1, ROW.first)).toBe("Same film: Big Film"));
  it("1: same album, when it may be an album", () => expect(says(ROW.duet, 1, ROW.sameAlbum)).toBe("Same album: Small Album"));
  it("2: also by the first singer of the earlier song who sings here too", () => {
    expect(says(ROW.duet, 2, ROW.first)).toBe("Also by Asha");
    expect(says(ROW.sameFilm, 2, ROW.first)).toBe("Also by Music Man"); // Asha is not in the second song
  });
  it("3: fans of one main singer play the other", () => expect(says(ROW.otherSinger, 3, ROW.first)).toBe("Fans of Asha also play Chand"));
  it("4: popular in the language of the song on the card", () => {
    expect(says(ROW.sameFilm, 4, -1, "popular")).toBe("Popular in Hindi");
    expect(says(ROW.tamil, 4, ROW.first)).toBe("Popular in Tamil");
  });
  it("4: only popular, when we do not know the language: never Other", () => expect(says(ROW.lonely, 4, -1, "popular")).toBe("Popular"));
  it("5: a guess says what the two songs have in common, and if that is nothing, that it is a guess", () => {
    expect(says(ROW.otherSinger, 5, ROW.first)).toBe("Also in Hindi"); // 2001 and 2010
    expect(says(ROW.duet, 5, ROW.first)).toBe("Also in Hindi, also from the 2000s");
    expect(says(ROW.tamil, 5, ROW.otherSinger)).toBe("Also from the 2010s");
    expect(says(ROW.lonely, 5, ROW.first)).toBe("Only our guess");
    expect(says(ROW.lonely, 5, -1)).toBe("Only our guess");
  });
  it("a song from the chart", () => {
    expect(says(stranger, 5, -1, "new")).toBe("Lately on Apple's India chart");
    expect(says(ashaAgain, 2, ROW.first, "new")).toBe("Lately on Apple's India chart, also by Asha");
  });
  it("a song from the chart of one language", () => {
    const [tamil] = addChart(lib, [chart(4, "New Tamil", "Nobody", "Tamil")], "ta") as [number];
    const [hindi] = addChart(lib, [chart(5, "New Hindi", "Chand", "Bollywood")], "hi") as [number];
    expect(says(tamil, 5, -1, "new")).toBe("Lately on Apple's chart of Tamil songs");
    expect(says(hindi, 2, ROW.otherSinger, "new")).toBe("Lately on Apple's chart of Bollywood songs, also by Chand");
  });
  it("a song from the chart on screen: its next songs have reasons too, and none of them says Other", () => {
    for (const row of [ashaAgain, stranger, odia]) {
      const cards = five(lib.shop, [row], [], [], 0.5);
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards) expect(reasonText(lib, card)).toMatch(/^(Same (film|album): .|Also by .|Popular( in (Hindi|Tamil))?$|Lately on Apple's (India chart|chart of (Tamil|Bollywood) songs)|Also (in (Hindi|Tamil)|from the \d{4}s)|Only our guess$)/);
    }
  });
});
