import { defineConfig } from "astro/config";

// Built into the repo's static tree and served from /designs/ticks/.
export default defineConfig({
  base: "/designs/ticks",
  outDir: "../../designs/ticks",
  trailingSlash: "ignore",
  build: { format: "directory", assets: "_astro", inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
