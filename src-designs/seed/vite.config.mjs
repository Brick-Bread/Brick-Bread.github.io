import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { render } from "./content.mjs";
import { PLACES, PLATE, gridRef, NAME_SEED } from "./src/noise.ts";

const data = () => JSON.parse(readFileSync(new URL("../shared/portfolio.json", import.meta.url), "utf8"));

export default defineConfig({
  base: "./",
  plugins: [{
    name: "static-content",
    transformIndexHtml: (html) => html.replace("<!--CONTENT-->", render(data(), { PLACES, PLATE, gridRef, seed: String(NAME_SEED | 0) })),
  }],
  build: { outDir: "../../designs/seed", emptyOutDir: true, assetsInlineLimit: 0, target: "es2022" },
  server: { fs: { allow: [".."] } },
});
