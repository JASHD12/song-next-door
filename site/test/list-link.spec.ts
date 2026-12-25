// A shared list arrives as it was sent, or not at all. Browser test 37 in e2e/more/wshare.cjs shows the same with two visitors.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { asked } from "../src/address.ts";
import { inTurns, listLink, readLink, SHARES } from "../src/list-link.ts";
import type { SongFile } from "../src/types.ts";

const data = new URL("../public/data/", import.meta.url);
const version = readdirSync(data).find((name) => !name.includes("."));
const { songs } = JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile;
const ALL = songs.map(([id]) => id);

/** The same numbers in every run */
let seed = 1;
const random = (below: number) => {
  seed = (seed * 48_271) % 2_147_483_647;
  return seed % below;
};
/** So many of them, in any order */
const draw = <T>(all: T[], count: number): T[] => {
  const left = [...all];
  return Array.from({ length: count }, () => {
    const [one] = left.splice(random(left.length), 1, left.at(-1) as T);
    left.pop();
    return one as T;
  });
};

const linkOf = (name: string, ids: number[]) => listLink({ name, songs: ids.map((id) => ({ id })) });
const hashOf = (link: string) => new URL(link, "https://x.test").hash;
/** What a friend gets */
const sent = (name: string, ids: number[]) => {
  const list = readLink(hashOf(linkOf(name, ids)));
  return list && { name: list.name, ids: list.songs.map((song) => song.id) };
};

const LETTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
/** Puts the right check sum behind a link that listLink would never write. Worked out in another way than there. */
const signed = (text: string) => {
  let left = [...text].reduce((n, letter) => n * 62n + BigInt(LETTERS.indexOf(letter)), 0n) % 14_776_331n;
  let sum = "";
  for (let i = 0; i < 4; i++, left /= 62n) sum = LETTERS.charAt(Number(left % 62n)) + sum;
  return `#${text}${sum}`;
};
const group = (n: number) => { let text = ""; for (let i = 0; i < 6; i++, n = Math.floor(n / 62)) text = LETTERS.charAt(n % 62) + text; return text; };

describe("a list in a link", () => {
  it("has the same songs in the same order for a friend, whatever the order is", () => {
    const lists = Array.from({ length: 200 }, () => draw(ALL, SHARES));
    const [some = []] = lists;
    const numbers = (a: number, b: number) => a - b;
    lists.push([...some].sort(numbers), [...some].sort(numbers).reverse(), ALL.slice(0, SHARES), ALL.slice(-SHARES), [1, 56_800_235_583, 2]);
    for (const ids of lists) expect(sent("Road trip", ids)).toEqual({ name: "Road trip", ids });
    for (let n = 1; n < 20; n++) expect(sent("", some.slice(0, n))).toEqual({ name: "", ids: some.slice(0, n) });
  });

  it("keeps names in every alphabet, with emoji and with signs that mean something in a page or an address", () => {
    const names = [
      "Road trip", "x", "🎉", "Diwali 🪔🪔", "👨‍👩‍👧‍👦 songs", "காதல் பாடல்கள்", "शादी की रात", "میرے گانے", "ਪੰਜਾਬੀ ਗੀਤ", "മഴ", 'She said "yes"', "Mum's & Dad's",
      "<img src=x onerror=alert(1)>", "</script><b>", "50% #1 ? & = + / \\", "a.b-c_d~e*f", "0", "aaaa", "🎶".repeat(80), "क".repeat(80),
    ];
    for (const name of names) expect(sent(name, [7, 5, 6]), name).toEqual({ name, ids: [7, 5, 6] });
  });

  it("stands behind the #, so the part that a server gets says nothing, and has only signs that every chat takes for a part of the link", () => {
    const { pathname, search, hash } = new URL(linkOf("A name 🎉", ALL.slice(0, 50)), "https://x.test");
    expect(pathname + search).toBe("/list");
    expect(asked({ pathname, search })).toEqual({ shared: true });
    expect(hash).toMatch(/^#[0-9A-Za-z]+$/);
  });

  it("names the languages of Apple's charts that songs of it are from, each once, and every other list stays as it was", () => {
    const songs = [{ id: 5 }, { id: 6, chart: "kn" }, { id: 7, chart: "ta" }, { id: 8, chart: "kn" }];
    const link = listLink({ name: "Rain 🎉", songs });
    expect(readLink(hashOf(link))).toMatchObject({ name: "Rain 🎉", charts: ["kn", "ta"], songs: [{ id: 5 }, { id: 6 }, { id: 7 }, { id: 8 }] });
    expect(hashOf(link)).toMatch(/^#b[0-9A-Za-z]+$/);
    expect(readLink(hashOf(linkOf("Rain", [5, 6])))).not.toHaveProperty("charts");
    expect(hashOf(linkOf("Rain", [5, 6]))).toMatch(/^#a/); // an older page or app can still read it
    // Only of the songs that are in the link, and nothing that is no language
    const many = [...ALL.slice(0, SHARES).map((id) => ({ id })), { id: 1, chart: "kn" }];
    expect(readLink(hashOf(listLink({ name: "", songs: many })))).not.toHaveProperty("charts");
    expect(readLink(hashOf(listLink({ name: "", songs: [{ id: 5, chart: "<b>" }, { id: 6, chart: "" }] })))).not.toHaveProperty("charts");
    // A changed letter, a missing one, and languages that listLink would not write like this
    const text = hashOf(link).slice(1);
    for (let i = 0; i < text.length; i++) {
      expect(readLink(`#${text.slice(0, i)}${text[i] === "x" ? "y" : "x"}${text.slice(i + 1)}`), `letter ${i}`).toBeNull();
      expect(readLink(`#${text.slice(0, i)}${text.slice(i + 1)}`), `without letter ${i}`).toBeNull();
    }
    const code = (two: string) => group(two.charCodeAt(0) * 65536 + two.charCodeAt(1));
    expect(readLink(signed(`b100${code("kn")}${group(5)}`))).toMatchObject({ name: "", charts: ["kn"], songs: [{ id: 5 }] });
    for (const wrong of [`b000${group(5)}`, `b200${code("kn")}${code("kn")}${group(5)}`, `b100${code("K<")}${group(5)}`, `b100${group(0)}${group(5)}`, `b100${code("kn")}`, `b900${code("kn")}${group(5)}`]) expect(readLink(signed(wrong)), wrong).toBeNull();
  });

  it("is short: 200 songs in clearly less than 2,000 letters, 20 in about 150", () => {
    const site = "https://song-next-door.somebody.workers.dev";
    expect((site + linkOf("Songs for the long way", ALL.slice(-SHARES))).length).toBeLessThan(1350);
    expect((site + linkOf("🎶".repeat(90), ALL.slice(-SHARES))).length).toBeLessThan(1750);
    expect(linkOf("Rain", ALL.slice(0, 20)).length).toBeLessThan(155);
  });

  it("is always written in the same way, because the links of today must open tomorrow", () => {
    const link = "/list#a0600MY2D00SsAA008q6G008nat00UWSM00SK2K1Adhoh1meLtQVwHe";
    expect(linkOf("Rain ☔ song", [1073359419, 1635014240])).toBe(link);
    expect(readLink(hashOf(link))).toEqual({ name: "Rain ☔ song", songs: [1073359419, 1635014240].map((id) => ({ id, title: "", singer: "", at: 0 })) });
  });

  it("holds the first 200 songs of more, each song once, and nothing that is no number of a song", () => {
    expect(sent("", ALL.slice(0, 201))?.ids).toEqual(ALL.slice(0, 200));
    expect(sent("", [5, 7, 5, 7, 6])?.ids).toEqual([5, 7, 6]);
    expect(sent("", [NaN, 0, -1, 1.5, 62 ** 6, Infinity, 3])?.ids).toEqual([3]);
  });

  it("has a name in one line, at most 80 letters long, that cannot turn round the text beside it", () => {
    expect(sent(`  My\n\tsongs \u0000 `, [1])?.name).toBe("My songs");
    expect(sent("a\u202Eb\u2066c", [1])?.name).toBe("a b c");
    expect(sent("half \ud83c a letter", [1])?.name).toBe("half   a letter");
    expect(sent("🎶".repeat(81), [1])?.name).toBe("🎶".repeat(80));
    expect(sent(`${"a".repeat(79)} b`, [1])?.name).toBe("a".repeat(79));
    expect(sent(" \n ", [1])?.name).toBe("");
  });
});

describe("a link that was not ours, or is not whole", () => {
  const short = hashOf(linkOf("Rain", [1073359419, 1635014240, 24073947]));
  const long = hashOf(linkOf("Songs 🎉", draw(ALL, SHARES)));
  const change = (link: string, at: number, sign: string) => link.slice(0, at) + sign + link.slice(at + 1);

  it("one wrong letter is always noticed", () => {
    for (let at = 1; at < short.length; at++) {
      for (const sign of `${LETTERS}-_.~%#&= é🎉`) if (sign !== short[at]) expect(readLink(change(short, at, sign)), `${sign} at ${at}`).toBeNull();
    }
    for (let i = 0; i < 1000; i++) {
      const [at, sign] = [1 + random(long.length - 1), LETTERS.charAt(random(62))];
      if (sign !== long[at]) expect(readLink(change(long, at, sign)), `${sign} at ${at}`).toBeNull();
    }
  });

  it("so are two letters that have changed places, in any distance", () => {
    const swap = (link: string, a: number, b: number) => change(change(link, a, link.charAt(b)), b, link.charAt(a));
    for (let a = 1; a < short.length; a++) for (let b = 1; b < a; b++) if (short[a] !== short[b]) expect(readLink(swap(short, a, b)), `${a} and ${b}`).toBeNull();
    for (let i = 0; i < 500; i++) {
      const [a, b] = [1 + random(long.length - 1), 1 + random(long.length - 1)];
      if (long[a] !== long[b]) expect(readLink(swap(long, a, b)), `${a} and ${b}`).toBeNull();
    }
  });

  it("so is a link that was cut, has lost a letter or a song, or has one more", () => {
    for (const link of [short, long]) {
      for (let at = 0; at < link.length; at += link === short ? 1 : 7) {
        expect(readLink(link.slice(0, at)), `cut at ${at}`).toBeNull();
        expect(readLink(`#${link.slice(at + 2)}`), `begins at ${at}`).toBeNull();
        if (at) expect(readLink(change(link, at, "")), `without ${at}`).toBeNull();
        if (at) expect(readLink(link.slice(0, at) + link.slice(at + 6)), `a song less at ${at}`).toBeNull();
        expect(readLink(`${link.slice(0, at + 1)}k${link.slice(at + 1)}`), `one more at ${at}`).toBeNull();
      }
      expect(readLink(link + link.slice(1))).toBeNull();
      expect(readLink(link.toLowerCase())).toBeNull();
      expect(readLink(link.toUpperCase())).toBeNull();
    }
  });

  it("so is anything else that may stand behind a #", () => {
    for (const hash of ["", "#", "#a", "#a0", "#title", "#a000000", "#a000000000000", "#/list", "#%F0%9F%8E%89", "#🎉", `#${"a".repeat(100_000)}`]) expect(readLink(hash), hash.slice(0, 40)).toBeNull();
  });

  it("a right check sum does not help a link that we would never write", () => {
    const [one, two] = [group(1073359419), group(1635014240)];
    const letters = (text: string) => (text.match(/[^]{1,2}/g) ?? []).map((two) => group(two.charCodeAt(0) * 65536 + (two.charCodeAt(1) || 0))).join("");
    expect(readLink(signed(`a00${one}${two}`))?.songs.map((song) => song.id)).toEqual([1073359419, 1635014240]);
    expect(readLink(signed(`a02${letters("Rain")}${one}`))?.name).toBe("Rain");
    const wrong = {
      "no songs": "a00",
      "a name without songs": `a01${letters("Hi")}`,
      "another way of writing": `b00${one}`,
      "the same song twice": `a00${one}${two}${one}`,
      "a song without a number": `a00${one}${group(0)}`,
      "201 songs": `a00${ALL.slice(0, 201).map(group).join("")}`,
      "a part of a song": `a00${one}${two.slice(1)}`,
      "a name of 81 letters": `a0${LETTERS.charAt(41)}${letters("a".repeat(81))}${one}`,
      "a name longer than the link": `a09${one}${two}`,
      "a name with a line break": `a02${letters("a\nbc")}${one}`,
      "a name that turns round the text": `a02${letters("a\u202Ebc")}${one}`,
      "a name with half a letter": `a02${letters("a\ud83cbc")}${one}`,
      "a name with spaces around it": `a02${letters(" ab ")}${one}`,
      "a name with room left over": `a02${letters("ab")}${group(0)}${one}`,
      "a number that is no two letters": `a01${group(62 ** 6 - 1)}${one}`,
    };
    for (const [what, text] of Object.entries(wrong)) expect(readLink(signed(text)), what).toBeNull();
  });

  it("what somebody wrote behind the link, such as a full stop, does no harm", () => {
    for (const after of [".", ")", ", look!", "\"", "&utm_source=chat", "%20", "…", " 🎉"]) expect(readLink(short + after)?.name, after).toBe("Rain");
    expect(readLink(short.slice(1))?.name).toBe("Rain");
  });
});

describe("a shared list and the visitor's own songs in turns", () => {
  it("begins with what both have, in the friend's order, and goes on in turns", () => {
    expect(inTurns([1, 2, 3, 4], [9, 3, 8, 1, 7])).toEqual({ both: [1, 3], all: [1, 3, 2, 9, 4, 8, 7] });
    expect(inTurns([1, 2, 3], [9])).toEqual({ both: [], all: [1, 9, 2, 3] });
  });

  it("loses no song of the friend, has each song once, and takes no more of the second list than the first one has", () => {
    for (let i = 0; i < 200; i++) {
      const [theirs, mine] = [draw(ALL.slice(0, 60), 1 + random(30)), draw(ALL.slice(0, 60), random(50))];
      const { both, all } = inTurns(theirs, mine);
      expect(new Set(all).size).toBe(all.length);
      expect(theirs.every((id) => all.includes(id))).toBe(true);
      expect(all.slice(0, both.length)).toEqual(theirs.filter((id) => mine.includes(id)));
      expect(all.length).toBeLessThanOrEqual(2 * theirs.length);
      // Each side keeps its own order.
      const rest = all.slice(both.length);
      expect(rest.filter((id) => theirs.includes(id))).toEqual(theirs.filter((id) => !mine.includes(id)));
      expect(rest.filter((id) => !theirs.includes(id))).toEqual(mine.filter((id) => !theirs.includes(id)).slice(0, theirs.length));
    }
  });

  it("is the list itself when the visitor likes all of it, or nothing", () => {
    expect(inTurns([1, 2], [])).toEqual({ both: [], all: [1, 2] });
    expect(inTurns([1, 2], [2, 1])).toEqual({ both: [1, 2], all: [1, 2] });
  });
});
