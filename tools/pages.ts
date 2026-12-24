// Puts the owner's choices from site/src/settings.ts into the plain pages while the site is built.
// The words of /app-privacy are the app's own. They stand in app/src/privacy-text.ts, which this site can be built without, so here is a copy of it.
// Only change them there. Then: cp app/src/privacy-text.ts tools/app-privacy-copy.ts
import { CHANGED, LEAD, PRIVACY } from "./app-privacy-copy.ts";

export interface Choices { contact: string; address: string; clips: boolean; full: boolean }

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const isPage = (contact: string) => contact.startsWith("https://");
const linkTo = (contact: string) => `<a href="${isPage(contact) ? "" : "mailto:"}${safe(contact)}">${safe(contact.replace(/^https:\/\//, ""))}</a>`;
const reach = (contact: string) => (contact ? `Write to us${isPage(contact) ? " on this public page" : ""}: ${linkTo(contact)}` : "We have not set up a contact yet.");

/** What the app says about privacy, in the same order as in the app. Its last part asks people to write to us, so the address comes after it. */
const appPrivacy = (contact: string) => {
  const draw = (piece: string | string[]) => (typeof piece === "string" ? `<p>${safe(piece)}</p>` : `<ul>${piece.map((point) => `<li>${safe(point)}</li>`).join("")}</ul>`);
  const parts = PRIVACY.map(({ title, text }) => `<h2>${safe(title)}</h2>${text.map(draw).join("")}`);
  return [...LEAD.map(draw), ...parts, contact && `<p>${linkTo(contact)}</p>`, draw(`Last changed on ${CHANGED}`)].join("\n      ");
};

/** Keeps what stands between <!--name--> and <!--/name-->, or takes it out. */
const part = (html: string, name: string, on: boolean) => html.replace(new RegExp(`<!--${name}-->(.*?)<!--/${name}-->`, "gs"), on ? "$1" : "");

export function fill(html: string, { contact, address, clips, full }: Choices): string {
  // Sharing previews need the full address of the picture, which the owner knows only after the first deploy.
  const picture = `<meta property="og:image" content="${safe(address)}/sharing.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Song Next Door. Pick a song you love. Get the next one." /><meta name="twitter:card" content="summary_large_image" />`;
  return part(part(html, "clips", clips), "full", full)
    .replaceAll("%CONTACT%", () => reach(contact))
    .replace("<!--app privacy-->", () => appPrivacy(contact))
    .replace("<!--sharing picture-->", () => address ? picture : "");
}
