import { defineConfig } from "vite";
import { headCss, render } from "./src/render";

// LIVE=1 builds the copy served at brick-bread.me/ (see scripts/publish-live.mjs);
// otherwise it builds the gallery copy at /designs/wallpaper/.
const live = process.env.LIVE === "1";

const liveHead = `<link rel="canonical" href="https://brick-bread.me/" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="brick-bread.me" />
    <meta property="og:title" content="brick_bread" />
    <meta property="og:description" content="I write the plugins people play on at UnstableMC, and I keep the machine under them running." />
    <meta property="og:url" content="https://brick-bread.me/" />
    <meta property="og:image" content="https://brick-bread.me/og.png?v=3" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="brick_bread's portfolio: the name in large rounded type beside their Minecraft skin in a scalloped frame" />
    <meta name="twitter:card" content="summary_large_image" />`;

export default defineConfig({
  base: "./",
  plugins: [
    {
      name: "render-content",
      transformIndexHtml: {
        order: "pre",
        handler: (html) => {
          let out = html.replace("<!--SCHEME-->", headCss()).replace("<!--CONTENT-->", render());
          if (live)
            out = out
              .replace('<meta name="robots" content="noindex" />', liveHead)
              .replace("<title>brick_bread — Wallpaper</title>", "<title>brick_bread</title>");
          return out;
        },
      },
    },
  ],
  build: {
    outDir: live ? "../../.live-build" : "../../designs/wallpaper",
    emptyOutDir: true,
    target: "es2022",
    assetsInlineLimit: 0,
  },
});
