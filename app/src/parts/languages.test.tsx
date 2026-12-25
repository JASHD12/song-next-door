// The choice of languages, for Welcome and Settings.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { useState } from "react";
import type { Setting } from "../contracts.ts";
import { LANGUAGES } from "../data.ts";
import { chosenLanguages, keepLanguages, Languages, OWN_NAMES } from "./languages.tsx";

/** A store with nothing but settings */
function settings(first: Partial<Record<Setting, string>> = {}) {
  const all = { ...first };
  return { setting: (name: Setting) => all[name], set: async (name: Setting, value: string | null) => { if (value === null) delete all[name]; else all[name] = value; } };
}

it("the names in their own letters are the website's, and every language but English has one. International songs have none", () => {
  const site = readFileSync(path.join(__dirname, "../../../site/src/start.tsx"), "utf8");
  const own = /const OWN[^{]*\{(.*?)\};/s.exec(site)?.[1] ?? "";
  expect(Object.fromEntries([...own.matchAll(/(\w+): "([^"]+)"/g)].map(([, code, name]) => [code, name]))).toEqual(OWN_NAMES);
  expect(LANGUAGES.map(([code]) => code).filter((code) => !OWN_NAMES[code])).toEqual(["en", "wo"]);
});

it("keeps the choice in the order of choosing, and drops what is no language of ours", async () => {
  const store = settings();
  expect(chosenLanguages(store)).toEqual([]);
  await keepLanguages(store, ["ta", "hi"]);
  expect(store.setting("languages")).toBe("ta,hi");
  expect(chosenLanguages(store)).toEqual(["ta", "hi"]);
  await keepLanguages(store, []);
  expect(store.setting("languages")).toBeUndefined();
  expect(chosenLanguages(settings({ languages: "ta,xx,,ta,constructor" }))).toEqual(["ta"]);
});

it("a tap chooses a language, a second one takes it back, and the screen reader hears both", async () => {
  function Choice() {
    const [value, setValue] = useState<string[]>([]);
    return <Languages value={value} onChange={setValue} />;
  }
  await render(<Choice />);
  const all = screen.getAllByRole("checkbox");
  expect(all.map((one) => one.props["accessibilityLabel"])).toEqual(LANGUAGES.map(([, name]) => name));
  expect(screen.queryAllByRole("checkbox", { checked: true })).toEqual([]);
  await fireEvent.press(screen.getByRole("checkbox", { name: "Tamil" }));
  await fireEvent.press(screen.getByRole("checkbox", { name: "Hindi" }));
  expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(2);
  await fireEvent.press(screen.getByRole("checkbox", { name: "Tamil" }));
  expect(screen.getAllByRole("checkbox", { checked: true }).map((one) => one.props["accessibilityLabel"])).toEqual(["Hindi"]);
  expect(screen.getByText("தமிழ்")).toBeTruthy();
});
