// What must be true before the site goes online. Section 9 of HANDOVER.md, step 6. No network and no files here.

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
