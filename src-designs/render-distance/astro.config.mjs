import { defineConfig } from "astro/config";

// Served from https://brick-bread.me/designs/render-distance/
export default defineConfig({
  base: "/designs/render-distance",
  outDir: "../../designs/render-distance",
  trailingSlash: "ignore",
  build: { format: "directory", assets: "_astro", inlineStylesheets: "auto" },
  compressHTML: true,
  devToolbar: { enabled: false },
  vite: { server: { fs: { allow: [".."] } }, build: { assetsInlineLimit: 0 } },
});
