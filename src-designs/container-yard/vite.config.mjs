import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { render } from "./content.mjs";

const data = () => JSON.parse(readFileSync(new URL("../shared/portfolio.json", import.meta.url), "utf8"));

export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "static-content",
      transformIndexHtml: (html) => html.replace("<!--CONTENT-->", render(data())),
    },
  ],
  build: {
    outDir: "../../designs/container-yard",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1200,
  },
  server: { fs: { allow: [".."] } },
});
