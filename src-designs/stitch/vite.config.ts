import { defineConfig } from "vite";
import { renderContent } from "./src/render";

export default defineConfig({
  base: "./",
  build: { outDir: "../../designs/stitch", emptyOutDir: true },
  worker: { format: "es" },
  plugins: [{ name: "render-content", transformIndexHtml: (html) => html.replace("<!--CONTENT-->", renderContent()) }],
});
