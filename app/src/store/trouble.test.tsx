import { expect, it } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import { AppProvider } from "../app-context.tsx";
import { pretendApp } from "../test/pretend.tsx";
import { STORE } from "../texts.ts";
import { StoreTrouble } from "./trouble.tsx";

it.each([
  ["broken", STORE.broken, /began a new one\. We kept the old file/],
  ["newer", STORE.newer, /Please update the app\. Until then, nothing new is kept/],
  ["closed", STORE.closed, /nothing new is kept/],
] as const)("a library that is %s is spoken of in plain words", async (trouble, text, says) => {
  const app = await pretendApp();
  app.store.trouble = trouble;
  await render(<AppProvider app={app}><StoreTrouble /></AppProvider>);
  expect(screen.getByRole("alert")).toHaveTextContent(text);
  expect(text).toMatch(says);
});

it("nothing is said when all is well", async () => {
  const drawn = await render(<AppProvider app={await pretendApp()}><StoreTrouble /></AppProvider>);
  expect(drawn.toJSON()).toBeNull();
});
