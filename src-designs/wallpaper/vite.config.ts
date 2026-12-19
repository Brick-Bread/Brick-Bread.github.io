import { defineConfig } from "vite";
import { headCss, render } from "./src/render";

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "render-content",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => html.replace("<!--SCHEME-->", headCss()).replace("<!--CONTENT-->", render()),
      },
    },
  ],
  build: {
    outDir: "../../designs/wallpaper",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
