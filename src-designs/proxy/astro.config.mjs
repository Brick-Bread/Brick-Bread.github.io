import { defineConfig } from "astro/config";

// Built straight into the repo's designs/proxy folder and served from that sub-path.
export default defineConfig({
  base: "/designs/proxy",
  outDir: "../../designs/proxy",
  trailingSlash: "always",
  build: { format: "directory", assets: "_assets", inlineStylesheets: "auto" },
  devToolbar: { enabled: false },
});
