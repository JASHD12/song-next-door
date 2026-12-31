import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, it } from "vitest";
import { unstable_readConfig } from "wrangler";
import { ASK } from "../../site/src/ask/settings.ts";
import { databaseId, tryDatabaseId } from "../ready.ts";
import { MARK, marked } from "../try-copy.ts";

const root = path.join(import.meta.dirname, "../.."), read = (file: string) => readFileSync(path.join(root, file), "utf8");

it("the copy has everything of its own, and shares nothing with the live site but the switch in the code", () => {
  const config = unstable_readConfig({ config: path.join(root, "wrangler.jsonc") }), copy = config.previews;
  expect([config.vars, ASK]).toEqual([{}, "on"]); // "on" in the code since the owner decides about the version for the live site. No variable there switches anything
  expect(copy?.vars).toEqual({ ASK: "on", ASK_MIC: "on", ASK_CARE_TRY: "on" });
  // The same names, or the server would miss something there
  expect(Object.keys(copy ?? {}).sort()).toEqual(["ai", "d1_databases", "ratelimits", "vars"]);
  expect(copy?.ai?.binding).toBe(config.ai?.binding);
  expect(copy?.d1_databases?.map((d) => d.binding)).toEqual(config.d1_databases.map((d) => d.binding));
  expect(copy?.ratelimits?.map(({ name, simple }) => ({ name, simple }))).toEqual(config.ratelimits.map(({ name, simple }) => ({ name, simple })));
  // Another database, and counts that do not mix
  const live = config.d1_databases[0], own = copy?.d1_databases?.[0], file = read("wrangler.jsonc");
  expect([live?.database_name, own?.database_name]).toEqual(["song-next-door", "song-next-door-try"]);
  expect([databaseId(file), tryDatabaseId(file)]).toEqual([live?.database_id, own?.database_id]);
  expect(own?.database_id).not.toBe(live?.database_id);
  const spaces = [...config.ratelimits, ...(copy?.ratelimits ?? [])].map((r) => r.namespace_id);
  expect(new Set(spaces).size).toBe(4);
});

it("every page of the copy says so at the top", () => {
  for (const page of readdirSync(path.join(root, "site")).filter((name) => name.endsWith(".html"))) {
    const html = marked(read(`site/${page}`), "https://listen.example.workers.dev");
    expect(html.slice(html.indexOf("<body>") + 6).trimStart().startsWith('<aside class="copy"'), page).toBe(true);
    expect(html).toContain(MARK);
    expect(html).toContain("Our real site is listen.example.workers.dev<");
  }
  expect(() => marked("<p>", "")).toThrow("without <body>");
});

/** Without remarks, and with one space where there are several */
const words = (sql: string) => sql.replace(/--.*$/gm, "").replace(/\s+/g, " ").replace(/\( /g, "(").replace(/ \)/g, ")").split(";").map((s) => s.trim()).filter(Boolean);
it("the lines for the new database in docs/OWNER.md are those of worker/migrations, word for word", () => {
  const files = readdirSync(path.join(root, "worker/migrations")).sort();
  const block = /### Try "Ask for a song".*?```sql\n(.*?)```/s.exec(read("docs/OWNER.md"))?.[1] ?? "";
  const said = words(block), names = files.map((f) => `('${f}')`).join(", ");
  expect(said.slice(0, -2)).toEqual(files.flatMap((f) => words(read(`worker/migrations/${f}`))));
  expect(said.slice(-2)).toEqual([expect.stringMatching(/^CREATE TABLE d1_migrations \(/), `INSERT INTO d1_migrations (name) VALUES ${names}`]);
  // One statement a line, and it runs
  expect(block.trim().split("\n")).toHaveLength(said.length);
  const db = new DatabaseSync(":memory:");
  db.exec(block);
  expect(db.prepare("SELECT count(*) AS n FROM d1_migrations").get()).toEqual({ n: files.length });
});
