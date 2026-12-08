import { defineConfig } from "astro/config";

// Built into the repo's static tree and served from /designs/last-day-online/.
export default defineConfig({
  base: "/designs/last-day-online",
  outDir: "../../designs/last-day-online",
  trailingSlash: "ignore",
  build: { format: "directory", assets: "_astro", inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
