import { describe, expect, it } from "vitest";
import { asked, bestList, chartList, filmList, languageList, type My, mended, myPage, numberOf, SHARED, singerList, songLink, songPage } from "../src/address.ts";
import { listOf, moreOf } from "../src/lists.ts";
import { ROW, small } from "./small.ts";

const at = (address: string) => asked(new URL(address, "https://x.test"));

describe("addresses", () => {
  it("a song has a page with its name for people and its number for us", () => {
    expect(songPage("Tum Hi Ho", 7)).toBe("/song/tum-hi-ho-7");
    expect(songPage("Déjà Vu (From \"50/50\")", 7)).toBe("/song/deja-vu-from-50-50-7");
    expect(songPage("आओ", 7)).toBe("/song/song-7");
    for (const address of ["/song/tum-hi-ho-7", "/song/an-old-name-7", "/song/7", songPage("99 Luftballons", 7), songLink(7)]) expect(at(address), address).toEqual({ song: 7 });
  });
  it("the link to a song of one language's chart names that language, and no other word is taken for one", () => {
    expect(songLink(7, "kn")).toBe("/?song=7&chart=kn");
    expect(at(songLink(7, "kn"))).toEqual({ song: 7, chart: "kn" });
    for (const address of ["/?song=7&chart=xx", "/?song=7&chart="]) expect(at(address), address).toEqual({ song: 7 });
    expect(at("/?chart=kn")).toBeNull();
  });
  it("nothing else is a song", () => {
    for (const address of ["/", "/song/", "/song/tum-hi-ho", "/song/7/8", "/about", "/?q=7"]) expect(at(address), address).toBeNull();
    expect(at("/?song=seven")).toEqual({ song: NaN });
  });
  it("names keep every sign on the way into an address and back", () => {
    for (const name of ["A. R. Rahman", "Kapoor & Sons (Since 1921)", "50% + 1 = #1?", "अमित"]) {
      expect(at(languageList(name))).toEqual({ language: name });
      expect(at(singerList(name))).toEqual({ singer: name });
      expect(at(filmList(name, 7))).toEqual({ film: name, of: 7 });
    }
  });
  it("the best songs of ten years, and the chart", () => {
    expect(bestList("hi", 1990)).toBe("/?best=hi-1990");
    expect(at("/?best=hi-1990")).toEqual({ best: { language: "hi", decade: 1990 } });
    for (const address of ["/?best=1990", "/?best=hi", "/?best=hi-90", "/?best=hi-1990-2", "/?best=HI-1990"]) expect(at(address), address).toEqual({ best: { language: "", decade: NaN } }); // which no list has
    expect(chartList).toBe("/?chart=india");
    expect(at(chartList)).toEqual({ chart: true });
    expect(at("/?chart=france")).toBeNull();
  });
  it("the visitor's own pages, and the overview for every word that we do not know", () => {
    const pages: My[] = ["songs", "likes", "lately", "numbers", "taste", "bring", "mix-2", "list-17"];
    for (const what of pages) expect(at(myPage(what)), what).toEqual({ my: what });
    expect(myPage("songs")).toBe("/?my=songs");
    expect(at(myPage("history"))).toEqual({ my: "history" });
    for (const word of ["other", "mix", "list-", "list-1x", "mix--1", "list-1234567890", "Likes"]) expect(at(`/?my=${word}`), word).toEqual({ my: "songs" });
    expect([numberOf("mix-2"), numberOf("list-17"), numberOf("likes")]).toEqual([2, 17, NaN]);
  });
  it("a shared list, whose songs stand behind the # and are no part of what the server gets", () => {
    expect(SHARED).toBe("/list");
    expect(at(`${SHARED}#anything`)).toEqual({ shared: true });
    for (const address of ["/list/", "/list?utm_source=chat", "/list?singer=Asha"]) expect(at(address), address).toEqual({ shared: true });
    for (const address of ["/", "/lists", "/list/x", "/List", "/?shared=list"]) expect(at(address), address).toBeNull();
  });
});

describe("a shared list whose # a program has written as %23", () => {
  it("gets its address back, without what stands behind it", () => {
    for (const address of ["/list%23a06Xyz", "/list/%23a06Xyz", "/list%23a06Xyz.", "/list%23a06Xyz%20and"]) expect(mended(address), address).toBe("/list#a06Xyz");
  });
  it("no other address is touched", () => {
    for (const address of ["/list", "/list/", "/list%23", "/list%23%3Cb%3E", "/lists%23a06", "/list/x%23a06", "/song/x%23a06", "/%23a06", "//evil.example/list%23a06"]) expect(mended(address), address).toBe("");
  });
});

describe("lists", async () => {
  const lib = await small();
  const list = (address: string) => listOf(lib, at(address) as Parameters<typeof listOf>[1]);
  it("the songs of a language, a singer or a film, best known first", () => {
    expect(list("/?language=Hindi")).toEqual({ title: "Hindi songs", rows: [0, 1, 2, 3, 4, 7, 8] });
    expect(list("/?singer=Asha")).toEqual({ title: "Songs by Asha", rows: [ROW.first, ROW.sameAlbum, ROW.duet] });
    expect(list("/?film=Big+Film&of=1002")).toEqual({ title: "Songs from Big Film", rows: [ROW.first, ROW.sameFilm] });
  });
  it("no list for what we do not have, and never for Other", () => {
    for (const address of ["/?language=Klingon", "/?language=Other", "/?singer=Nobody", "/?film=Big+Film", "/?film=Big+Film&of=1003", "/?film=Another&of=1001"]) expect(list(address), address).toBeNull();
  });
  it("names under a title lead to a list only when it has another song", () => {
    expect(moreOf(lib, ROW.first)).toEqual({ film: "/?film=Big+Film&of=1001", singers: ["/?singer=Asha", "/?singer=Music+Man"] });
    expect(moreOf(lib, ROW.otherSinger)).toEqual({ film: "", singers: ["/?singer=Chand"] });
    expect(moreOf(lib, 7)).toEqual({ film: "", singers: [""] });
    expect(moreOf(lib, ROW.lonely)).toEqual({ film: "", singers: [] });
  });
});
