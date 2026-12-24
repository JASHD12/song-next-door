// Smoke test of the first version. The real tests follow.
import { expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Button, IconButton } from "./button.tsx";
import { Panel } from "./panel.tsx";
import { Screen } from "./screen.tsx";

it("a page has a head, a way back and its content", async () => {
  await render(<Screen title="Liked songs" back head="yellow" right={<IconButton icon="settings" label="Settings" onPress={() => {}} />}><Text>inside</Text></Screen>);
  expect(screen.getByRole("header", { name: "Liked songs" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Back" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Settings" })).toBeTruthy();
  expect(screen.getByText("inside")).toBeTruthy();
});

it("a panel closes", async () => {
  const close = jest.fn();
  await render(<Panel title="Add to playlist" onClose={close}><Button label="New playlist" onPress={() => {}} /></Panel>);
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(close).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "New playlist" })).toBeTruthy();
});
