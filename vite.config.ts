import path from "node:path";
import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  root: "site",
  build: { outDir: path.join(import.meta.dirname, "dist"), emptyOutDir: true },
  plugins: [preact()],
});
