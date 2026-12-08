import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { render } from "./content.mjs";
import { defaultSeed, showSeed } from "./src/noise.ts";

const data = () => JSON.parse(readFileSync(new URL("../shared/portfolio.json", import.meta.url), "utf8"));

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "static-content",
      transformIndexHtml: (html) => html.replace("<!--CONTENT-->", render(data(), { seed: showSeed(defaultSeed()) })),
    },
  ],
  build: { outDir: "../../designs/seed", emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, target: "es2022" },
  server: { fs: { allow: [".."] } },
});
