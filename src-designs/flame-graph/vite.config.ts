import { defineConfig } from "vite";
import { renderContent } from "./src/render";

export default defineConfig({
  base: "./",
  build: { outDir: "../../designs/flame-graph", emptyOutDir: true, assetsInlineLimit: 0 },
  plugins: [
    {
      name: "render-content",
      transformIndexHtml: (html) => html.replace("<!--CONTENT-->", renderContent()),
    },
  ],
});
