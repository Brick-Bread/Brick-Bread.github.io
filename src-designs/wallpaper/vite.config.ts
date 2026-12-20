import { defineConfig } from "vite";
import { headCss, render } from "./src/render";

// Builds the site served at brick-bread.me/; scripts/publish-live.mjs copies it into the repo root.

const liveHead = `<link rel="canonical" href="https://brick-bread.me/" />
    <meta name="theme-color" content="#cdc0ec" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="brick-bread.me" />
    <meta property="og:title" content="brick_bread, Minecraft developer and server owner" />
    <meta property="og:description" content="Aspiring developer, content creator and community manager. Co-owner of UnstableMC and sales manager at Sylant." />
    <meta property="og:url" content="https://brick-bread.me/" />
    <meta property="og:image" content="https://brick-bread.me/og.png?v=4" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="brick_bread: Minecraft developer and server owner. Co-owner of UnstableMC and sales manager at Sylant, beside their Minecraft skin" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="brick_bread, Minecraft developer and server owner" />
    <meta name="twitter:description" content="Aspiring developer, content creator and community manager. Co-owner of UnstableMC and sales manager at Sylant." />
    <meta name="twitter:image" content="https://brick-bread.me/og.png?v=4" />`;

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "render-content",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => {
          let out = html.replace("<!--SCHEME-->", headCss()).replace("<!--CONTENT-->", render());
          out = out
              .replace('<meta name="robots" content="noindex" />', liveHead)
              .replace("<title>brick_bread — Wallpaper</title>", "<title>brick_bread</title>");
          return out;
        },
      },
    },
  ],
  build: {
    outDir: "../../.live-build",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
