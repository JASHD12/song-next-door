// What must be true before the site goes online. Section 9 of HANDOVER.md, step 6. No network and no files here.

import { age, KEEP, type VideoFile } from "../site/src/videos.ts";

export interface Facts {
  contact: string; address: string; databaseId: string;
  /** files that git must not have */
  tracked: string[];
  /** files in git that hold a Google key */
  keys: string[];
  /** the list of videos, null if there is none */
  videos: Pick<VideoFile, "version" | "made"> | null;
  /** the version of songs.json */
  version: string;
  now: number;
}

/** A list of videos that is older gets a reminder. YouTube lets us use it for 30 days. */
const OLD = 20;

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

export function check({ contact, address, databaseId, tracked, keys, videos, version, now }: Facts): { problems: string[]; reminders: string[] } {
  const problems: string[] = [];
  if (!contact) problems.push("CONTACT in site/src/settings.ts is empty. The Privacy page must say how to reach you. Use a mailbox made for this, or a web address.");
  else if (!/^https:\/\/[^\s"<>]+$/.test(contact) && !/^[^\s"<>@]+@[^\s"<>@]+\.[^\s"<>@]+$/.test(contact)) problems.push("CONTACT in site/src/settings.ts is neither a mailbox nor an address that starts with https://");
  if (!databaseId || databaseId === MADE_UP) problems.push("The database_id in wrangler.jsonc is still the made-up one. Run: npx wrangler d1 create song-next-door --location apac");
  if (tracked.length) problems.push(`Git tracks files that must stay out of any public repo: ${tracked.slice(0, 3).join(", ")}${tracked.length > 3 ? " and more" : ""}. Run: git rm -r --cached and the names`);
  if (keys.length) problems.push(`A Google key stands in a file that git tracks: ${keys.slice(0, 3).join(", ")}. Take it out, and make a new key in the Google console: the old one can still be read in the history.`);
  const reminders: string[] = [];
  if (!address) reminders.push("ADDRESS in site/src/settings.ts is empty, so shared links show no picture. Fill it in after the first deploy, then deploy once more.");
  else if (!/^https:\/\/[^/\s"<>]+$/.test(address)) problems.push('ADDRESS in site/src/settings.ts must look like "https://song-next-door.example.workers.dev", with nothing after it.');
  const days = videos ? Math.floor(age(videos, now)) : 0;
  const without = "the site goes online without full songs. Run: npm run videos";
  if (!videos) reminders.push(`There is no list of videos, so ${without}`);
  else if (videos.version !== version) reminders.push(`The list of videos belongs to an older list of songs, so ${without}`);
  else if (!(days < KEEP)) reminders.push(`The list of videos is ${days} days old, and YouTube allows ${KEEP}. So ${without}`);
  else if (days >= OLD) reminders.push(`The list of videos is ${days} days old. After ${KEEP} days the site stops playing full songs. Run: npm run videos`);
  return { problems, reminders };
}
