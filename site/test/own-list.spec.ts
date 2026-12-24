// The names of the visitor's own lists. What happens on their pages is a matter for browser test 36.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listName, LONGEST } from "../src/add-to-list.tsx";
import { nameSign } from "../src/own-list.tsx";

describe("the name of a list", () => {
  it("loses its spaces, and stays as it was typed otherwise", () => {
    expect(listName("  Road \t trip\n", [])).toBe("Road trip");
    for (const name of ["<b>Loud</b> & \"quiet\"", "காதல் பாடல்கள்", "اردو گانے", "🚗 2026", "7"]) expect(listName(name, [])).toBe(name);
  });
  it("is \"My list\" when nothing was typed that anybody can see", () => {
    for (const nothing of ["", "   ", "\u200b\u2060", "\u202e", "\0"]) expect(listName(nothing, []), JSON.stringify(nothing)).toBe("My list");
  });
  it("gets a number when another list has it already", () => {
    expect(listName("", ["My list"])).toBe("My list 2");
    expect(listName("Road trip", ["Road trip 2", "Road trip", "Road trip 3"])).toBe("Road trip 4");
    expect(listName(" Road  trip ", ["Road trip"])).toBe("Road trip 2");
    expect(listName("Cafe\u0301", ["Caf\u00e9"])).toBe("Caf\u00e9 2"); // written with other signs, but it looks the same
    expect(listName("road trip", ["Road trip"])).toBe("road trip");
  });
  it("has 80 letters at most, also with its number, and never ends inside a letter", () => {
    const long = "a".repeat(200);
    expect(listName(long, [])).toBe("a".repeat(LONGEST));
    const names: string[] = [];
    for (let i = 0; i < 12; i++) names.push(listName(long, names));
    expect(new Set(names).size).toBe(12);
    expect(Math.max(...names.map((name) => name.length))).toBe(LONGEST);
    // A family of three is one small picture made of eight signs, "நி" one letter made of two.
    expect(listName(`${"a".repeat(75)}👨‍👩‍👧`, [])).toBe("a".repeat(75));
    expect(listName(`${"a".repeat(79)}நி`, [])).toBe("a".repeat(79));
    expect(listName(`${"a".repeat(78)}நி`, [])).toBe(`${"a".repeat(78)}நி`);
    expect(listName(`${"a".repeat(79)} b`, [])).toBe("a".repeat(79));
  });
  it("stays the same when it goes through here again", () => {
    for (const name of ["  x  y ", "", "\u202eabc", `${"ab ".repeat(50)}`, "👨‍👩‍👧".repeat(30)]) expect(listName(listName(name, []), [])).toBe(listName(name, []));
  });
  it("can be painted at every length: the style sheet knows its size", () => {
    const css = readFileSync(new URL("../src/style.css", import.meta.url), "utf8");
    for (const letter of ["a", "W", "i", "த", "👨‍👩‍👧", "ab "]) for (let n = 1; n <= LONGEST; n++) {
      const [width, size] = nameSign(listName(letter.repeat(n), [])).split(" ");
      expect(css, `${letter} ${n} times`).toContain(`.${width} {`);
      expect(css, `${letter} ${n} times`).toContain(`.${size}{`);
    }
  });
});
