# Stitch

Design 13 from the research report: pixels as knitting. The hero is an original
colourwork chart (the name, hand-charted letter by letter, over brick, loaf and
server-rack motifs) that starts as chart paper and is knitted one row every
40 ms from the bottom up, each stitch a small "V". Section dividers are knitted
bands that knit when they scroll into view. Hovering the panel tugs nearby
stitches 1–2 px (lerp 0.1) and they relax back.

- Build: `npm install && npm run build` → `../../designs/stitch/` (relative base, works at `/designs/stitch/`).
- `motifs/*.txt` are the hand-authored 16×16 motifs and `motifs/glyphs.txt` the
  letters; `scripts/gen-chart.mjs` compiles them into `src/generated/charts.json`
  (for the worker) and `public/chart-*.svg` (the static, no-JS and first-paint image).
- Knitting runs in a Web Worker on an OffscreenCanvas (`src/worker.ts`, `src/knit.ts`).
  Without OffscreenCanvas it falls back to the main thread; `?main-thread` forces that for testing.
- GSAP CustomEase defines the yarn-tension curve; it's sampled to a lookup table and sent to the worker.
- Reduced motion / Motion off: everything is already knitted, no tug.
- Live: player count from `https://api.mcsrvstat.us/3/play.unstablemc.gg`, cached 5 min, hidden on failure.
- Fonts: Jersey 10 (headings), Jersey 10 Charted (chart numbers), Literata (text), via @fontsource.
