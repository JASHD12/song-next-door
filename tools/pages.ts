// Puts the owner's choices from site/src/settings.ts into the plain pages while the site is built.

export interface Choices { contact: string; address: string; clips: boolean; full: boolean }

const safe = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const reach = (contact: string) => {
  if (!contact) return "We have not set up a contact yet.";
  const mail = !contact.startsWith("https://");
  return `Write to us${mail ? "" : " on this public page"}: <a href="${mail ? "mailto:" : ""}${safe(contact)}">${safe(contact.replace(/^https:\/\//, ""))}</a>`;
};

/** Keeps what stands between <!--name--> and <!--/name-->, or takes it out. */
const part = (html: string, name: string, on: boolean) => html.replace(new RegExp(`<!--${name}-->(.*?)<!--/${name}-->`, "gs"), on ? "$1" : "");

export function fill(html: string, { contact, address, clips, full }: Choices): string {
  // Sharing previews need the full address of the picture, which the owner knows only after the first deploy.
  const picture = `<meta property="og:image" content="${safe(address)}/sharing.png" /><meta property="og:image:width" content="1200" /><meta property="og:image:height" content="630" /><meta property="og:image:alt" content="Song Next Door. Pick a song you love. Get the next one." /><meta name="twitter:card" content="summary_large_image" />`;
  return part(part(html, "clips", clips), "full", full)
    .replaceAll("%CONTACT%", () => reach(contact))
    .replace("<!--sharing picture-->", () => address ? picture : "");
}
