// For tests of links: hands an address to the whole app as a phone does it, with the real pages and layouts of src/app.
//   const page = await openApp("https://site.example/song/x-1001");   the app was closed. Without an address: a tap on its icon
//   await link("https://site.example/song/x-1001");                   the app was open
// The test file itself has to bring the pretend app: jest.mock("./start.ts", () => ({ makeApp: async () => mockApp })).
import { jest } from "@jest/globals";
import { act } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { Linking } from "react-native";

interface Phone { addEventListener: (type: "url", tell: (event: { url: string }) => Promise<void>) => { remove(): void }; getLinkingURL: () => string | null }

export let link: (url: string) => Promise<void> = async () => {};
/** The address that has started the app. An iPhone and Android ask for it in two ways */
let first: string | null = null;
const phone = jest.requireMock("expo-linking") as Phone;
phone.addEventListener = (_, tell) => {
  link = (url) => act(async () => tell({ url }));
  return { remove() {} };
};
phone.getLinkingURL = () => first;
jest.spyOn(Linking, "getInitialURL").mockImplementation(async () => first);

/** Everything that waits for a moment gets its turn */
export const settle = () => act(async () => { jest.advanceTimersByTime(10); });

export async function openApp(url: string | null = null) {
  first = url;
  // An address in initialUrl would go straight to its page, without +native-intent.tsx
  const page = await renderRouter("./src/app", { initialUrl: null as unknown as string });
  await settle();
  await settle();
  return { at: () => page.getPathname(), asks: () => page.getSearchParams() as Record<string, string> };
}
