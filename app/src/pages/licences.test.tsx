import { expect, it } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import LicencesRoute from "../app/(tabs)/(library)/licences.tsx";
import { type Licence, LICENCES } from "../licences.ts";
import { LicencesPage } from "./licences.tsx";

it("lists what the app is made of, and shows the whole text of a licence", async () => {
  await render(<LicencesPage />);
  expect(LicencesRoute).toBe(LicencesPage);
  expect(screen.getByRole("header", { name: "Licences" })).toBeTruthy();
  const [own, letters] = LICENCES as [Licence, Licence];
  // The screen reader hears the name, its version if there is one, and the licence
  await fireEvent.press(screen.getByRole("button", { name: `${letters.name}, ${letters.licence}` }));
  expect(screen.getByRole("header", { name: letters.name })).toBeTruthy();
  expect(screen.getByText(letters.text)).toBeTruthy();
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByText(letters.text)).toBeNull();
  expect(screen.getByRole("button", { name: `${own.name}, ${own.licence}` })).toBeTruthy();
  // No two lines are the same to React, or one of them would be lost
  expect(new Set(LICENCES.map(({ name, version }) => `${name} ${version}`)).size).toBe(LICENCES.length);
});
