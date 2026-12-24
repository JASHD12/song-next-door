// The privacy policy: all of it is on the page, and what it says is what the code does. If a test here fails because the code has changed,
// change src/privacy-text.ts too, with its day.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, jest } from "@jest/globals";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { Linking } from "react-native";
import PrivacyRoute from "../app/(tabs)/(library)/app-privacy.tsx";
import { AppProvider } from "../app-context.tsx";
import { CHANGED, LEAD, PRIVACY, TITLE } from "../privacy-text.ts";
import { CONTACT, NAME } from "../settings.ts";
import { pretendApp } from "../test/pretend.tsx";
import { AppPrivacyPage } from "./app-privacy.tsx";

const website = path.join(__dirname, "../../..");
const read = (...file: string[]) => readFileSync(path.join(website, ...file), "utf8");
const all = [...LEAD, ...PRIVACY.flatMap(({ title, text }) => [title, ...text.flat()])];
const said = all.join("\n");

it("every word of it is on the page, with headings for the screen reader and the way to reach us", async () => {
  const app = await pretendApp();
  app.switches.clips = true;
  await render(<AppProvider app={app}><AppPrivacyPage /></AppProvider>);
  expect(PrivacyRoute).toBe(AppPrivacyPage);
  expect(screen.getAllByRole("header").map((title) => title.props["children"])).toEqual([TITLE, ...PRIVACY.map(({ title }) => title)]);
  for (const text of all) expect(screen.getByText(text)).toBeTruthy();
  expect(screen.getByText(`Last changed on ${CHANGED}`)).toBeTruthy();

  const opened = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  await fireEvent.press(screen.getByRole("button", { name: "Contact" }));
  expect(opened.mock.calls).toEqual([[CONTACT]]);
  opened.mockRestore();
  // The page speaks of Apple's clips, and shows none
  expect(app.clips.wanted).toEqual([]);
  expect(screen.queryByRole("image")).toBeNull();
});

it("the stores want: the name of the app, the words privacy policy, a way to reach us, and a day that exists", () => {
  expect(TITLE).toBe("Privacy policy");
  expect(LEAD[0]).toContain(`the privacy policy of the app ${NAME}`);
  // The last part speaks of a public page. For a mailbox it needs other words
  expect(CONTACT).toMatch(/^https:/);
  expect(PRIVACY.at(-1)?.text[0]).toContain("our public page");
  expect(CHANGED).toMatch(/^\d{1,2} [A-Z][a-z]+ 20\d\d$/);
  expect(Date.parse(`${CHANGED} UTC`)).not.toBeNaN();
});

it("names everything that the server stores of a vote, and the days until it is deleted", () => {
  const steps = readdirSync(path.join(website, "worker/migrations")).sort().map((file) => read("worker/migrations", file));
  const table = /CREATE TABLE events \((.*?)\n\);/s.exec(steps.join("\n"))?.[1] ?? "";
  const kept: Record<string, string> = {
    id: "", // a number of the row, for the database itself
    sid: "a random number, new at every start of the app and with every new visit",
    kind: "which of these you tapped, and when",
    from_id: "the song of the page and the song on the card",
    to_id: "the song of the page and the song on the card",
    card: "the card's place, why the song was there, and the version of our song list",
    src: "the card's place, why the song was there, and the version of our song list",
    version: "the card's place, why the song was there, and the version of our song list",
    at: "which of these you tapped, and when",
  };
  expect([...table.matchAll(/^ {2}([a-z_]+) [A-Z]/gm)].map(([, name]) => name)).toEqual(Object.keys(kept));
  expect(steps.join("\n")).not.toMatch(/ALTER TABLE events/);
  for (const words of Object.values(kept)) expect(said).toContain(words);
  // The kinds of tap, and nothing beside them
  expect(read("worker/src/event.ts")).toContain('const KINDS = ["like", "skip", "clip", "open"];');
  expect(said).toContain("when you like or skip a pick on the page of a song, play its clip or open it");

  const days = Number(/const KEEP_EVENTS = (\d+) \* DAY/.exec(read("worker/src/chart.ts"))?.[1]);
  expect(said.match(/after \d+ days/g)).toEqual([`after ${days} days`, "after 30 days", `after ${days} days`]);
});

it("our server keeps no log of calls, and no internet address", () => {
  expect(read("wrangler.jsonc")).toMatch(/"invocation_logs": false/);
  // The address is the key of a counter, and goes nowhere else
  const uses = ["index.ts", "event.ts", "chart.ts", "body.ts", "reply.ts"].flatMap((file) => read("worker/src", file).match(/^.*cf-connecting-ip.*$/gm) ?? []);
  expect(uses.length).toBeGreaterThan(0);
  expect(read("worker/src/event.ts").match(/\baddress\b(?=[ })])/g)?.length).toBeLessThanOrEqual(3);
  expect(said).toContain("We do not store it.");
});
