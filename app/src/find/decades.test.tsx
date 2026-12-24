// "Go back in time": the doors to the decades, the lists behind them, the row above a list, and the links that lead there.
import { beforeAll, describe, expect, it } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import { redirectSystemPath } from "../app/+native-intent.tsx";
import type { App } from "../contracts.ts";
import { builtIn, LANGUAGES } from "../data.ts";
import { openList } from "../go.ts";
import { pageFor } from "../links.ts";
import { ListPage } from "../pages/list.tsx";
import { bestList, chartList, decadesOf, type Library, listOf, openLibrary } from "../shared.ts";
import { pretendApp, PretendSongs, show } from "../test/pretend.tsx";
import { FIND, HOME, LIST, WORDS } from "../texts.ts";
import { decadeIn, Decades } from "./decades.tsx";

let real: Library;
beforeAll(async () => { real = await openLibrary(builtIn()); }, 60_000);

const appWith = async (lib: Library | null, languages = "") => {
  const app = await pretendApp({ songs: new PretendSongs(lib) } as Partial<App>);
  if (languages) app.store.settings.set("languages", languages);
  return app;
};
/** What a screen reader says for every button, without Back and the menus of the songs */
const buttons = () => screen.getAllByRole("button").map(({ props }) => String(props["accessibilityLabel"])).filter((label) => label !== WORDS.back && !label.startsWith("More for"));
const title = () => screen.getAllByRole("header")[0]?.props["children"] as string;
const chosen = () => screen.getAllByRole("button").filter(({ props }) => (props["accessibilityState"] as { selected?: boolean } | undefined)?.selected).map(({ props }) => String(props["accessibilityLabel"]));

describe("the lists", () => {
  it("every language and every ten years with twenty songs have one: only such songs, best known first", () => {
    let lists = 0;
    for (const [code, name] of LANGUAGES) {
      const years = new Map<number, number>();
      for (const row of real.shop.popular(code)) {
        const { year } = real.shop.song(row);
        years.set(year - (year % 10), (years.get(year - (year % 10)) ?? 0) + 1);
      }
      for (const decade of decadesOf(real, code)) {
        lists++;
        expect(years.get(decade)).toBeGreaterThanOrEqual(20);
        const list = listOf(real, decadeIn(pageFor(bestList(code, decade)).split("best=")[1]!) ? { best: { language: code, decade } } : { singer: "" });
        expect(list?.title).toBe(FIND.songsOf(name, decade));
        expect(list!.rows.length).toBeGreaterThanOrEqual(20);
        expect(list!.rows).toEqual(list!.rows.toSorted((a, b) => a - b));
        for (const row of list!.rows) expect([real.shop.song(row).language, Math.floor(real.shop.song(row).year / 10) * 10]).toEqual([code, decade]);
        years.delete(decade);
      }
      // What has no list has too few songs, or years that cannot be right: see decades() in lists.ts
      for (const [decade, songs] of years) if (decade) expect(songs).toBeLessThan(26);
    }
    expect(lists).toBeGreaterThan(30);
  });

  it("opens at once, says how many, and a tap opens a song", async () => {
    const { at } = await show(<ListPage />, "/list?best=hi-1990", await appWith(real));
    const { rows } = listOf(real, { best: { language: "hi", decade: 1990 } })!;
    expect(title()).toBe("Hindi songs of the 1990s");
    expect(screen.getByText(LIST.count(rows.length))).toBeTruthy();
    const top = real.shop.song(rows[0]!);
    await fireEvent.press(screen.getByText(top.title));
    expect(at()).toBe(`/song/${top.id}?from=list`);
  });

  it.each(["hi-1800", "xx-1990", "hi-199", "1990", "hi-1995", "constructor-1990", "%3Cb%3E", ""])("%s is no decade, and the page says so in friendly words", async (best) => {
    const { at } = await show(<ListPage />, `/list?best=${best}`, await appWith(real));
    expect(await screen.findByText(LIST.none)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: LIST.search }));
    expect(at()).toBe("/search?type=1");
  });
});

describe("the row above a list", () => {
  it("has all songs and every decade, the newest first, and a tick at the open one", async () => {
    await show(<ListPage />, "/list?language=Tamil", await appWith(real));
    const decades = decadesOf(real, "ta").toReversed();
    expect(buttons().slice(0, decades.length + 1)).toEqual([HOME.allOf("Tamil"), ...decades.map((decade) => FIND.songsOf("Tamil", decade))]);
    expect(chosen()).toEqual([HOME.allOf("Tamil")]);
  });

  it("changes the list in its place, back to the top, and Back leads to where the listener came from", async () => {
    const { at } = await show(<ListPage />, "/list?best=hi-1990", await appWith(real));
    await fireEvent.press(screen.getByRole("button", { name: FIND.songsOf("Hindi", 1980) }));
    expect([at(), title(), chosen()]).toEqual(["/list?best=hi-1980", "Hindi songs of the 1980s", [FIND.songsOf("Hindi", 1980)]]);
    await fireEvent.press(screen.getByRole("button", { name: HOME.allOf("Hindi") }));
    expect([at(), title(), chosen()]).toEqual(["/list?language=Hindi", "Hindi songs", [HOME.allOf("Hindi")]]);
    await fireEvent.press(screen.getByRole("button", { name: FIND.songsOf("Hindi", 1960) }));
    expect([at(), title()]).toEqual(["/list?best=hi-1960", "Hindi songs of the 1960s"]);
    expect(router.canGoBack()).toBe(false); // nothing was opened on the way
  });

  it("is not there for a singer", async () => {
    await show(<ListPage />, "/list?singer=Arijit%20Singh", await appWith(real));
    expect(buttons().filter((label) => /\d0s$/.test(label))).toEqual([]);
  });
});

describe("the doors", () => {
  it("lead to the decades of the chosen languages, a row for each, and a tap opens the list", async () => {
    const { at } = await show(<Decades />, "/", await appWith(real, "ta,hi"));
    expect(screen.getByRole("header", { name: FIND.back })).toBeTruthy();
    const labels = buttons();
    const newest = (code: string) => decadesOf(real, code).toReversed()[0]!;
    expect(labels[0]).toBe(FIND.songsOf("Tamil", newest("ta")));
    expect(labels).toContain(FIND.songsOf("Hindi", newest("hi")));
    expect(labels.every((label) => /^(Tamil|Hindi) songs of the \d{4}s$/.test(label))).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: FIND.songsOf("Hindi", 2000) }));
    expect(at()).toBe("/list?best=hi-2000");
  });

  it("without a choice belong to the three languages with the most songs", async () => {
    await show(<Decades />, "/", await appWith(real));
    expect(new Set(buttons().map((label) => label.split(" ")[0]))).toEqual(new Set(LANGUAGES.slice(0, 3).map(([, name]) => name)));
  });

  it("keep their room until the songs are open, and follow a change of the languages", async () => {
    const app = await appWith(null, "hi");
    await show(<Decades />, "/", app);
    expect([!!screen.getByText(FIND.back), screen.queryAllByRole("button")]).toEqual([true, []]);
    app.songs.lib = real;
    await act(() => app.songs.tell());
    expect(buttons()[0]).toMatch(/^Hindi/);
    await act(() => app.store.set("languages", "te"));
    expect(buttons()[0]).toMatch(/^Telugu/);
  });

  it("are not there where a language has no decades", async () => {
    await show(<Decades />, "/", await pretendApp()); // nine songs
    expect(screen.queryByText(FIND.back)).toBeNull();
  });
});

it("the website's links to a decade and to the chart open in the app", async () => {
  expect([pageFor("/?best=hi-1990"), pageFor("https://site.example/?chart=india")]).toEqual(["/list?best=hi-1990", "/list?chart=india"]);
  expect(await redirectSystemPath({ path: `https://site.example${bestList("ta", 1980)}`, initial: true })).toBe("/list?best=ta-1980");
  expect(await redirectSystemPath({ path: `https://site.example${chartList}`, initial: false })).toBe("/list?chart=india");

  const { at } = await show(<></>, "/");
  await act(() => openList({ best: { language: "hi", decade: 1990 } }));
  expect(at()).toBe("/list?best=hi-1990");
  await act(() => openList({ chart: true }));
  expect(at()).toBe("/list?chart=india");
});

