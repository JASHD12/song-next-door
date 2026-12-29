import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      // Search and ranking: plain functions, checked against check/*.json.
      { test: { name: "site", include: ["site/test/*.spec.ts"], environment: "node" } },
      // The report and the launch check.
      { test: { name: "tools", include: ["tools/test/*.spec.ts", "tools/ask/*.spec.ts"], environment: "node" } },
      // The small server, inside Cloudflare's own runtime.
      {
        plugins: [
          cloudflareTest(async () => ({
            remoteBindings: false,
            wrangler: { configPath: "./wrangler.jsonc" },
            miniflare: { bindings: { TEST_MIGRATIONS: await readD1Migrations(path.join(import.meta.dirname, "worker/migrations")) } },
          })),
        ],
        test: { name: "worker", include: ["worker/test/*.spec.ts"] },
      },
    ],
  },
});
