// Puts the owner's choices from site/src/settings.ts into the plain pages while the site is built.
// The words of /app-privacy are the app's own. They stand in app/src/privacy-text.ts, which this site can be built without, so here is a copy of it.
// Only change them there. Then: cp app/src/privacy-text.ts tools/app-privacy-copy.ts
import { WISHES_A_DAY } from "../site/src/ask/settings.ts";
import { CHANGED, LEAD, PRIVACY } from "./app-privacy-copy.ts";

export interface Choices {
  contact: string; address: string; clips: boolean; full: boolean;
  /** Learning from likes and skips is on */
  learn?: boolean;
  /** Only on the test copy for GitHub Pages, which has no server of ours: see tools/test-copy.ts */
  copy?: TestCopy | undefined;
  /** The model that reads the wishes in "Ask for a song", for the page about privacy. "": the feature is off, and nothing about it stands anywhere */
  ask?: string;
  /** The model that hears spoken wishes. "": nobody can speak one, and nothing about it stands anywhere */
  mic?: string;
}
/** folder: where it stands, such as "/song-next-door". policy: what the pages may load, which our server says for the real site */
export interface TestCopy { folder: string; policy: string }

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

/** What GitHub Pages cannot say in the head of its answers stands in the head of each page, before anything that loads. And search engines stay out. */
const heads = (html: string, { folder, policy }: TestCopy) => html
  .replace('<meta charset="utf-8" />', (first) => `${first}\n    <meta http-equiv="Content-Security-Policy" content="${safe(policy)}" />\n    <meta name="referrer" content="strict-origin" />`)
  // Beside the title, because the pages that are drawn change both together: see headOf in site/src/draw.tsx
  .replace("</title>", (end) => `${end}\n    <meta name="robots" content="noindex" />`)
  // Vite does this for scripts, styles and pictures, but not for links to other pages
  .replace(/(<a [^>]*href=")(?=\/)/g, (link) => link + folder);

export function fill(html: string, { contact, address, clips, full, copy, ask = "", mic = "", learn = false }: Choices): string {
  // Sharing previews need the full address of the picture, which the owner knows only after the first deploy.
  const picture = `<meta property="og:image" content="${safe(address)}/sharing.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Song Next Door. Pick a song you love. Get the next one." /><meta name="twitter:card" content="summary_large_image" />`;
  const parts = [["clips", clips], ["full", full], ["server", !copy], ["no server", Boolean(copy)], ["ask", ask !== ""], ["mic", mic !== ""], ["learn", learn]] as const;
  return parts.reduce((left, [name, on]) => part(left, name, on), copy ? heads(html, copy) : html)
    .replaceAll("%CONTACT%", () => reach(contact))
    .replaceAll("%MODEL%", () => safe(ask))
    .replaceAll("%WISHES%", () => String(WISHES_A_DAY))
    .replaceAll("%SPEECH%", () => safe(mic))
    .replace("<!--app privacy-->", () => appPrivacy(contact))
    .replace("<!--sharing picture-->", () => address ? picture : "");
}
