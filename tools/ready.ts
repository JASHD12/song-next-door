// What must be true before the site goes online. Section 9 of HANDOVER.md, step 6. No network and no files here.
import { type AppChoices, type Builds, builds, wrongIn } from "./app-files.ts";

export interface Facts { contact: string; address: string; databaseId: string; tracked: string[] }

const MADE_UP = "00000000-0000-0000-0000-000000000001";

/** Reads the owner's choice from site/src/settings.ts, which only runs in the browser. */
export function setting(source: string, name: string): string {
  const found = new RegExp(`^export const ${name} = "([^"]*)";`, "m").exec(source);
  if (!found) throw new Error(`site/src/settings.ts has no line: export const ${name} = "…";`);
  return found[1] ?? "";
}

export function databaseId(wrangler: string): string {
  return /"database_id"\s*:\s*"([^"]*)"/.exec(wrangler)?.[1] ?? "";
}

export function check({ contact, address, databaseId, tracked }: Facts): { problems: string[]; reminders: string[] } {
  const problems: string[] = [];
  if (!contact) problems.push("CONTACT in site/src/settings.ts is empty. The Privacy page must say how to reach you. Use a mailbox made for this, or a web address.");
  else if (!/^https:\/\/[^\s"<>]+$/.test(contact) && !/^[^\s"<>@]+@[^\s"<>@]+\.[^\s"<>@]+$/.test(contact)) problems.push("CONTACT in site/src/settings.ts is neither a mailbox nor an address that starts with https://");
  if (!databaseId || databaseId === MADE_UP) problems.push("The database_id in wrangler.jsonc is still the made-up one. Run: npx wrangler d1 create song-next-door --location apac");
  if (tracked.length) problems.push(`Git tracks files of the listening data, which must stay out of any public repo: ${tracked.slice(0, 3).join(", ")}${tracked.length > 3 ? " and more" : ""}. Run: git rm -r --cached data raw`);
  const reminders: string[] = [];
  if (!address) reminders.push("ADDRESS in site/src/settings.ts is empty, so shared links show no picture. Fill it in after the first deploy, then deploy once more.");
  else if (!/^https:\/\/[^/\s"<>]+$/.test(address)) problems.push('ADDRESS in site/src/settings.ts must look like "https://song-next-door.example.workers.dev", with nothing after it.');
  return { problems, reminders };
}

/** The app's names for Android and iPhone, and the numbers of its newest builds */
export interface AppConfig { names: string[]; newest: Builds | null }

/** Reads them from app/app.config.ts, which only the app's own tools can run. */
export function appConfig(source: string): AppConfig {
  const found = (line: RegExp) => line.exec(source)?.[1] ?? "";
  return {
    names: [found(/\bpackage: "([^"]*)"/), found(/\bbundleIdentifier: "([^"]*)"/)],
    newest: builds(`${found(/\bversionCode: (\d+)/)},${found(/\bbuildNumber: "(\d+)"/)}`),
  };
}

export interface AppFacts {
  app: AppChoices;
  /** null while this copy has no folder app/ */
  config: AppConfig | null;
  /** Variables that take the place of a line about the app */
  trying: string[];
}

export function checkApp({ app, config, trying }: AppFacts): { problems: string[]; reminders: string[] } {
  const problems = wrongIn(app);
  if (trying.length) problems.push(`This computer has ${trying.join(" and ")} set, in the terminal or in a file such as site/.env.local. That takes the place of a line in site/src/settings.ts and is only for tests. Remove it before you deploy.`);
  const oldest = builds(app.oldest);
  const newest = config?.newest;
  if (oldest && newest && (oldest.android > newest.android || oldest.ios > newest.ios)) {
    problems.push(`APP_OLDEST in site/src/settings.ts is "${app.oldest}", but the newest builds are "${newest.android},${newest.ios}": see app/app.config.ts. The app would ask for an update that does not exist.`);
  }
  const other = config?.names.find((name) => name !== app.id);
  if (app.id && other !== undefined) problems.push(`APP_ID in site/src/settings.ts is "${app.id}", but app/app.config.ts says "${other}". With a wrong name no link opens the app.`);
  const reminders: string[] = [];
  const empty = (name: string, phones: string, what: string) => reminders.push(`${name} in site/src/settings.ts is empty, so on ${phones} a link to a song opens this website and not the app. ${what}`);
  if (!app.id) empty("APP_ID", "all phones", "It is the app's name in both stores, the same as in app/app.config.ts.");
  if (!app.fingerprints) empty("APP_FINGERPRINTS", "Android", "Once the app is in Google Play, copy every SHA-256 fingerprint of its app signing key from there, then deploy once more.");
  if (!app.team) empty("APP_TEAM", "iPhones", "Once Apple's developer account is there, copy the Team ID from its membership details, then deploy once more.");
  return { problems, reminders };
}
