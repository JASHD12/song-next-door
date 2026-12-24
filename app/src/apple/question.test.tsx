// The question about likes and skips, section 7.5 of HANDOVER-APP.md.
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { AppProvider } from "../app-context.tsx";
import { pretendApp } from "../test/pretend.tsx";
import { CLIPS } from "../texts.ts";
import { Question } from "./parts.tsx";

async function draw(send?: "yes" | "no") {
  const app = await pretendApp();
  if (send) app.store.settings.set("send", send);
  const onAnswer = jest.fn();
  await render(<AppProvider app={app}><Question onAnswer={onAnswer} /></AppProvider>);
  return { app, onAnswer, answers: () => screen.getAllByRole("button") };
}

it("has the words of the handover, to the letter", async () => {
  const handover = readFileSync(path.join(__dirname, "../../../HANDOVER-APP.md"), "utf8");
  const [, asked] = /^### 7\.5 [^]*?\n((?:>.*\n)+)/m.exec(handover) ?? [];
  expect(asked).toBe(`> **${CLIPS.question}**\n> ${CLIPS.why}\n> **[${CLIPS.yes}]  [${CLIPS.no}]**\n`);
  await draw();
  expect(screen.getByRole("header", { name: CLIPS.question })).toBeTruthy();
  expect(screen.getByText(CLIPS.why)).toBeTruthy();
});

it("both buttons look the same, and nothing is chosen beforehand", async () => {
  const { app, answers, onAnswer } = await draw();
  const [yes, no] = answers().map((one) => JSON.stringify(one.toJSON()));
  expect(yes).toContain(CLIPS.yes);
  expect(yes?.replaceAll(CLIPS.yes, CLIPS.no)).toBe(no);
  expect(screen.queryAllByRole("button", { selected: true })).toEqual([]);
  expect(app.store.setting("send")).toBeUndefined();
  expect(onAnswer).not.toHaveBeenCalled();
});

it.each([["yes", CLIPS.yes], ["no", CLIPS.no]] as const)("the answer %s is stored, and then the page hears of it", async (send, name) => {
  const { app, onAnswer } = await draw();
  onAnswer.mockImplementation(() => { expect(app.store.setting("send")).toBe(send); });
  await fireEvent.press(screen.getByRole("button", { name }));
  expect(app.store.setting("send")).toBe(send);
  expect(onAnswer).toHaveBeenCalledTimes(1);
});

it("in Settings the answer that holds is marked, and it can be changed at any time", async () => {
  const { app, onAnswer } = await draw("yes");
  expect(screen.getByRole("button", { selected: true })).toHaveAccessibleName(CLIPS.yes);
  await fireEvent.press(screen.getByRole("button", { name: CLIPS.no }));
  expect(screen.getByRole("button", { selected: true })).toHaveAccessibleName(CLIPS.no);
  expect(app.store.setting("send")).toBe("no");
  expect(onAnswer).toHaveBeenCalledTimes(1);
});

it("an answer that the phone could not store counts as none", async () => {
  const { app, onAnswer } = await draw();
  app.store.set = async () => { throw new Error("the phone is full"); };
  expect(screen.queryByText(CLIPS.notKept)).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: CLIPS.yes }));
  expect(onAnswer).not.toHaveBeenCalled();
  expect(screen.getByText(CLIPS.notKept)).toBeTruthy();
  expect(screen.queryAllByRole("button", { selected: true })).toEqual([]);
});
