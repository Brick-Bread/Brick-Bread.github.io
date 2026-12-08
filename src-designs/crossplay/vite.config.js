import { sveltekit } from "@sveltejs/kit/vite";
import adapter from "@sveltejs/adapter-static";
import { defineConfig } from "vite";

// Static output straight into the repo's designs/crossplay folder, served from that sub-path.
export default defineConfig({
  plugins: [
    sveltekit({
      adapter: adapter({ pages: "../../designs/crossplay", assets: "../../designs/crossplay", strict: true }),
      paths: { base: "/designs/crossplay" },
      appDir: "_app",
    }),
  ],
});
