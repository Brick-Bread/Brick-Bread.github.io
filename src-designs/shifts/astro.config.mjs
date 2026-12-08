import { defineConfig } from "astro/config";

// Built straight into the repo's designs/shifts/ folder and served from that sub-path.
export default defineConfig({
  base: "/designs/shifts",
  outDir: "../../designs/shifts",
  trailingSlash: "ignore",
  build: { format: "directory", assets: "_astro", inlineStylesheets: "always" },
  devToolbar: { enabled: false },
});
