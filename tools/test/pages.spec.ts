import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { fill } from "../pages.ts";

const read = (file: string) => readFileSync(path.join(import.meta.dirname, "../..", file), "utf8");
const all = { contact: "songs@example.com", address: "https://x.workers.dev", clips: true, full: true };
/** The test copy for GitHub Pages */
const COPY = { folder: "/copy", policy: "default-src 'self'" };
const PAGES = ["index", "about", "privacy", "app-privacy", "terms", "404"].map((name) => `site/${name}.html`);

it("the Privacy page says how to reach the owner", () => {
  expect(fill("%CONTACT%", all)).toBe('Write to us: <a href="mailto:songs@example.com">songs@example.com</a>');
  const page = fill("%CONTACT%", { ...all, contact: "https://example.com/a?b=1&c=2" });
  expect(page).toContain('href="https://example.com/a?b=1&#38;c=2"');
  expect(page).toContain("Write to us on this public page: ");
  expect(fill("%CONTACT%", { ...all, contact: 'a"><b>@x.y' })).not.toContain("<b>");
  expect(fill(read("site/privacy.html"), all)).not.toContain("%CONTACT%");
});

it("without clips no page speaks of Apple's covers and clips", () => {
  for (const page of ["site/about.html", "site/privacy.html", "site/terms.html"]) {
    expect(fill(read(page), all)).toMatch(/Apple (for|sees)|asks Apple|from Apple/);
    expect(fill(read(page), { ...all, clips: false })).not.toMatch(/Apple (for|sees)|asks Apple|from Apple|iTunes/);
  }
});

it("without clips no page promises them", () => {
  for (const full of [true, false]) for (const page of PAGES.filter((page) => !page.includes("app-"))) expect(fill(read(page), { ...all, clips: false, full }), page).not.toMatch(/\bclips?\b/i);
  expect(fill(read("site/about.html"), all)).toMatch(/short clip/);
});

it("About says what counts for the next songs, also those that played by themselves", () => {
  const counts = (full: boolean) => /<li>The last five songs.*?<\/li>/.exec(fill(read("site/about.html"), { ...all, full }))?.[0];
  expect(counts(false)).toBe("<li>The last five songs you picked or liked count, the newest most. After a skip, that singer and film come up less.</li>");
  expect(counts(true)).toMatch(/played to the end/);
  expect(counts(true)).toMatch(/"Next" in the first 30 seconds/);
});

it("Privacy does not promise more than is true: about the random number, and about what YouTube learns and keeps", () => {
  const privacy = fill(read("site/privacy.html"), all);
  expect(privacy).not.toContain("this page view"); // it stays the same from song to song
  expect(privacy).toMatch(/a random number that stays the same until/);
  expect(privacy).toMatch(/What YouTube has stored you can only delete in the settings of your browser/);
  expect(privacy).toMatch(/YouTube sees .*the site that led you here/);
});

it("without full songs no page speaks of YouTube's player", () => {
  // About says that we are not connected with YouTube, with or without its player.
  const words = (page: string, full: boolean) => fill(read(page), { ...all, full }).replace(/Song Next Door is not connected with .*?\./, "");
  for (const page of ["site/about.html", "site/privacy.html", "site/terms.html"]) {
    expect(words(page, true)).toContain("YouTube");
    expect(words(page, false)).not.toMatch(/YouTube|Google's|full song|adverts of our own/i);
  }
});

it("Privacy and Terms say what YouTube asks of every site with its player", () => {
  // Section III.A of https://developers.google.com/youtube/terms/developer-policies
  const privacy = fill(read("site/privacy.html"), all);
  expect(privacy).toContain("YouTube API Services");
  expect(privacy).toContain('href="http://www.google.com/policies/privacy"');
  expect(privacy).toMatch(/adverts/);
  expect(privacy).toMatch(/cookies\.<\/li>/);
  const terms = fill(read("site/terms.html"), all);
  expect(terms).toContain('agree to be bound by the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>');
});

it("the Privacy page says what stays on the visitor's device and how to delete it, with full songs and without", () => {
  for (const full of [true, false]) {
    const privacy = fill(read("site/privacy.html"), { ...all, full });
    for (const words of ["the songs that you like, and your lists", "If you say no, nothing of this is stored", "Delete everything on this device"]) expect(privacy).toContain(words);
    expect(/played to the end|size of the player/.test(privacy)).toBe(full);
  }
});

it("leaves no mark of a part in any page, and every part is closed", () => {
  for (const page of PAGES) {
    for (const [clips, full] of [[true, true], [true, false], [false, true], [false, false]] as const) for (const copy of [undefined, COPY]) expect(fill(read(page), { ...all, clips, full, copy })).not.toMatch(/<!--\/?(clips|full|server|no server)-->|%[A-Z]+%/);
  }
});

it("the real site does not speak of the test copy, and the test copy promises nothing that only our server can do", () => {
  for (const page of PAGES) expect(fill(read(page), all), page).not.toMatch(/test copy|GitHub runs|noindex|Content-Security-Policy|\/copy/i);
  const copy = (page: string) => fill(read(`site/${page}.html`), { ...all, full: false, copy: COPY });
  expect(copy("privacy")).toMatch(/It counts nothing/);
  expect(copy("privacy")).toMatch(/GitHub runs this copy/);
  for (const page of ["about", "privacy", "terms"]) expect(copy(page), page).not.toMatch(/Cloudflare|180 days|we store:|It shows us/);
  expect(copy("app-privacy")).toMatch(/The app does not use this test copy/);
});

it("every page of the test copy leads into its folder, stays out of search engines and says early what it may load", () => {
  for (const page of PAGES) {
    const html = fill(read(page), { ...all, copy: COPY });
    expect(html.match(/<a [^>]*href="\/(?!copy\/)/g), page).toBeNull();
    expect(html.match(/name="robots" content="noindex"/g), page).toHaveLength(1);
    const policy = html.indexOf(`<meta http-equiv="Content-Security-Policy" content="default-src 'self'" />`);
    expect(policy, page).toBeGreaterThan(0);
    expect(policy, page).toBeLessThan(html.search(/<link|<title>/));
    expect(html).toContain('<meta name="referrer" content="strict-origin" />');
  }
});

it("the sharing picture is there once the address is known", () => {
  expect(fill("<!--sharing picture-->", all)).toContain('content="https://x.workers.dev/sharing.png"');
  expect(fill("<!--sharing picture-->", { ...all, address: "" })).toBe("");
});

it("the sharing picture has the size that the pages say, and WhatsApp takes it (at most 600 KB)", () => {
  const picture = readFileSync(path.join(import.meta.dirname, "../../site/public/sharing.png"));
  const said = [...fill("<!--sharing picture-->", all).matchAll(/og:image:(?:width|height)" content="(\d+)"/g)].map(([, size]) => Number(size));
  expect(said).toEqual([1200, 630]);
  expect([picture.readUInt32BE(16), picture.readUInt32BE(20)]).toEqual(said);
  expect(picture.length).toBeLessThan(600_000);
});

it("the numbers on the About page are the measured ones", () => {
  const { data, international, site } = JSON.parse(read("docs/results.json"));
  const about = read("site/about.html");
  const oneIn = (percent: number) => Math.round(100 / percent);
  for (const [ours, whose] of [[site["Song Next Door"], "songs from Song Next Door"], [site["same singer"], "popular songs by the same singer"]]) {
    const n = oneIn(ours.right);
    expect(about).toContain(`<b>1 of ${n}</b><p>With five ${whose}</p><div class="doors" aria-hidden="true"><!--${n} doors--></div>`);
  }
  expect(about).toContain(`listening of ${data.strangers} people`);
  expect(about).toContain(`by ${data.listeners.toLocaleString("en")} members`);
  expect(about).toContain(`${(data.plays / 1e6).toFixed(1)} million plays of Indian songs and ${(international.plays / 1e6).toFixed(1)} million of international ones`);
});

it("Privacy speaks of the microphone only where a wish may be spoken, and then says where the sound goes and that nobody keeps it", () => {
  const page = read("site/privacy.html"), typed = fill(page, { ...all, ask: "Gemma" }), spoken = fill(page, { ...all, ask: "Gemma", mic: "Whisper" });
  for (const text of [fill(page, all), fill(page, { ...all, mic: "Whisper" }), typed]) expect(text).not.toMatch(/microphone|Whisper|sound to our|%SPEECH%|<!--\/?mic/i);
  expect(typed).toContain("Nothing that you write there is sent until");
  for (const words of ["Nothing that you write or say there is sent until", "10 seconds at most", "a model that runs at Cloudflare, Whisper,", "We never store it", "Please write and say nothing private there."]) expect(spoken).toContain(words);
  expect(spoken).not.toMatch(/%SPEECH%|<!--\/?mic/);
});
