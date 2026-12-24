// Keys for people who use a keyboard, and the panel that explains them. A stand-in until the real one comes.
import type { Page } from "./page.ts";

export function useKeys(_page: Page): void {}

/** Shows nothing until somebody asks for it. */
export function KeysHelp() {
  return null;
}
