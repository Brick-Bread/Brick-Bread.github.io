import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";
import { render } from "./src/render";

export default defineConfig({
  base: "./",
  plugins: [
    wasm(),
    {
      name: "render-content",
      transformIndexHtml: (html) => html.replace("<!--WALL-->", render()),
    },
  ],
  build: {
    outDir: "../../designs/running-bond",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
