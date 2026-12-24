// "Singers next door" at the end of a list. Which ones belong together is tested in site/test/related.spec.ts.
import { describe, expect, it } from "@jest/globals";
import { act, fireEvent, screen } from "@testing-library/react-native";
import type { App } from "../contracts.ts";
import { ListPage } from "../pages/list.tsx";
import { openLibrary } from "../shared.ts";
import { FILE, pretendApp, PretendSongs, show } from "../test/pretend.tsx";
import { FIND } from "../texts.ts";
import { Related } from "./related.tsx";

/** Lets the lists of next songs wait until we answer */
class SlowSongs extends PretendSongs {
  asked: number[][] = [];
  private answers: (() => void)[] = [];
  override async next(rows: number[]) {
    this.asked.push(rows);
    await new Promise<void>((done) => { this.answers.push(done); });
    await super.next(rows);
  }
  async answer() { await act(async () => { for (const done of this.answers.splice(0)) done(); }); }
}
const slow = async () => {
  const songs = new SlowSongs(await openLibrary(structuredClone(FILE)));
  return { songs, app: await pretendApp({ songs } as Partial<App>) };
};
const doors = () => screen.queryAllByRole("button").map(({ props }) => String(props["accessibilityLabel"])).filter((label) => / songs?$/.test(label));
const toEnd = async () => { await act(() => { (screen.getByTestId("songs").props as { onEndReached?: () => void }).onEndReached?.(); }); };

describe("singers next door", () => {
  it("are not looked for before the end of the list is near", async () => {
    const { app, songs } = await slow();
    await show(<Related singer="Asha" film="" of={0} near={false} />, "/", app);
    expect([songs.asked, screen.queryByText(FIND.singers)]).toEqual([[], null]);
  });

  it("stand in a street with a true reason and the number of their songs", async () => {
    const { app, songs } = await slow();
    const { at } = await show(<Related singer="Asha" film="" of={0} near />, "/", app);
    expect(songs.asked).toEqual([[0, 2, 3]]);
    expect([!!screen.getByRole("header", { name: FIND.singers }), doors()]).toEqual([true, []]); // their room is kept
    await songs.answer();
    expect(doors()[0]).toBe("Bela, Together in Duet, 2 songs");
    expect(doors().join()).not.toMatch(/Asha, |Music Man/); // never the same one, and no composer
    await fireEvent.press(screen.getByRole("button", { name: /^Bela/ }));
    expect(at()).toBe("/list?singer=Bela");
  });

  it("are left out where we know of none", async () => {
    const lonely = await openLibrary({ ...structuredClone(FILE), songs: [[1, "Only Song", -1, [0], 2001, "hi", 0]] });
    await show(<Related singer="Asha" film="" of={0} near />, "/", await pretendApp({ songs: new PretendSongs(lonely) } as Partial<App>));
    await act(async () => {});
    expect(screen.queryByText(FIND.singers)).toBeNull();
  });

  it("of a singer with one song come from the clues of that song", async () => {
    await show(<Related singer="Dev" film="" of={0} near />, "/");
    await act(async () => {});
    expect(doors().length).toBeGreaterThan(0);
  });
});

it("films next door lead to the list of the film, which is named with one of its songs", async () => {
  const file = structuredClone(FILE);
  file.films[1] = ["Other Film", 1];
  const { at } = await show(<Related singer="" film="Big Film" of={1001} near />, "/", await pretendApp({ songs: new PretendSongs(await openLibrary(file)) } as Partial<App>));
  await act(async () => {});
  expect(screen.getByRole("header", { name: FIND.films })).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: /^Other Film, Also with Asha, 2 songs$/ }));
  expect(at()).toBe("/list?film=Other+Film&of=1003");
});

it.each([["singer=Asha", true], ["language=Hindi", false]])("the list %s has them at its end: %s", async (list, has) => {
  await show(<ListPage />, `/list?${list}`);
  await toEnd();
  expect(!!screen.queryByText(FIND.singers)).toBe(has);
});
