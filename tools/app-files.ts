// What the phone app needs from the website. The build makes these files from the lines about the app in site/src/settings.ts:
//   /app.json                                 may the app show Apple's clips, and which of its builds are too old. Section 7.4 of HANDOVER-APP.md
//   /.well-known/assetlinks.json              lets links to songs and shared lists open the app on Android. Section 11 there
//   /.well-known/apple-app-site-association   the same on an iPhone
// No network here, and no other files.
import type { Plugin } from "vite";

/** Those lines, as the owner wrote them */
export interface AppChoices { clips: string; oldest: string; id: string; fingerprints: string; team: string }

/** line: gives the text of one line of the settings */
export function appChoices(line: (name: string) => string): AppChoices {
  const read = (name: string) => line(name).trim();
  return { clips: read("APP_CLIPS"), oldest: read("APP_OLDEST"), id: read("APP_ID"), fingerprints: read("APP_FINGERPRINTS"), team: read("APP_TEAM") };
}

export interface Builds { android: number; ios: number }

/** "3,2" is build 3 on Android and build 2 on an iPhone. null: the line says something else */
export function builds(line: string): Builds | null {
  const found = /^([1-9]\d{0,9}) *, *([1-9]\d{0,9})$/.exec(line);
  return found ? { android: Number(found[1]), ios: Number(found[2]) } : null;
}

const list = (line: string) => (line ? line.split(/ *, */) : []);
/** Google shows them, and wants them, in capital letters. */
const prints = (line: string) => list(line.toUpperCase());

/** What makes no sense in these lines. The launch check says it, and a build stops with it. */
export function wrongIn({ clips, oldest, id, fingerprints, team }: AppChoices): string[] {
  const wrong: string[] = [];
  const must = (good: boolean, name: string, form: string, now: string) => {
    if (!good) wrong.push(`${name} in site/src/settings.ts must ${form}. Now it is ${JSON.stringify(now)}.`);
  };
  must(list(clips).every((phone) => phone === "android" || phone === "ios"), "APP_CLIPS", 'be "", "android", "ios" or "android,ios"', clips);
  must(builds(oldest) !== null, "APP_OLDEST", 'be two build numbers, Android first and then iPhone, such as "1,1"', oldest);
  must(!id || /^[a-z][a-z\d]*(\.[a-z][a-z\d]*)+$/i.test(id), "APP_ID", 'look like "com.songnextdoor.app"', id);
  must(prints(fingerprints).every((print) => /^([\dA-F]{2}:){31}[\dA-F]{2}$/.test(print)), "APP_FINGERPRINTS",
    "hold SHA-256 fingerprints, each 32 pairs such as 14:6D:E9 with colons between them, and a comma between two fingerprints", fingerprints);
  must(!team || /^[A-Z\d]{10}$/.test(team), "APP_TEAM", "be the Team ID of ten capital letters and digits", team);
  return wrong;
}

/** The files, by their place on the site. clips: false in a build without Apple's clips, which takes them off the app too. */
export function filesFor(app: AppChoices, clips: boolean): Record<string, string> {
  const wrong = wrongIn(app);
  if (wrong.length) throw new Error(wrong.join("\n"));
  const may = (phone: string) => clips && list(app.clips).includes(phone);
  const files: Record<string, unknown> = { "app.json": { clips: { android: may("android"), ios: may("ios") }, oldest: builds(app.oldest) } };
  const fingerprints = prints(app.fingerprints);
  // On Android the app itself says which addresses it opens. An iPhone reads it here: only songs and shared lists, every other page stays in the browser.
  if (app.id && fingerprints.length) files[".well-known/assetlinks.json"] = [{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: app.id, sha256_cert_fingerprints: fingerprints },
  }];
  if (app.id && app.team) files[".well-known/apple-app-site-association"] = {
    applinks: { details: [{ appIDs: [`${app.team}.${app.id}`], components: [{ "/": "/song/*" }, { "/": "/list" }, { "/": "/list/" }] }] },
  };
  return Object.fromEntries(Object.entries(files).map(([place, content]) => [place, JSON.stringify(content)]));
}

/** Writes them beside the pages when Vite builds the site. */
export function appFiles(app: AppChoices, clips: boolean): Plugin {
  const files = filesFor(app, clips);
  return {
    name: "files for the phone app",
    apply: "build",
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: "asset", fileName, source });
    },
  };
}
