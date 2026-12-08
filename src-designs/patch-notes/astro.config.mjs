import { defineConfig } from "astro/config";

// Built into the repo's static tree and served from /designs/patch-notes/.
export default defineConfig({
  base: "/designs/patch-notes",
  outDir: "../../designs/patch-notes",
  trailingSlash: "ignore",
  build: { format: "directory", assets: "_astro", inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
