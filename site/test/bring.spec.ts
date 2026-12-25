// Lists from other apps: what we read, what we find among our own songs, and that we take no other song for the one that was meant.
import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { asLines, asTable, decoded, FITS, match, readList, readSongs } from "../src/bring.ts";
import { type Library, openLibrary } from "../src/library.ts";
import { baseTitle } from "../src/rank.ts";
import type { SongFile } from "../src/types.ts";

const data = new URL("../public/data/", import.meta.url);
const version = readdirSync(data).find((name) => !name.includes("."));
const file = JSON.parse(readFileSync(new URL(`${version}/songs.json`, data), "utf8")) as SongFile;
let lib: Library;
beforeAll(async () => { lib = await openLibrary(file); });

describe("reading a list", () => {
  const lines = (text: string) => readSongs(text).map(({ title, singer = "", film = "" }) => [title, singer, film]);

  it("reads lines as people write them", () => {
    const one = ["Tum Hi Ho", "Arijit Singh", ""];
    for (const line of [
      "Tum Hi Ho - Arijit Singh", "Tum Hi Ho – Arijit Singh", "Tum Hi Ho—Arijit Singh", "Tum Hi Ho | Arijit Singh", "Tum Hi Ho by Arijit Singh", "Tum Hi Ho, Arijit Singh", "Tum Hi Ho-Arijit Singh", "Tum Hi Ho\tArijit Singh",
      "1. Tum Hi Ho - Arijit Singh", "01) Tum Hi Ho - Arijit Singh", "12 - Tum Hi Ho - Arijit Singh", "• Tum Hi Ho - Arijit Singh", "- Tum Hi Ho - Arijit Singh",
      "Tum Hi Ho - Arijit Singh 4:22", "Tum Hi Ho - Arijit Singh (4:22)", "3. Tum Hi Ho - Arijit Singh - 04:22", "Tum Hi Ho - Arijit Singh https://example.com/a?b=c", '"Tum Hi Ho","Arijit Singh"', '"Tum Hi Ho";"Arijit Singh"', "#EXTINF:262,Tum Hi Ho - Arijit Singh",
    ]) expect(lines(line), line).toEqual([one]);
    expect(lines("Arijit Singh - Tum Hi Ho - Aashiqui 2")).toEqual([["Arijit Singh", "Tum Hi Ho", "Aashiqui 2"]]);
    expect(lines("99 Songs - Somebody\n4424 - Dhanji\n7:11 - Dhanji")).toEqual([["99 Songs", "Somebody", ""], ["4424", "Dhanji", ""], ["7:11", "Dhanji", ""]]);
    expect(lines("1 One - A\n2 Two - B\n3 Three - C")).toEqual([["One", "A", ""], ["Two", "B", ""], ["Three", "C", ""]]);
    expect(lines("\n  \n---\nhttps://example.com/list\n\r\nKesariya\r\n")).toEqual([["Kesariya", "", ""]]);
    expect(lines("#EXTM3U\n#EXTINF:262,Arijit Singh - Tum Hi Ho\n/music/a file.mp3\n")).toEqual([["Arijit Singh", "Tum Hi Ho", ""]]);
  });

  it("reads tables with a head line, whatever stands between the columns and in whichever order they are", () => {
    const two = [["Tum Hi Ho", "Arijit Singh", "Aashiqui 2"], ['The "best", one', "A, B", "Film; two"]];
    const table = (head: string[], order: number[], separator: string) => [head, ...two.map((row) => order.map((i) => row[i] ?? ""))].map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(separator)).join("\r\n");
    expect(lines(table(["Track Name", "Artist Name(s)", "Album Name"], [0, 1, 2], ","))).toEqual(two);
    expect(lines(`\ufeff${table(["title", "artist", "album"], [0, 1, 2], ";")}`)).toEqual(two);
    expect(lines(table(["Album", "Song", "Singers"], [2, 0, 1], "\t"))).toEqual(two);
    expect(lines("Track URI,Track Name,Album Name,Artist Name(s),Release Date\nx:1,Kesariya,Brahmastra,\"Pritam,Arijit Singh\",2022")).toEqual([["Kesariya", "Pritam,Arijit Singh", "Brahmastra"]]);
    expect(lines("Name\tArtist\tComposer\tAlbum\nTum Hi Ho\tArijit Singh\tMithoon\tAashiqui 2")).toEqual([["Tum Hi Ho", "Arijit Singh", "Aashiqui 2"]]);
    expect(lines("Song Title,Album Title,Artist Name 1,Artist Name 2\nJhoome Jo Pathaan,Pathaan,Arijit Singh,Sukriti Kakar")).toEqual([["Jhoome Jo Pathaan", "Arijit Singh, Sukriti Kakar", "Pathaan"]]);
    expect(lines("Title,Artist\n\"Two\nlines\",Somebody\n,Nobody\nLast,")).toEqual([["Two lines", "Somebody", ""], ["Last", "", ""]]);
    expect(lines("Title\nTum Hi Ho\nKesariya")).toEqual([["Tum Hi Ho", "", ""], ["Kesariya", "", ""]]);
  });

  it("stays within its limits, whatever comes", () => {
    expect(readSongs(Array.from({ length: 3000 }, (_, i) => `Song ${i} - A`).join("\n"))).toHaveLength(FITS.songs);
    expect(readSongs(`Title,Artist\n${"x,y\n".repeat(3000)}`)).toHaveLength(FITS.songs);
    expect(readSongs("a".repeat(5_000_000))[0]?.title).toHaveLength(200);
    for (const text of ["", " \n", "\n".repeat(1_000_000), "-".repeat(100_000), '"'.repeat(100_001), `Title,Artist\n"${"a,".repeat(400_000)}`, " - ".repeat(300_000), "1".repeat(900_000), `${" ".repeat(500_000)}x`]) {
      const from = performance.now();
      expect(readSongs(text).length).toBeLessThanOrEqual(1);
      expect(performance.now() - from).toBeLessThan(2000);
    }
    expect(lines("<script>alert(1)</script> - A\u202Eb\u0000")).toEqual([["<script>alert(1)</script>", "A b", ""]]);
  });

  it("a long run of spaces or dashes in one line costs no time", () => {
    for (const run of [" ".repeat(40_000), " \u00a0".repeat(20_000), "\t ".repeat(20_000), "-".repeat(40_000)]) {
      const from = performance.now();
      expect(readSongs(`Tum Hi Ho${run}Arijit Singh\nKesariya${" ".repeat(300)}-${" ".repeat(1500)}Arijit Singh`).at(-1)).toMatchObject({ title: "Kesariya", singer: "Arijit Singh" });
      expect(performance.now() - from).toBeLessThan(1000);
    }
  });

  it("says when there was more than it reads", () => {
    const line = (_: unknown, i: number) => `Song ${i} - A`;
    const cut = (text: string) => { const { songs, cut } = readList(text); return [songs.length, cut]; };
    expect(cut(Array.from({ length: 1000 }, line).join("\n") + "\n\n \n")).toEqual([1000, false]);
    expect(cut(Array.from({ length: 1001 }, line).join("\n"))).toEqual([1000, true]);
    expect(cut(`Title,Artist\n${"x,y\n".repeat(1000)}`)).toEqual([1000, false]);
    expect(cut(`Title,Artist\n${"x,y\n".repeat(1001)}`)).toEqual([1000, true]);
    expect(cut(`Title,Artist\n${"x,y\n".repeat(900)}${"\n".repeat(200)}x,y`)).toEqual([901, false]);
    expect(cut(`Tum Hi Ho\n${" ".repeat(FITS.bytes)}`)).toEqual([1, false]);
    expect(cut(`Tum Hi Ho\n${" ".repeat(FITS.bytes)}Kesariya`)).toEqual([1, true]);
  });

  it("opens files in the two usual ways of writing letters, and nothing that is no text", () => {
    const text = "Title\tArtist\nतुम ही हो\tArijit Singh";
    const wide = (little: boolean) => Uint8Array.from([0xfeff, ...Array.from(text, (c) => c.charCodeAt(0))].flatMap((n) => (little ? [n & 255, n >> 8] : [n >> 8, n & 255])));
    for (const bytes of [new TextEncoder().encode(text), new TextEncoder().encode(`\ufeff${text}`), wide(true), wide(false)]) expect(lines(decoded(bytes))).toEqual([["तुम ही हो", "Arijit Singh", ""]]);
    expect(decoded(Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0, 0, 0]))).toBe("");
    expect(decoded(new Uint8Array(0))).toBe("");
  });
});

describe("finding the songs", () => {
  const find = async (text: string) => (await match(lib, readSongs(text))).map(({ rows, sure }) => [sure ? "sure" : rows.length ? "unsure" : "missing", rows.map((row) => lib.shop.song(row).id)] as const);
  const first = async (text: string) => { const [found] = await find(text); return found?.[0] === "sure" ? found[1][0] : found?.[0]; };
  const [TUM_HI_HO, KESARIYA] = [1073359419, 1635014240];

  it("knows a song in the usual spellings and orders", async () => {
    for (const line of [
      "Tum Hi Ho - Arijit Singh", "Arijit Singh - Tum Hi Ho", "tumhi ho - arijit", "Tum Hi Ho (From \"Aashiqui 2\") - Arijit Singh, Mithoon", "Tum Hi Ho | Aashiqui 2 | Arijit Singh | Full Video Song", "Tum Hi Ho Arijit Singh", "Arijit Singh Tum Hi Ho", "तुम ही हो - Arijit Singh",
      "Aashiqui 2 - Tum Hi Ho - Arijit Singh", "Tum Hi Ho - Aashiqui 2", "Tum Hi Ho by Arijit Singh & Mithoon", "Tum Hi Ho - Singh, Arijit", "Tum Hi Hoo - Arjit Singh", "Tum Hi Ho (Remastered 2020) - Arijit Singh feat. Somebody Else", "Title,Artist\nTum Hi Ho,Arijit Singh",
    ]) expect(await first(line), line).toBe(TUM_HI_HO);
    expect(await find("Kesariya - Pritam\nTum Hi Ho - Arijit Singh")).toEqual([["sure", [KESARIYA]], ["sure", [TUM_HI_HO]]]);
  });

  it("asks when it is not sure: another version, another singer, or no singer at all", async () => {
    for (const line of [
      "Tum Hi Ho", "Tum Hi Ho - Somebody Else", "Tum Hi Ho (Remix) - Arijit Singh", "Tum Hi Ho Remix - Arijit Singh", "Tum Hi Ho - Lofi - Arijit Singh", "Tum Hi Ho (Cover) - Arijit Singh", "Tum Hi Ho (Live) - Arijit Singh", "Tum Hi Ho (Telugu Version) - Arijit Singh", "Tum Hi Ho (slowed + reverb) - Arijit Singh",
      "Tum Hi Ho (Karaoke) - Arijit Singh", "Tum Hi Ho (Female) - Arijit Singh", "Tum Hi Ho II - Arijit Singh", "Tum Hi Ho (Holi Special) - Arijit Singh", "Tum Hi Ho (DJ Somebody) - Arijit Singh", "Tum Hi Ho - Arijit Singh - Best of Lofi",
    ]) {
      const [[kind, ids] = []] = await find(line);
      expect([line, kind]).toEqual([line, "unsure"]);
      expect(ids, line).toContain(TUM_HI_HO);
      expect(ids?.length, line).toBeLessThanOrEqual(3);
    }
  });

  it("asks when a word begins with another letter: that is another word and no slip", async () => {
    const titled = (title: string, by: string) => file.songs.filter(([, name, , singers]) => name === title && singers.some((k) => file.singers[k] === by));
    for (const [asked, by, ours] of [["Raatein", "Mitraz", "Baatein"], ["Lagaan", "Rawal", "Magan"], ["Kisi Ki Muskurahaton Pe", "Mukesh", "Kisi Ki Muskurahaton Se"], ["Billionaire", "Yo Yo Honey Singh", "Millionaire"], ["Ale Ale", "A. R. Rahman", "Nallai Allai"]] as const) {
      const [song] = titled(ours, by);
      const few = await openLibrary({ ...file, songs: titled(ours, by) });
      const [found] = await match(few, readSongs(`${asked} - ${by}`));
      expect([asked, song !== undefined, found?.sure, found?.rows]).toEqual([asked, true, false, [0]]);
    }
    for (const line of ["Tum Hi o - Arijit Singh", "Tum iH Ho - Arijit Singh", "TumH i Ho - Arijit Singh", "Tumhi Hoo - Arijit Singh"]) expect(await first(line), line).toBe(TUM_HI_HO);
  });

  describe("several songs in one line", () => {
    const VAATHI = file.songs.find(([, title]) => title === "Vaathi Coming")![0];
    /** Each song as we read it, and which one we found */
    const read = async (text: string) => (await match(lib, readSongs(text))).map(({ asked, rows, sure }) => [asked.title, sure ? lib.shop.song(rows[0]!).id : rows.length ? "unsure" : "missing"]);
    const [T, K, V] = [["Tum Hi Ho", TUM_HI_HO], ["Kesariya", KESARIYA], ["Vaathi Coming", VAATHI]];

    it("with commas, semicolons or quotes, with singers or without, and in several such lines", async () => {
      for (const line of [
        "Tum Hi Ho - Arijit Singh, Kesariya - Arijit Singh, Vaathi Coming - Anirudh Ravichander", "Tum Hi Ho - Arijit Singh; Kesariya - Arijit Singh; Vaathi Coming", '"Tum Hi Ho - Arijit Singh", "Kesariya - Pritam", "Vaathi Coming"',
        '"Tum Hi Ho - Arijit Singh" "Kesariya - Arijit Singh" "Vaathi Coming"', "“Tum Hi Ho - Arijit Singh” “Kesariya - Arijit Singh” “Vaathi Coming”", "1. Tum Hi Ho - Arijit Singh, 2. Kesariya - Arijit Singh, 3. Vaathi Coming",
        "Tum Hi Ho, Arijit Singh, Kesariya, Arijit Singh, Vaathi Coming, Anirudh Ravichander", "Tum Hi Ho by Arijit Singh, Kesariya by Arijit Singh, Vaathi Coming",
        "Tum Hi Ho - Arijit Singh, Kesariya - Arijit Singh\nVaathi Coming",
      ]) expect([line, await read(line)]).toEqual([line, [T, K, V]]);
    });
    it("nothing gets lost: what we do not have stands there by itself", async () => {
      expect(await read("Tum Hi Ho - Arijit Singh, Xqzt Wvvk, Vaathi Coming")).toEqual([T, ["Xqzt Wvvk", "missing"], V]);
      expect(await read("Tum Hi Ho - Arijit Singh, Xqzt Wvvk, Vaathi Coming\nKesariya - Arijit Singh")).toEqual([T, ["Xqzt Wvvk", "missing"], V, K]);
      expect(await read("Xqzt Wvvk, Zzyzx Qwrt, Qqq Zzz")).toEqual([["Xqzt Wvvk", "missing"], ["Zzyzx Qwrt", "missing"], ["Qqq Zzz", "missing"]]);
      expect(await read("Tum Hi Ho - Arijit Singh, Tum Hi Ho - Arijit Singh, Vaathi Coming")).toEqual([T, T, V]);
      // A singer whom we do not know for this song is no song
      const [first] = await match(lib, readSongs("Vaathi Coming - Anirudh Ravichander, Lata Mangeshkar, Kesariya - Arijit Singh"));
      expect(first?.asked).toMatchObject({ title: "Vaathi Coming", singer: "Anirudh Ravichander, Lata Mangeshkar" });
    });
    it("a long line is read to its end, and says so if it is too long", async () => {
      const many = songs.slice(0, 200).map(({ title, singers }) => `"${title.replaceAll('"', "")} - ${singers[0]}"`).join(", ");
      expect(many.length).toBeGreaterThan(5000);
      expect((await match(lib, readSongs(many))).length).toBe(200);
      const list = readList(Array(1500).fill("Kesariya - Arijit Singh").join(", "));
      expect([list.cut, (await match(lib, list.songs)).length]).toEqual([true, FITS.songs]);
    }, 30_000);
    it("a title that holds a comma stays whole", async () => {
      const with_ = file.songs.filter(([, title]) => title.includes(","));
      expect(with_.length).toBeGreaterThan(30);
      const broken = [];
      for (const [, title, , singers] of with_) for (const line of [`${title} - ${file.singers[singers[0]!]}`, title, `${title}, ${file.singers[singers[0]!]}`]) if ((await match(lib, readSongs(line))).length !== 1) broken.push(line);
      expect(broken).toEqual([]);
    }, 60_000);
    it("a wall of commas or quotes costs no time", () => {
      for (const text of [",".repeat(900_000), 'a"'.repeat(400_000), '"a" '.repeat(200_000), "“".repeat(900_000), "a, ".repeat(300_000)]) {
        const from = performance.now();
        readSongs(text);
        expect(performance.now() - from).toBeLessThan(2000);
      }
    });
  });

  it("does not ask when there is only one song with this title, and asks when there are more", async () => {
    expect(await find("Vaathi Coming")).toEqual([["sure", [file.songs.find(([, title]) => title === "Vaathi Coming")![0]]]]);
    expect((await find("Vaathi Coming (Remix)"))[0]?.[0]).toBe("unsure");
    expect((await find("Vaathi Coming - Somebody Else"))[0]?.[0]).toBe("unsure");
    expect((await find("Tum Hi Ho"))[0]?.[0]).toBe("unsure");
  });

  it("knows a version from a name, and a live recording from an unplugged one", async () => {
    const kind = async (text: string) => (await find(text)).map(([sure]) => sure);
    // Its film is "Batla House", and that is no house mix.
    expect(await kind("O Saki Saki - Neha Kakkar\nO Saki Saki (Remix) - Neha Kakkar")).toEqual(["sure", "unsure"]);
    expect(await kind("Khamoshiyan (Unplugged) - Arijit Singh\nKhamoshiyan (Live) - Arijit Singh")).toEqual(["sure", "unsure"]);
    expect(await kind("Ishq De Fanniyar - Radio Edit - Jyotica Tangri\nIshq De Fanniyar - Radio Edit (Remix) - Jyotica Tangri")).toEqual(["sure", "unsure"]);
  });

  it("does not make up a song", async () => {
    for (const line of ["Xqzt Wvvk - Nobody", "<script>alert(1)</script>", "=SUM(A1:A9)", "Arijit Singh", "Tu Kahan Hai Meri Jaan Kal Tak - Shreya Ghoshal"]) expect(await first(line), line).not.toEqual(expect.any(Number));
    expect(await match(lib, [])).toEqual([]);
  });

  // The measurement: 500 songs of ours by chance, in ten ways in which lists are written. The numbers of 24 December 2026 stand in docs/NOTES.md.
  let seed = 1;
  const random = (below: number) => { seed = (seed * 48_271) % 2_147_483_647; return seed % below; };
  const picked = new Set<number>();
  while (picked.size < 500) picked.add(random(file.songs.length));
  const songs = [...picked].map((row) => {
    const [id = 0, title = "", film = -1, singers = []] = file.songs[row] ?? [];
    return { id, title, film: file.films[film]?.[0] ?? "", singers: singers.map((k) => file.singers[k] ?? "") };
  });
  type One = (typeof songs)[number];
  const main = ({ singers }: One) => singers[0] ?? "";
  const cell = (text: string) => `"${text.replaceAll('"', '""')}"`;
  /** Two sounds written in another way */
  const spelled = (text: string) => {
    const other: [RegExp, string][] = [[/aa/i, "a"], [/ee/i, "i"], [/oo/i, "u"], [/th/i, "t"], [/v/i, "w"], [/sh/i, "s"], [/iya/i, "ia"], [/a\b/i, "aa"], [/i\b/i, "ee"], [/z/i, "j"], [/u/i, "oo"], [/ai/i, "e"]];
    return other.filter(([from]) => from.test(text)).slice(0, 2).reduce((t, [from, to]) => t.replace(from, to), text);
  };
  /** A letter is missing, or two have changed places */
  const slipped = (text: string) => {
    if (text.length < 5) return text;
    const at = 1 + random(text.length - 3);
    return random(2) ? text.slice(0, at) + text.slice(at + 1) : text.slice(0, at) + text.charAt(at + 1) + text.charAt(at) + text.slice(at + 2);
  };
  const WAYS: Record<string, (song: One, i: number) => string> = {
    "title - singer": (s) => `${s.title} - ${main(s)}`,
    "singer – title": (s) => `${main(s)} – ${s.title}`,
    "with a number and its time": (s, i) => `${i + 1}. ${s.title} - ${s.singers.join(", ")} ${2 + (i % 5)}:${10 + (i % 50)}`,
    "with (From …)": (s) => `${s.title}${s.film && ` (From "${s.film}")`} - ${s.singers.slice(0, 2).join(" & ")}`,
    "spelled in another way": (s) => `${spelled(s.title)} - ${spelled(main(s))}`,
    "with a slip of the finger": (s) => `${slipped(s.title)} - ${main(s)}`,
    "in small letters, without signs": (s) => `${s.title.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, " ")} by ${main(s).toLowerCase()}`,
    "as a table": (s) => [s.title, s.singers.join(", "), `${s.film} (Original Motion Picture Soundtrack)`].map(cell).join(","),
    "with the film and the last singer": (s) => `${s.title} - ${s.film} - ${s.singers.at(-1) ?? ""}`,
    "as the name of a video": (s) => `${s.title} | ${s.film} | ${s.singers.join(", ")} | Official Video | 4K`,
  };
  const listOf = (way: string, all = songs) => (way === "as a table" ? "Track Name,Artist Name(s),Album Name\n" : "") + all.map((song, i) => WAYS[way]?.(song, i)).join("\n");
  async function measure(where: Library, want: (song: One, found: number) => number | null, text: string, all = songs) {
    const asked = readSongs(text);
    expect(asked).toHaveLength(all.length);
    const n = { right: 0, unsure: 0, wrong: 0, missing: 0 };
    for (const [i, { rows, sure }] of (await match(where, asked)).entries()) {
      const [row] = rows;
      const song = all[i];
      if (row === undefined) n.missing++;
      else if (!sure) n.unsure++;
      else if (song && where.shop.song(row).id === want(song, row)) n.right++;
      else {
        n.wrong++;
        if (process.env.MEASURE) console.log("wrong:", asked[i], "=>", where.shop.song(row).title, where.places.films[where.shop.song(row).film]);
      }
    }
    return n;
  }

  /** Milliseconds. These measure 5,000 lines each, which takes a busy machine longer than the usual 5 seconds */
  const SLOW = 60_000;

  it("finds nearly all of 500 songs in ten ways of writing, and takes less than 1 in 100 for another one", async () => {
    const total = { right: 0, unsure: 0, wrong: 0, missing: 0 };
    for (const way of Object.keys(WAYS)) {
      const n = await measure(lib, (song) => song.id, listOf(way));
      if (process.env.MEASURE) console.log(way, n);
      expect(n.wrong, way).toBeLessThan(5);
      expect(n.right, way).toBeGreaterThan(way.includes("slip") ? 340 : 450);
      for (const key of ["right", "unsure", "wrong", "missing"] as const) total[key] += n[key];
    }
    if (process.env.MEASURE) console.log("all", total);
    expect(total.wrong).toBeLessThan(20);
  }, SLOW);

  it("takes no other song for one that we do not have: less than 1 in 100", async () => {
    const less = await openLibrary({ ...file, songs: file.songs.filter((_, row) => !picked.has(row)) });
    for (const way of Object.keys(WAYS)) {
      const n = await measure(less, () => null, listOf(way));
      if (process.env.MEASURE) console.log("without it:", way, n);
      expect(n.wrong, way).toBeLessThan(5);
    }
  }, SLOW);

  it("takes no original for its remix, cover, live version or version in another language", async () => {
    const plain = songs.filter(({ title }) => !/mix|mashup|version|live|lo-?fi|male|unplugged|acoustic|theme|instrumental|reprise|score|intro/i.test(title));
    // The word that our own title must say as well. None for "Some Body", of whom we have nothing.
    const versions: [string, RegExp | null][] = [["(Remix)", /\bremix\b/i], ["- Lofi Flip", /\blo-?fi\b/i], ["(Live)", /\blive\b/i], ["(Nepali Version)", /\bnepali\b/i], ["(Reprise)", /\breprise\b/i], ["(Female Version)", /\bfemale\b/i],
      ["(Cover by Some Body)", null], ["(Instrumental)", /\binstrumental\b/i], ["(DJ Some Body)", null], ["(Slowed + Reverb)", /\bslowed\b/i], ["Remix", /\bremix\b/i]];
    for (const [version, word] of versions) {
      // Some of these versions are truly in our library: "Aye Khuda (Remix)". Then it is right to take that one, with the same title, the same singer and the same word.
      const truly = (song: One, row: number) => {
        const { id, title, singers } = lib.shop.song(row);
        return word?.test(title) && baseTitle(title) === baseTitle(song.title) && singers.some((k) => lib.places.singers[k] === main(song)) ? id : null;
      };
      const n = await measure(lib, truly, plain.map((song) => `${song.title} ${version} - ${main(song)}`).join("\n"), plain);
      if (process.env.MEASURE) console.log(version, n);
      // The few others stand on an album that says the same, "Muntazir (Live)" from Coke Studio, or are a remix with another name: "- Jhankar".
      expect(n.wrong, version).toBeLessThan(5);
    }
  }, SLOW);

  it("gives the page time to breathe, and 1,000 songs do not take long", async () => {
    const list = readSongs([...songs, ...songs].map((song, i) => `${song.title}${i % 2 ? "x" : ""} - ${main(song)}`).join("\n"));
    let rests = 0;
    const from = performance.now();
    expect(await match(lib, list, async () => { rests++; })).toHaveLength(1000);
    const took = performance.now() - from;
    if (process.env.MEASURE) console.log(`1,000 songs: ${Math.round(took)} milliseconds`);
    expect(rests).toBeGreaterThan(50);
    expect(took).toBeLessThan(5000); // 0.5 seconds on a quiet machine
  });
});

describe("taking a list along", () => {
  const songs = [
    { title: "Tum Hi Ho", singer: "Arijit Singh", film: "Aashiqui 2" }, { title: 'She said "no", twice', singer: "", film: "" },
    ...["=1+1", "+91", "-Track", "@home"].map((title) => ({ title, singer: "=cmd|' /C calc'!A0", film: "" })),
  ];

  it("writes one line for each song", () => {
    expect(asLines(songs.slice(0, 2))).toBe('Tum Hi Ho - Arijit Singh\nShe said "no", twice');
  });

  it("writes a table that no spreadsheet takes for formulas, and reads it again", () => {
    const table = asTable(songs);
    expect(table.startsWith('\ufeff"Title","Artist","Album"\r\n"Tum Hi Ho","Arijit Singh","Aashiqui 2"\r\n"She said ""no"", twice","",""\r\n"\'=1+1","\'=cmd|')).toBe(true);
    for (const [, begin] of table.matchAll(/(?:^|,|\n)"(.)/g)) expect("=+-@").not.toContain(begin);
    expect(readSongs(table).map(({ title, singer = "", film = "" }) => ({ title, singer, film }))).toEqual(songs);
  });
});
