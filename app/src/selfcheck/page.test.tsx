import { expect, it, jest } from "@jest/globals";
import { render, screen } from "@testing-library/react-native";
import SelfCheck from "./page.tsx";
import { selfCheck } from "./run.ts";

jest.mock("./run.ts", () => ({ selfCheck: jest.fn() }));

it("the page shows every line as it comes, and what stopped the check", async () => {
  jest.mocked(selfCheck).mockImplementation(async (tell) => {
    tell("Songs: read in 1.0 ms");
    tell("0 wrong of 5");
    throw new Error("no room");
  });
  await render(<SelfCheck />);
  expect(await screen.findByText("Stopped: Error: no room")).toBeTruthy();
  for (const line of [/^Self-check on /, "Songs: read in 1.0 ms", "0 wrong of 5"]) expect(screen.getByText(line)).toBeTruthy();
});
