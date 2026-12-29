// The songs of a singer, a film or a language. Tests 12 and 15 of section 13 in HANDOVER-APP.md, chart songs, and how much is drawn at once.
import { beforeAll, describe, expect, it, jest } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import type { App, Key } from "../contracts.ts";
import { builtIn } from "../data.ts";
import { pageFor } from "../links.ts";
import { addChart, type Library, listOf, openLibrary, type SongFile } from "../shared.ts";
import { tapsAround } from "../test/keyboard.ts";
import { CHART_SONG, FILE, pretendApp, type PretendApp, PretendSongs, show } from "../test/pretend.tsx";
import { LIST, PANELS, WORDS } from "../texts.ts";
import { ListPage } from "./list.tsx";

const open = async (address: string, app?: PretendApp) => show(<ListPage />, address, app);
const appWith = async (lib: Library | null) => pretendApp({ songs: new PretendSongs(lib) } as Partial<App>);
/** The titles of the page: of the whole list, until "Singers next door", which has houses with titles of their own. See find/related.test.tsx */
const heads = () => {
  const all = screen.getAllByRole("header").map((head) => head.props["children"] as string);
  const end = all.findIndex((head) => / next door$/.test(head));
  return end < 0 ? all : all.slice(0, end);
};
/** The titles of the songs that are drawn, from top to bottom. Every song has a menu, and what stands above and below them has none: decades, singers next door */
const titles = () => screen.getAllByRole("button").flatMap(({ props }) => {
  const [, title] = /^More for (.+)$/s.exec(String(props["accessibilityLabel"])) ?? [];
  return title ? [title.split(", ")[0]] : [];
});

/** Lets the page wait for a song of the chart until we answer */
class LateSongs extends PretendSongs {
  asked: number[] = [];
  private answers: (() => void)[] = [];
  override async wait(id: number) {
    this.asked.push(id);
    await new Promise<void>((done) => { this.answers.push(done); });
    return this.rowOf(`a:${id}` satisfies Key);
  }
  answer() { for (const done of this.answers.splice(0)) done(); }
}
const late = async () => {
  const songs = new LateSongs(await openLibrary(structuredClone(FILE)));
  return { songs, app: await pretendApp({ songs } as Partial<App>) };
};

describe("the lists", () => {
  it("while the name of a new playlist is typed, the first tap on Save counts", async () => {
    await open("/list?singer=Asha");
    await fireEvent.press(screen.getByRole("button", { name: "More for Duet" }));
    await fireEvent.press(await screen.findByRole("button", { name: PANELS.addOf("Duet") }));
    await screen.findByLabelText(PANELS.nameOfNew);
    expect(tapsAround(PANELS.nameOfNew)).toEqual(["handled", "handled"]); // the panel, and the list below it
  });

  it("of a singer: title, how many, best known first, and a tap opens the song from the list", async () => {
    const { at } = await open("/list?singer=Asha");
    expect(heads()).toEqual(["Songs by Asha"]);
    expect(screen.getByText("3 songs, best known first")).toBeTruthy();
    expect(titles()).toEqual(["First Song", "Album Song", "Duet"]);
    await fireEvent.press(screen.getByText("Duet"));
    expect(at()).toBe("/song/1004?from=list");
  });

  it("of a film, known by its name and one of its songs", async () => {
    await open("/list?film=Big%20Film&of=1002");
    expect([heads(), titles()]).toEqual([["Songs from Big Film"], ["First Song", "Second Song"]]);
  });

  it("of a language, and of one song", async () => {
    await open("/list?language=Tamil");
    expect([heads(), titles()]).toEqual([["Tamil songs"], ["Tamil Song"]]);
    expect(screen.getByText("1 song")).toBeTruthy();
  });

  it.each([["/?singer=Asha", "Songs by Asha"], ["/?film=Big+Film&of=1001", "Songs from Big Film"], ["/?language=Hindi", "Hindi songs"]])("the website's link %s opens its list", async (link, title) => {
    await open(pageFor(link));
    expect(heads()).toEqual([title]);
  });

  it("Back is there, and every song can be reached by a screen reader with its facts", async () => {
    await open("/list?language=Hindi");
    expect(screen.getByRole("button", { name: WORDS.back })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^First Song, .*Big Film.*2001/ })).toBeTruthy();
  });
});

describe("a list that we do not have", () => {
  it.each([
    "/list", "/list?singer=Nobody", "/list?language=Klingon", "/list?language=", "/list?film=Big%20Film", "/list?film=Big%20Film&of=abc", "/list?film=Another&of=1001",
    "/list?singer=constructor", "/list?language=__proto__",
  ])("%s says so, without the words of the link, and leads to Search", async (address) => {
    const { at } = await open(address);
    expect(await screen.findByText(LIST.none)).toBeTruthy();
    expect(heads()).toEqual([LIST.title]);
    expect(screen.queryByText(/Nobody|Klingon|Another|constructor|proto/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: LIST.search }));
    expect(at()).toBe("/search?type=1");
  });

  it("waits for a song of the chart first, which may bring it", async () => {
    const { app, songs } = await late();
    await open("/list?film=New%20Film&of=2001", app);
    expect([!!screen.queryByText(WORDS.loading), screen.queryByText(LIST.none), songs.asked]).toEqual([true, null, [2001]]);
    addChart(songs.lib!, [{ ...CHART_SONG, album: "New Film (Original Motion Picture Soundtrack)" }]);
    await act(async () => { songs.tell(); songs.answer(); });
    expect([heads(), titles()]).toEqual([["Songs from New Film"], ["Chart Song"]]);
  });

  it("says so only when the wait is over", async () => {
    const { app, songs } = await late();
    await open("/list?singer=Nobody", app);
    expect(screen.queryByText(LIST.none)).toBeNull();
    await act(async () => { songs.answer(); });
    expect(screen.getByText(LIST.none)).toBeTruthy();
  });
});

describe("while something changes", () => {
  it("the page waits for the songs to open", async () => {
    const lib = await openLibrary(structuredClone(FILE));
    const { app } = await open("/list?singer=Asha", await appWith(null));
    expect(screen.getByText(WORDS.loading)).toBeTruthy();
    expect(screen.queryByRole("button", { name: LIST.search })).toBeNull();
    app.songs.lib = lib;
    await act(() => app.songs.tell());
    expect(titles()).toEqual(["First Song", "Album Song", "Duet"]);
  });

  it("a new song of the chart joins the list of its singer", async () => {
    const { app } = await open("/list?singer=Asha");
    addChart(app.songs.lib!, [CHART_SONG]);
    await act(() => app.songs.tell());
    expect(titles()).toHaveLength(4);
    expect(titles()).toContain("Chart Song");
    expect(screen.getByText("4 songs, best known first")).toBeTruthy();
  });

  it("a newer song list with other rows shows the same songs, and a tap opens the right one", async () => {
    const { app, at } = await open("/list?singer=Asha");
    app.songs.lib = await openLibrary({ ...structuredClone(FILE), version: "1111111111", songs: FILE.songs.toReversed() });
    await act(() => app.songs.tell());
    expect(titles()).toEqual(["Duet", "Album Song", "First Song"]);
    await fireEvent.press(screen.getByText("First Song"));
    expect(at()).toBe("/song/1001?from=list");
  });
});

it("strange titles are shown in full: 300 letters, page code, Tamil letters", async () => {
  const long = "Dil ".repeat(75).trim();
  const [code, tamil] = ["<b>Bold</b> & <img src=x onerror=alert(1)>", "உயிரே உயிரே"];
  const file: SongFile = { ...structuredClone(FILE), films: [], singers: [code], music: [], songs: [[1, long, -1, [0], 2001, "hi", 0], [2, code, -1, [0], 2002, "hi", 0], [3, tamil, -1, [0], 1998, "ta", 0]] };
  await open(`/list?singer=${encodeURIComponent(code)}`, await appWith(await openLibrary(file)));
  for (const text of [long, code, tamil, `Songs by ${code}`]) expect(screen.getByText(text).props["numberOfLines"]).toBeUndefined();
});

describe("with the real songs", () => {
  let real: Library;
  beforeAll(async () => { real = await openLibrary(builtIn()); }, 60_000);

  it("a language opens with one screen of songs, and the next ones come while it is scrolled", async () => {
    const { rows } = listOf(real, { language: "Hindi" })!;
    expect(rows.length).toBeGreaterThan(3000);
    await open("/list?language=Hindi", await appWith(real));
    expect(screen.getByText(`${rows.length.toLocaleString("en-IN")} songs, best known first`)).toBeTruthy();
    const first = titles();
    expect(first).toEqual(rows.slice(0, 12).map((row) => real.shop.song(row).title.split(", ")[0]));

    const list = screen.getByTestId("songs");
    const layoutMeasurement = { width: 360, height: 640 };
    await fireEvent(list, "layout", { nativeEvent: { layout: { x: 0, y: 0, ...layoutMeasurement } } });
    await fireEvent(list, "contentSizeChange", 360, 12 * 64);
    await fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: 0, y: 128 }, contentSize: { width: 360, height: 12 * 64 }, layoutMeasurement } });
    await act(() => { jest.advanceTimersByTime(1000); });
    expect(titles().length).toBeGreaterThan(12);
    expect(titles().length).toBeLessThan(200);
  });

  it("the singer whom Search finds for arij has his songs", async () => {
    const { at } = await open("/list?singer=Arijit%20Singh", await appWith(real));
    expect(heads()).toEqual(["Songs by Arijit Singh"]);
    const [top] = listOf(real, { singer: "Arijit Singh" })!.rows;
    await fireEvent.press(screen.getAllByRole("button").find(({ props }) => String(props["accessibilityLabel"]).startsWith(real.shop.song(top!).title))!);
    expect(at()).toBe(`/song/${real.shop.song(top!).id}?from=list`);
  });
});
