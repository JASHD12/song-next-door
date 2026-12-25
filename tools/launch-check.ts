// npm run launch-check: stops a deploy while something only the owner can decide is missing.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "vite";
import { appChoices } from "./app-files.ts";
import { clean } from "./old.ts";
import { appConfig, check, checkApp, checkBranch, databaseId, setting, tryDatabaseId } from "./ready.ts";

const root = path.join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const settings = read("site/src/settings.ts");
/** Files that git names. None if there is no git here, or if it finds nothing. */
const git = (...words: string[]): string[] => {
  try {
    return execFileSync("git", words, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean);
  } catch {
    return [];
  }
};
const videos = () => {
  try { return JSON.parse(read("site/public/data/videos.json")); } catch { return null; }
};

const list = videos(); // read first, so that the reminder can still say how old it was
clean(root, Date.now(), console.log);

const site = check({
  contact: setting(settings, "CONTACT"), address: setting(settings, "ADDRESS"), databaseId: databaseId(read("wrangler.jsonc")),
  tracked: git("ls-files", "data", "raw", "site/public/data/videos.json"), keys: git("grep", "-lE", "AIza[0-9A-Za-z_-]{35}"),
  videos: list, version: JSON.parse(read("site/public/data/version.json")).version, now: Date.now(),
});
const app = checkApp({
  app: appChoices((name) => setting(settings, name)),
  config: existsSync(path.join(root, "app/app.config.ts")) ? appConfig(read("app/app.config.ts")) : null,
  trying: Object.keys(loadEnv("production", path.join(root, "site"), "VITE_APP_")), // the same places in which the build looks
});
const branch = checkBranch({ branch: process.env["WORKERS_CI_BRANCH"], live: databaseId(read("wrangler.jsonc")), trying: tryDatabaseId(read("wrangler.jsonc")) });
const problems = [...site.problems, ...app.problems, ...branch];
for (const text of [...site.reminders, ...app.reminders]) console.log(`Reminder: ${text}`);
for (const text of problems) console.error(`Not ready: ${text}`);
if (problems.length) process.exitCode = 1;
else console.log("Ready to go online.");
