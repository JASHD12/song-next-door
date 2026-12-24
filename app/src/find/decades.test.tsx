// "Go back in time": the doors to the decades, the lists behind them, and the links that lead there.
import { expect, it } from "@jest/globals";
import { act } from "@testing-library/react-native";
import { redirectSystemPath } from "../app/+native-intent.tsx";
import { openList } from "../go.ts";
import { pageFor } from "../links.ts";
import { bestList, chartList } from "../shared.ts";
import { show } from "../test/pretend.tsx";

it("the website's links to a decade and to the chart open in the app", async () => {
  expect([pageFor("/?best=hi-1990"), pageFor("https://site.example/?chart=india")]).toEqual(["/list?best=hi-1990", "/list?chart=india"]);
  expect(redirectSystemPath({ path: `https://site.example${bestList("ta", 1980)}`, initial: true })).toBe("/list?best=ta-1980");
  expect(redirectSystemPath({ path: `https://site.example${chartList}`, initial: false })).toBe("/list?chart=india");
  // What somebody keeps in a browser is not on this phone
  expect(pageFor("/?my=likes")).toBe("/library");

  const { at } = await show(<></>, "/");
  await act(() => openList({ best: { language: "hi", decade: 1990 } }));
  expect(at()).toBe("/list?best=hi-1990");
  await act(() => openList({ chart: true }));
  expect(at()).toBe("/list?chart=india");
});
