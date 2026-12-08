import { defineConfig } from "vite";
import { render } from "./src/render";

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "render-content",
      transformIndexHtml: (html) => html.replace("<!--CONTENT-->", render()),
    },
  ],
  build: {
    outDir: "../../designs/live-wire",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
