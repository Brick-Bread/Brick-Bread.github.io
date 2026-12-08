import { defineConfig } from "astro/config";
import svelte from "@astrojs/svelte";

export default defineConfig({
  base: "/designs/fitting-room",
  outDir: "../../designs/fitting-room",
  trailingSlash: "always",
  build: { format: "directory", assets: "_assets" },
  integrations: [svelte()],
  devToolbar: { enabled: false },
});
