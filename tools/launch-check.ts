// npm run launch-check: stops a deploy while something only the owner can decide is missing.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { loadEnv } from "vite";
import { appChoices } from "./app-files.ts";
import { appConfig, check, checkApp, databaseId, setting } from "./ready.ts";

const root = path.join(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const settings = read("site/src/settings.ts");
let tracked: string[] = [];
try {
  tracked = execFileSync("git", ["ls-files", "data", "raw"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean);
} catch { /* no git here, so nothing is tracked */ }

const site = check({ contact: setting(settings, "CONTACT"), address: setting(settings, "ADDRESS"), databaseId: databaseId(read("wrangler.jsonc")), tracked });
const app = checkApp({
  app: appChoices((name) => setting(settings, name)),
  config: existsSync(path.join(root, "app/app.config.ts")) ? appConfig(read("app/app.config.ts")) : null,
  trying: Object.keys(loadEnv("production", path.join(root, "site"), "VITE_APP_")), // the same places in which the build looks
});
const problems = [...site.problems, ...app.problems];
for (const text of [...site.reminders, ...app.reminders]) console.log(`Reminder: ${text}`);
for (const text of problems) console.error(`Not ready: ${text}`);
if (problems.length) process.exitCode = 1;
else console.log("Ready to go online.");
